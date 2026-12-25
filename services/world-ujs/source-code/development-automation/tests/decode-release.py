"""Reconstruct shipped UJS geometry and isolate it with the original Blender groups.

Run extract.py and plan.mjs first. Inputs are read-only. The destination must be
a new scratch directory, outside the repository. Requires Python 3.10+ and NumPy.
"""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

SERVICE = Path(__file__).resolve().parents[3]
DATA = SERVICE / "test/dataset"
SCALE = np.array([30, 30, 252])
VERTEX = np.dtype([("p", "<3f4"), ("c", "4u1")])


def read(path):
    return json.loads(path.read_bytes())


def require(value, message):
    if not value:
        raise ValueError(message)


def file_bytes(file):
    data = file.read_bytes()
    require(len(data) < 100_000, f"Oversize {file}")
    require(file.stem.endswith("-" + hashlib.sha256(data).hexdigest()[:8]), file)
    return data


def unpack(assets, names):
    require(all(Path(n).name == n for n in names), "Invalid chunk name")
    return gzip.decompress(b"".join(file_bytes(assets / n) for n in names))


def decode(data):
    # Three vertices, split little-endian components and two deltas from v0.
    raw = np.frombuffer(data, dtype="u1").reshape(21, -1)
    xyz = (raw[:18:2].astype("<i2") + 256 * raw[1:18:2].astype("<i2")).T
    xyz = xyz.reshape(-1, 3, 3)
    xyz[:, 1:] += xyz[:, :1]
    return np.ascontiguousarray(xyz), raw[18:].T.copy()


def keys(v):
    return v.reshape(-1, 9).view("V18").reshape(-1)


def decode_release(assets, atlas, source):
    expected = np.rint(source["p"].reshape(-1, 3, 3) * SCALE).astype("<i2")
    positions, colors = [], []
    for tile, chunks in atlas["tiles"].items():
        xyz, rgb = decode(unpack(assets, chunks))
        key = np.array(list(map(int, tile.split(","))))
        actual = xyz[:, :, :2].sum(axis=1) // (30 * 3 * 150)
        require(np.all(actual == key), f"Unexpected triangle in tile {tile}")
        positions.append(xyz)
        colors.append(rgb)
    points, rgb = np.concatenate(positions), np.concatenate(colors)
    # Require a bijection. Merely looking up each face can hide duplicated or lost faces.
    before, after = keys(expected), keys(points)
    a, b = np.argsort(before, kind="stable"), np.argsort(after, kind="stable")
    require(np.array_equal(before[a], after[b]), "Source and shipped triangle multisets differ")
    mapping = np.empty_like(a)
    mapping[a] = b
    output = np.empty_like(source, subok=False)
    output["p"] = points[mapping].reshape(-1, 3) / SCALE
    output["c"][:, :3] = np.repeat(rgb[mapping], 3, axis=0)
    output["c"][:, 3] = 255
    return output, len(a) - 1 - int(np.count_nonzero(before[a[1:]] != before[a[:-1]]))


def verify_views(folder, record, actual):
    cameras = sorted((folder / "02-标准视图").iterdir())
    require(len(record["views"]) == len(cameras) == len(actual), folder)
    for view, path, shipped in zip(record["views"], cameras, actual):
        camera = read(path / "相机参数.json")
        require(camera["投影"] == "正交" and camera["分辨率"] == [1920, 1080], path)
        require(path.name == shipped[0] and path.name.endswith(view["title"]), path)
        vectors = [camera["位置"], camera["目标"], camera["上方向"]]
        dims = [*vectors, [camera["正交高度"]], [camera["近裁面"], camera["远裁面"]]]
        planned = [view["eye"], record["center"], view["up"], [view["height"]],
                   [record["span"], record["span"] * 3]]
        for x, y in zip(dims, planned):
            require(np.allclose(x, y, atol=0.00001, rtol=0), path)
        require(shipped[1:] == [*vectors, camera["正交高度"]], path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Blender extraction directory")
    parser.add_argument("client", type=Path, help="Built client root")
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    out = args.out.resolve()
    require(not out.is_relative_to(SERVICE.parents[1]), "Use a separate output directory")
    assets = args.client / "assets"
    atlas_file, = assets.glob("atlas-*.bin")
    atlas = json.loads(file_bytes(atlas_file))
    views = json.loads(unpack(assets, atlas["views"]))
    index = read(DATA / "索引.json")
    by_id = {p["编号"]: DATA / p["目录"] for p in index["地点"]}
    plan = [p for p in read(args.source / "plan.json") if p["layer"] == "campus"]
    expected = {k for k, folder in by_id.items() if read(folder / "地点.json")["位置"]}
    require(expected == set(views) == {str(p["id"]).zfill(3) for p in plan}, "Missing places")
    require(len(plan) == len(expected), "Duplicate place")
    source = np.memmap(args.source / "campus.bin", dtype=VERTEX, mode="r")
    output, duplicated = decode_release(assets, atlas, source)
    sizes = {}
    for record in plan:
        pid = str(record["id"]).zfill(3)
        folder = by_id[pid]
        verify_views(folder, record, views[pid])
        names = read(folder / "01-真实资料/资料来源.json")
        registered = next(s for s in names if s["编号"] == "模型")
        require([o["name"] for o in record["objects"]] == registered["对象"], folder)
        pieces = [output["p"][o["start"]:o["start"] + o["count"]] for o in record["objects"]]
        actual = np.ptp(np.concatenate(pieces), axis=0)
        sizes[pid] = [round(float(v), 7) for v in actual]
    out.mkdir(parents=True, exist_ok=False)
    output.tofile(out / "campus.bin")
    summary = {"atlas": atlas_file.name, "triangles": len(output) // 3, "duplicates": duplicated,
               "views": sum(len(v) for v in views.values()), "sizes": sizes}
    for name, value in (("plan", plan), ("decoded", summary)):
        (out / (name + ".json")).write_text(json.dumps(value, ensure_ascii=False), encoding="utf8")
    print(atlas_file.name, len(plan), "places", summary["views"], "views", summary["triangles"], "faces")


if __name__ == "__main__":
    main()
