"""Compare visible gilding to the documented strokes under one projection per plate.

This is a model consistency diagnostic. It cannot establish authorship, read
obscured strokes, or convert a hypothesized outline to a real-world pass.
"""

import argparse
import math
from pathlib import Path

import numpy as np
from evaluate import DATA, SERVICE, digest, read, require, write
from PIL import Image, ImageChops, ImageDraw


def plate_samples(camera, image, model, outline):
    # Sample the entire plane at once. Never translate or scale letters
    # independently to accommodate a different typeface or a shifted plaque.
    w, h = (n // 10 for n in outline["size"])
    u, v = np.meshgrid((np.arange(w) + 0.5) / w, (np.arange(h) + 0.5) / h)
    x, y, z = model["中心东高南米"]
    dx, dy = model["宽高米"]
    yaw = model["外法线偏航弧度"]
    d = model["深度米"]
    a, b = math.cos(yaw), math.sin(yaw)
    points = np.stack(
        [
            x + dx * (u - 0.5) * a + d * b,
            y + dy * (0.5 - v),
            z - dx * (u - 0.5) * b + d * a,
            np.ones_like(u),
        ]
    )
    view, lens = [np.array(camera[k]).reshape((4, 4)).T for k in ("view", "projection")]
    clip = lens @ view @ points.reshape((4, -1))
    require(clip[3].min() > 0, "Plate behind lens")
    ndc = (clip[:2] / clip[3]).reshape((2, h, w))
    require(np.abs(ndc).max() < 1, "Plate out of frame")
    col = np.floor((ndc[0] + 1) * image.width / 2).astype(int)
    row = np.floor((1 - ndc[1]) * image.height / 2).astype(int)
    rgb = np.asarray(image.convert("RGB"), dtype=float)[row, col]
    # Gilding is warmer than the local wall or blackboard. A continuous
    # colour channel avoids tuning a threshold for any particular gate.
    gold = rgb[:, :, 0] - rgb[:, :, 2]
    mask = Image.new("1", (w, h))
    for ring in outline["rings"]:
        path = Image.new("1", (w, h))
        ImageDraw.Draw(path).polygon([(x / 10, y / 10) for x, y in ring], 1)
        mask = ImageChops.logical_xor(mask, path)
    return gold, np.asarray(mask, dtype=float)


def similarity(a, b):
    x, y = a.ravel() - a.mean(), b.ravel() - b.mean()
    return float((x * y).sum() / max(1.0e-9, math.sqrt((x * x).sum() * (y * y).sum())))


def compare(path, revision):
    report = read(path / "run.json")
    name = report["slug"]
    require(report["revision"] == revision and not report["errors"], "Invalid run")
    require(name.endswith("-plaque"), "Select an inscription tour")
    entry = read(DATA / "专项索引.json")["场景"][name]
    location = next(DATA.glob(entry["地点"] + "-*"))
    proof = read(location / entry["结构"])
    sources = read(location / entry["来源"])
    (ref,) = [s for s in sources if s["编号"] == "浮雕"]
    (src,) = [s for s in sources if s["编号"] == "题字底片"]
    require(digest(SERVICE / ref["轮廓"]) == ref["轮廓摘要"], name)
    require(digest(SERVICE / ref["路径"]) == ref["摘要"], name)
    outline = read(SERVICE / ref["轮廓"])
    require(src["图像"][0]["摘要"] == outline["hash"], name)
    require(proof["整面校正"]["像素四角"] == outline["plane"], name)
    frame = report["visits"][1]
    shot = path / "002.jpg"
    require(frame["angle"] == 2 and frame == read(shot.with_suffix(".json")), name)
    require(digest(shot) == frame["sha256"], "Stale photo")
    with Image.open(shot) as image:
        require(
            image.size == tuple(report["viewport"][k] for k in ("width", "height")),
            "Image size",
        )
        actual, expected = plate_samples(
            frame["camera"], image, proof["模型参考"], outline
        )
    observations = []
    for character in proof["整面校正"]["逐字"]:
        x, y, r, b = [v // 10 for v in character["字面框"]]
        # All crops are cut from the same two images with a fixed border.
        crop = np.s_[max(y - 7, 0) : b + 8, max(x - 7, 0) : r + 8]
        observations.append([character["字"], similarity(actual[crop], expected[crop])])
    return name, {
        "图像": frame["sha256"],
        "设备": report["profile"],
        "整面相关": similarity(actual, expected),
        "逐字相关": observations,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision")
    parser.add_argument("output", type=Path)
    parser.add_argument("folders", type=Path, nargs=5)
    args = parser.parse_args()
    plates = dict(compare(folder, args.revision) for folder in args.folders)
    require(len(plates) == 5, "Duplicate sign")
    require(not args.output.exists(), "Use a new report path")
    write(args.output, {"版本": args.revision, "标识": plates})
    for key, item in plates.items():
        print(
            key,
            round(item["整面相关"], 3),
            "最低",
            min(item["逐字相关"], key=lambda r: r[1]),
        )
