"""Read the pinned, editable v11 campus without running scripts inside the file.

Usage: python extract.py path/to/Minhang.blend scratch/
The scratch directory is private conversion data. Never overwrite the project.
"""

import hashlib
import json
from collections import defaultdict
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

DIGEST = "0dcbb1742f2c1187e7cbcbb8e0f1d5bbf6aa0f1a764f39357b2d9afbb17c98fd"
KINDS = (
    "",
    "glass",
    "leaf",
    "water",
    "light",
    "road",
    "wall",
    "grass",
    "route",
    "metal",
    "enamel",
    "autoglass",
    "paint",
    "ceramic",
    "fanstone",
)


def material(name):
    # Original encoding from SJTU-Minhang/generate.py. Retain sRGB and
    # the material class so the Web client can relight each surface.
    prefix, _, rgb = name.partition("#")
    prefix = prefix.strip(":")
    return [*bytes.fromhex(rgb), KINDS.index(prefix) if prefix in KINDS else 0]


def extract(source, out):
    if hashlib.sha256(source.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("Expected the unmodified SJTU-Blender v11.0.0 Minhang.blend")
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.open_mainfile(
        filepath=str(source.resolve()), load_ui=False, use_scripts=False
    )
    scene = bpy.context.scene
    assert scene.unit_settings.scale_length == 1
    meshes = defaultdict(list)
    cameras = []
    for o in scene.objects:
        if o.type == "MESH":
            meshes[o.data.name].append(o)
        elif o.type == "CAMERA":
            v = o.matrix_world.to_quaternion()
            cam = o.data
            fov = (
                cam.angle_y
                if cam.sensor_fit == "VERTICAL"
                else 2 * np.arctan(np.tan(cam.angle_x / 2) * 9 / 16)
            )
            cameras.append(
                [
                    o.name,
                    list(o.matrix_world.translation),
                    list(v @ Vector((0, 0, -1))),
                    float(fov),
                ]
            )
    blocks = {}
    counts = defaultdict(int)
    for i, (name, objs) in enumerate(sorted(meshes.items())):
        o = objs[0]
        m = o.data
        v = np.empty((len(m.vertices), 3), "<f4")
        f = np.empty((len(m.polygons), 3), "<i4")
        assert len(m.loops) == f.size and not o.modifiers
        idx = np.empty(len(f), "<i4")
        m.vertices.foreach_get("co", v.ravel())
        m.loops.foreach_get("vertex_index", f.ravel())
        m.polygons.foreach_get("material_index", idx)
        mats = np.array([material(c.name) for c in m.materials], "u1")
        if not np.isfinite(v).all() or f.min() < 0 or f.max() >= len(v):
            raise ValueError(name)
        collection = o.users_collection[0].name
        instanced = collection.startswith(("03 |", "04 |"))
        if not instanced:
            assert (
                len(objs) == 1
                and o.scale[:] == (1, 1, 1)
                and o.rotation_euler[:] == (0, 0, 0)
            )
            v += np.array(o.location, dtype="<f4")
        poses = []
        if instanced:
            for a in objs:
                assert (
                    a.scale.x == a.scale.y == a.scale.z
                    and not a.rotation_euler.x
                    and not a.rotation_euler.y
                )
                poses.append([*a.location, a.rotation_euler.z, a.scale.x])
        kind = (
            "props"
            if instanced
            else "ground"
            if collection.startswith("02 |")
            else "structure"
        )
        counts[kind] += len(f)
        dest = f"{i:04d}.npz"
        np.savez(out / dest, vertices=v, faces=f, indices=idx, materials=mats)
        blocks[name] = dict(
            object=o.name,
            collection=collection,
            kind=kind,
            file=dest,
            instances=poses,
            box=[v.min(0).tolist(), v.max(0).tolist()],
            vertices=len(v),
            faces=len(f),
        )
    print(
        "Scene",
        bpy.app.version_string,
        "camera count",
        len(cameras),
        "mesh count",
        len(blocks),
        "faces",
        dict(counts),
    )
    assert (
        len(cameras) == 352 and len(blocks) == 1470 and sum(counts.values()) == 5973462
    )
    (out / "meshes.json").write_text(
        json.dumps(blocks, ensure_ascii=False), encoding="utf-8"
    )
    (out / "cameras.json").write_text(
        json.dumps(
            sorted(cameras, key=lambda c: int(c[0].split()[0])), ensure_ascii=False
        ),
        encoding="utf-8",
    )


if __name__ == "__main__":
    extract(*map(Path, sys.argv[1:]))
