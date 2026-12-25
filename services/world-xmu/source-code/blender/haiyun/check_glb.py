"""Read exported glTF into a clean Blender and verify dimensions and attributes."""

import hashlib
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


def bounds(objects):
    pts = np.asarray(
        [list(o.matrix_world @ Vector(p)) for o in objects for p in o.bound_box]
    )
    return np.stack([pts.min(axis=0), pts.max(axis=0)])


def main(folder):
    verified = {}
    manifest = json.loads((folder / "exports.json").read_bytes())
    for name, meta in manifest.items():
        path = folder / (name + ".glb")
        assert hashlib.sha256(path.read_bytes()).hexdigest() == meta["sha256"]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path), import_shading="NORMALS")
        bpy.context.view_layer.update()
        objects = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
        assert len(objects) == meta["objects"]
        assert sorted(ob.name for ob in objects) == meta["names"]
        extent = bounds(objects)
        assert np.allclose(extent, np.asarray(meta["bounds"]), atol=0.0003), extent
        triangles = 0
        for o in objects:
            mesh = o.data
            assert (
                mesh.color_attributes and len(mesh.vertices) and len(mesh.polygons)
            ), o.name
            assert o.matrix_world.to_3x3().determinant() > 0
            if mesh.validate(verbose=True):
                raise ValueError(o.name)
            triangles += len(mesh.loop_triangles)
            normals = np.empty(len(mesh.vertices) * 3, dtype=np.float32)
            mesh.vertices.foreach_get("normal", normals)
            lengths = np.linalg.norm(normals.reshape(-1, 3), axis=1)
            if not np.allclose(lengths, 1, atol=0.0001):
                raise ValueError((o.name, float(lengths.min())))
        assert triangles == meta["triangles"]
        verified[name] = {
            "bounds": extent.tolist(),
            "triangles": triangles,
            "objects": len(objects),
            "sha256": meta["sha256"],
        }
        print("Verified mesh", name, len(objects), triangles)
    (folder / "roundtrip.json").write_text(json.dumps(verified, indent=2))


if __name__ == "__main__":
    main(Path(sys.argv[-1]))
