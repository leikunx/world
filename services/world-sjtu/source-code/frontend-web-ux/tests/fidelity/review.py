"""Adjudicate raster sampling flags against the original edge tolerance.

For each isolated sample, measure its distance to the opposite projected
triangle set. A chain link can be much narrower than one pixel. No dilation
of the baseline or replacement of the binary comparison is performed.
"""

import json
import os
import sys
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[4]
base = root / "test" / "dataset"
out = Path(os.environ["SJTU_TEST_OUTPUT"]).resolve()
assert not out.is_relative_to(root)
raw = Path(sys.argv[1])


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write(name, rows):
    (out / name).write_text(
        json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8"
    )


def nearest(point, triangles, lower, upper):
    near = ((lower - 2 <= point) & (upper + 2 >= point)).all(axis=1)
    if not near.any():
        return 999.0
    a = triangles[near]
    d = np.roll(a, -1, axis=1) - a
    v = point - a
    side = d[:, :, 0] * v[:, :, 1] - d[:, :, 1] * v[:, :, 0]
    if ((side.min(1) > 0) | (side.max(1) < 0)).any():
        return 0.0
    t = ((d * v).sum(2) / np.maximum((d * d).sum(2), 1e-30)).clip(0, 1)
    r = v - d * t[:, :, None]
    return float(np.sqrt((r * r).sum(2).min()))


def projected(faces, pose):
    w, h = pose["分辨率"]
    f = np.array(pose["位置"]) - pose["目标"]
    f /= np.linalg.norm(f)
    up = np.array(pose["上方向"])
    basis = np.stack([np.cross(up, f), -up])
    return (faces - pose["目标"]) @ basis.T * (h / pose["正交高度"]) + [
        (w - 1) / 2,
        (h - 1) / 2,
    ]


def review(site, view, n, folder):
    # An opaque pixel present only in Blender must be close to client
    # geometry. Conversely, isolated browser pixels need nearby source faces.
    key = view["key"]
    src = np.asarray(Image.open(folder / (key + "-ref.png"))).astype(bool)
    dst = np.asarray(Image.open(folder / (key + ".png")).convert("RGBA"))[:, :, 3] > 127
    markers = np.asarray(Image.open(folder / (key + "-diff.png")))[:, :, 1] == 22
    assert int(markers.sum()) == n
    result = []
    for mask, engine in [(src, "Three.js"), (dst, "Blender")]:
        pixels = np.column_stack(np.nonzero(mask & markers))[:, ::-1]
        if not len(pixels):
            continue
        if engine == "Three.js":
            mesh = np.concatenate(
                [
                    np.fromfile(
                        out / (str(num) + ".mesh"),
                        dtype=[("v", "<f4", (3, 3)), ("c", "u1", (4,))],
                    )
                    for num in site["parts"]
                ]
            )
            faces = mesh["v"][:, :, [0, 2, 1]].copy()
            faces[:, :, 1] *= -1
        else:
            faces = []
            for tag in read(base / site["dir"] / "地点.json")["网格键"]:
                with np.load(raw / blocks[tag]["file"], allow_pickle=False) as g:
                    faces.append(g["vertices"][g["faces"]])
            faces = np.concatenate(faces)
        triangles = projected(faces, view["camera"])
        low, high = triangles.min(1), triangles.max(1)
        for xy in pixels:
            distance = nearest(xy, triangles, low, high)
            result.append(
                dict(坐标=xy.tolist(), 对照=engine, 偏移像素=round(distance, 6))
            )
    assert len(result) == n
    return result


blocks = read(raw / "meshes.json")
rows = read(out / "pending.json")
cells = {(r["地点"], r["编号"]): r for r in rows}
measurements = {p["地点"]: p for p in read(out / "comparison.json")}
plan = read(out / "plan.json")
flags = []
for site in plan:
    uid = site["id"]
    path = base / site["dir"]
    refs = {r["编号"]: r for r in read(path / "01-真实资料/资料来源.json")}
    measured = measurements[uid]
    ok = measured["面材质一致"]
    cells[uid, "原始面材质"]["状态"] = "通过" if ok else "失败"
    tests = measured["投影"]
    assert len(tests) == len(site["views"])
    for view, test in zip(site["views"], tests):
        key = view["key"]
        assert key == test["机位"]
        digest = hashlib.sha256(
            (path / "02-标准视图" / view["name"] / "模型投影.webp").read_bytes()
        ).hexdigest()
        assert digest == refs[key.split("-")[0]]["摘要"]
        good = test["通过"]
        if test["超出邻域"]:
            errors = review(site, view, test["超出邻域"], out / uid)
            worst = max(x["偏移像素"] for x in errors)
            flags.append(dict(地点=uid, 机位=key, 最大偏移=worst, 实测=errors))
            good = (
                ok and test["机位误差"] < 0.000001 and worst <= 1 + test["投影上界像素"]
            )
        cells[uid, key]["状态"] = "通过" if good else "失败"
write("edge-review.json", flags)
placed = Path(sys.argv[2]).read_text(encoding="utf-8").splitlines()
seen = set()
for event in map(json.loads, placed):
    uid, kind = event["id"], event["kind"]
    assert (uid, kind) not in seen
    seen.add((uid, kind))
    for key in ["定位", "切换"] if kind == "atlas" else ["落地"]:
        cells[uid, key]["状态"] = (
            "通过" if event.get(key) and not event.get("error") else "失败"
        )
assert len(seen) == 2 * len(plan)
write("outcomes.json", rows)
print(
    "独立复核视角",
    len(flags),
    "像素点",
    sum(len(x["实测"]) for x in flags),
    "最大偏移",
    max((x["最大偏移"] for x in flags), default=None),
)
print(
    "验收行数",
    len(rows),
    "通过",
    sum(x["状态"] == "通过" for x in rows),
    "待核",
    sum(x["状态"] == "未验证" for x in rows),
    "失败",
    sum(x["状态"] == "失败" for x in rows),
)
if not all(x["状态"] == "通过" for x in rows if x["等级"] == "C"):
    raise SystemExit(1)
