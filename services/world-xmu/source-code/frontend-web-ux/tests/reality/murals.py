"""Trace individual mural images through the actual rendered tunnel.

Use the submitted camera matrices and the frozen Blender cross-section.
Neither a file download nor a chapter title proves the correct pixels appeared.
Optional source images stay outside Git and are checked before rectification.
"""

import argparse
import math
from pathlib import Path

import numpy as np
from evaluate import DATA, SERVICE, digest, read, require, write
from PIL import Image, ImageOps

PLACE = next(DATA.glob("287-*"))
ASSETS = SERVICE / "source-code/frontend-web-ux/public/assets/materials"
WIDTH, HEIGHT = 80, 48


def normalize(im):
    a = np.array(im.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS), dtype=float)
    # Preserve colour differences while removing low-order exposure changes.
    a -= a.mean(axis=(0, 1))
    return a / max(np.linalg.norm(a), 1.0e-9)


def projections(camera, work, layout):
    # Sample the photograph, looking at either wall from inside. U increases
    # towards Haiyun on the left wall and towards the canteen on the right.
    x, y, z = layout["西口"]
    dx, _, dz = np.subtract(layout["东口"], layout["西口"])
    dx, dz = np.divide((dx, dz), math.hypot(dx, dz))
    w, h = work["游戏宽高米"]
    anchor = work["位置"]
    side = 1 if anchor["侧"] == "右" else -1
    u, v = np.meshgrid(np.linspace(0, 1, WIDTH * 3), np.linspace(1, 0, HEIGHT * 3))
    station = anchor["距西口米"] - side * (u - 0.5) * w
    height = layout["中心离地米"] + (v - 0.5) * h
    angles = np.linspace(0, math.pi / 2, layout["拱段数"] // 2 + 1)
    radius = np.interp(
        height,
        layout["拱脚米"] + layout["半拱高米"] * np.sin(angles),
        layout["净半宽米"] * np.cos(angles),
    )
    cross = side * (radius - layout["与墙面水平净距米"])
    pts = np.stack(
        [
            x + dx * station - dz * cross,
            y + height,
            z + dz * station + dx * cross,
            np.ones_like(height),
        ]
    )
    view, lens = [np.array(camera[k]).reshape((4, 4)).T for k in ("view", "projection")]
    clip = lens @ view @ pts.reshape((4, -1))
    require(np.min(clip[3]) > 0, "Artwork behind camera")
    screen = (clip[0:2] / clip[3]).reshape((2,) + u.shape)
    require(np.abs(screen).max() < 1, "Clipped mural: " + work["索引名"])
    return (1 + screen[0]) / 2, (1 - screen[1]) / 2


def sample(image, xy):
    x, y = xy
    u, v = (
        np.clip(np.rint(a * (n - 1)), 0, n - 1).astype(int)
        for a, n in zip((x, y), image.size, strict=True)
    )
    return normalize(Image.fromarray(np.asarray(image.convert("RGB"))[v, u]))


def reference(folder, work, sources):
    k = work["首图"]
    path = folder / (k + ".jpg")
    require(digest(path) == sources[k]["摘要"], "Unexpected original " + k)
    # A homography maps the annotated corners to the full paint field.
    corners = np.array(work["原图四角千分位"], dtype=float).reshape((4, 2)) / 1000
    lhs, rhs = [], []
    for (x, y), (a, b) in zip([(0, 0), (1, 0), (1, 1), (0, 1)], corners, strict=True):
        lhs.extend(
            [[x, y, 1, 0, 0, 0, -a * x, -a * y], [0, 0, 0, x, y, 1, -b * x, -b * y]]
        )
        rhs.extend([a, b])
    mat = np.append(np.linalg.solve(lhs, rhs), 1).reshape((3, 3))
    u, v = np.meshgrid(np.linspace(0, 1, WIDTH * 3), np.linspace(0, 1, HEIGHT * 3))
    mapped = mat @ np.stack([u, v, np.ones_like(u)]).reshape((3, -1))
    xy = (mapped[:2] / mapped[2]).reshape((2,) + u.shape)
    with Image.open(path) as image:
        return sample(ImageOps.exif_transpose(image), xy)


def score(actual, studies):
    def matrix(images):
        return np.asarray(images).reshape((len(images), -1))

    test = matrix(actual)
    match = test @ matrix(studies).T
    mirror = test @ matrix(np.asarray(studies)[:, :, ::-1, :]).T
    own = np.diag(match).copy()
    np.fill_diagonal(match, -2)
    return np.column_stack([own, np.diag(mirror), match.max(axis=1)])


def verify(folder, references=None, history=False):
    dataset = read(PLACE / "03-建筑结构/百幅墙绘.json")
    rows = dataset["清单"]
    sources = {
        p["编号"]: p
        for a in read(PLACE / "01-真实资料/百幅墙绘补充资料.json")
        for p in a.get("图像", [])
    }
    run = read(folder / "run.json")
    require(run["slug"] == "furong-murals" and not run["errors"], "Invalid run")
    visits = run["visits"]
    require(len(visits) == 104, "Missing lenses")
    for field in ("机位", "作品", "索引名", "首图", "近景摘要", "远景摘要"):
        require(len(rows) == len({r[field] for r in rows}) == 100, field)
    require(
        len({sources[r["首图"]]["摘要"] for r in rows}) == 100, "Repeated photograph"
    )
    present, textures, photos = [], [], []
    for f, r in zip(visits[:100], rows, strict=True):
        key = r["索引名"]
        require(f["angle"] == r["机位"] and f["title"] == key, key)
        if not history:
            require(
                f["state"]["murals"] == "ready"
                and int(f["state"]["muralNumber"]) == r["作品"],
                key,
            )
        path = folder / (f["id"] + ".jpg")
        require(digest(path) == f["sha256"], key)
        with Image.open(path) as screenshot:
            present.append(
                sample(screenshot, projections(f["camera"], r, dataset["游戏坐标"]))
            )
        for level, suffix in (("近", ""), ("远", "-far")):
            asset = ASSETS / (r["纹理"] + suffix + ".webp")
            require(digest(asset) == r[level + "景摘要"], key)
            if level == "近":
                with Image.open(asset) as im:
                    textures.append(normalize(im.convert("RGB")))
        if references:
            photos.append(reference(references, r, sources))
    check = {}
    for label, template, floor in [
        ("模型图案", textures, 0.80),
        ("实拍构图", photos, 0.65),
    ]:
        if not template:
            continue
        results = score(present, template)
        summary = []
        for row, (target, mirrored, other) in zip(rows, results, strict=True):
            summary.append(
                {
                    "机位": row["机位"],
                    "作品": row["索引名"],
                    "对应": float(target),
                    "镜像": float(mirrored),
                    "其他最相近": float(other),
                    "辨认": bool(
                        target > floor and target > max(mirrored, other) + 0.025
                    ),
                }
            )
        passed = sum(item["辨认"] for item in summary)
        print(
            label,
            passed,
            "/100",
            "最低",
            round(min(item["对应"] for item in summary), 3),
        )
        for item in summary:
            if not item["辨认"] and not history:
                print(item)
        check[label] = summary
    return check


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("capture", type=Path)
    p.add_argument("out", type=Path)
    p.add_argument("--references", type=Path)
    p.add_argument("--history", action="store_true")
    args = p.parse_args()
    if args.references:
        from pillow_heif import register_heif_opener

        register_heif_opener()
    result = verify(args.capture, args.references, args.history)
    write(args.out, result)
    if not args.history:
        for key, observations in result.items():
            require(
                all(r["辨认"] for r in observations),
                f"Review the mismatched views in {key}",
            )
