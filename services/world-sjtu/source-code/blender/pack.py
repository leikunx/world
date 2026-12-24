"""Build streamable, distance-graded assets from the original Blender scene.
Main meshes use millimetre East/North and quarter-millimetre Z. RGB and face
order inside each material survive, including the two sides of the gate script.
"""

import gzip
import json
from pathlib import Path
import struct
import sys
from collections import defaultdict

import numpy as np

from catalogue import load, catalogue, world

CELL = 160
ORIGIN = -1280
ROW = 32


def compressed(dest, data):
    dest.write_bytes(gzip.compress(data, compresslevel=9, mtime=0))


def compact(dest, data):
    compressed(
        dest,
        json.dumps(
            data, ensure_ascii=False, separators=(",", ":"), allow_nan=False
        ).encode(),
    )


def deltas(stream):
    values = np.diff(stream.ravel(), prepend=np.int32(0)).astype(np.int32)
    u = ((values << 1) ^ (values >> 31)).astype(np.uint32)
    sizes = np.ones(len(u), np.int32)
    for n in (7, 14, 21, 28):
        sizes += u >= 1 << n
    offset = np.cumsum(sizes, dtype=np.int32) - sizes
    encoded = np.empty(sizes.sum(), np.uint8)
    while len(u):
        encoded[offset] = (u & 127) | ((u > 127) << 7)
        keep = u > 127
        u = u[keep] >> 7
        offset = offset[keep] + 1
    return encoded.tobytes()


def record(xyz, faces, mat, site, scale):
    # Reindex by (original vertex, material). This preserves hard palette
    # boundaries without allocating non-indexed triangles on the GPU.
    codes = mat.view("<u4").reshape(-1)
    palette, group = np.unique(codes, return_inverse=True)
    stride = len(palette)
    key = faces.astype(np.int64) * stride + group.reshape(-1, 1)
    source, index = np.unique(key.ravel(), return_inverse=True)
    points = np.rint(xyz[source // stride] * np.array([scale, scale, 4000.0])).astype(
        "<i4"
    )
    colors = palette[source % stride]
    return (
        struct.pack("<HIIH", site, len(source), len(faces), scale)
        + deltas(points.T)
        + colors.tobytes()
        + deltas(index.astype("<i4"))
    )


def group(records):
    return struct.pack("<H", len(records)) + b"".join(records)


def scene(groups):
    return (
        b"SJT1"
        + struct.pack("<H", len(groups))
        + b"".join(
            struct.pack("<H", key) + group(records)
            for key, records in sorted(groups.items())
        )
    )


def build(raw, ref, dest):
    dest.mkdir(exist_ok=True, parents=True)
    blocks = load(raw / "meshes.json")
    places = catalogue(blocks, world(ref))
    # Group sites such as the lake borrow the pavilion for context in
    # the survey. The pavilion keeps its own pick id in the viewer.
    sites = {}
    for place in places:
        for part in place["parts"]:
            sites.setdefault(part, place["number"])
    assert set(sites.values()) == set(range(1, len(places) + 1))
    close = defaultdict(list)
    middle = defaultdict(list)
    far = defaultdict(list)
    instanced, poses = {}, bytearray()
    props = {}
    for name, b in blocks.items():
        with np.load(raw / b["file"]) as geom:
            xyz, faces = geom["vertices"], geom["faces"]
            colors = geom["materials"][geom["indices"]]
        if b["instances"]:
            id_ = len(props)
            instances = np.array(b["instances"])
            # Preserve scale and rotation. Fixed rotations are stored once per instance.
            poses += struct.pack("<HH", id_, len(instances))
            coords = np.rint(instances * np.array([100, 100, 1000, 1000, 1000])).astype(
                "<i4"
            )
            poses += coords.T.tobytes()
            props[name] = [id_, [round(z, 3) for z in b["box"][1]]]
            instanced[id_] = [record(xyz, faces, colors, 0, 1000)]
            continue
        if name == "Ground":
            continue  # one constant plane, recreated in Three.js
        triangles = xyz[faces]
        centre = triangles.mean(1)
        a, bx = np.floor((centre[:, :2] - ORIGIN) / CELL).astype(np.int32).T
        assert a.min() >= 0 and a.max() < ROW and bx.min() >= 0 and bx.max() < ROW
        keys = a + bx * ROW
        area = 0.5 * np.linalg.norm(
            np.cross(
                triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0]
            ),
            axis=1,
        )
        tag = sites.get(name, 0)
        land = b["kind"] == "ground"
        # Preserve narrow strips of road and water. Source sites, courts
        # and buildings are selected by ID even if one spans several tiles.
        small = area > (0.055 if land else 0.46)
        big = area > (4.0 if land else 13.0)
        if tag and not big.any():
            big = area > area.max() * 0.18
        if land:
            big |= (colors[:, 3] == 3) & (area > 0.12)
        if name == "sjtu300":
            # Keep the entire gate in a single request group. Its original
            # geometry straddles four cells of roads, flowers and greenery.
            compressed(
                dest / "gate.bin",
                scene({65534: [record(xyz, faces, colors, tag, 1000)]}),
            )
            mark = area > 0.25
            far[65534].append(record(xyz, faces[mark], colors[mark], tag, 100))
            continue
        for cell in np.unique(keys):
            where = keys == cell
            for groups, mask, scale in [
                (close, where, 1000),
                (middle, where & small, 100),
                (far, where & big, 25),
            ]:
                if mask.any():
                    groups[int(cell)].append(
                        record(xyz, faces[mask], colors[mask], tag, scale)
                    )
    for key, records in close.items():
        compressed(dest / f"cell-{key}.bin", scene({key: records}))
    districts = defaultdict(dict)
    for key, records in middle.items():
        districts[key % ROW // 3 + key // ROW // 3 * ROW][key] = records
    for key, groups in districts.items():
        compressed(dest / f"area-{key}.bin", scene(groups))
    compressed(dest / "overview.bin", scene(far))
    for key, meshes in instanced.items():
        compressed(dest / f"item-{key}.bin", scene({key: meshes}))
    compressed(dest / "planting.bin", poses)
    # A move to another cell can otherwise leave stale geometry in
    # incremental builds. Limit cleanup to files owned by this encoder.
    for prefix, table in [("cell", close), ("area", districts), ("item", instanced)]:
        for f in dest.glob(f"{prefix}-[0-9]*.bin"):
            n = f.stem.split("-", 1)[-1]
            if n.isdigit() and int(n) not in table:
                f.unlink()
    compact(
        dest / "gallery.bin",
        [
            [tag, [round(x, 4) for x in pos], [round(x, 6) for x in aim], round(fov, 6)]
            for tag, pos, aim, fov in load(raw / "cameras.json")
        ],
    )
    meta = dict(
        props=props,
        cell=CELL,
        origin=ORIGIN,
        row=ROW,
        meshCount=len(blocks),
        triangles=sum(m["faces"] for m in blocks.values()),
        instances=sum(len(m["instances"]) for m in blocks.values()),
    )
    write = dest.parent / "data"
    write.mkdir(exist_ok=True)
    (write / "scene.json").write_text(
        json.dumps(meta, indent=2) + "\n", encoding="utf-8"
    )
    for label in ("overview", "area", "cell", "planting", "item"):
        sizes = [p.stat().st_size for p in dest.glob(label + "*.bin")]
        print(label, len(sizes), sum(sizes), max(sizes))
    print("Entry tile", (dest / "gate.bin").stat().st_size)


if __name__ == "__main__":
    build(*map(Path, sys.argv[1:]))
