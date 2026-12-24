"""Round-trip a disposable metric fixture. Run only in a fresh background Blender."""
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


def verify_mesh():
    mesh, = (obj for obj in bpy.context.scene.objects if obj.type == "MESH")
    points = np.array([mesh.matrix_world @ Vector(p) for p in mesh.bound_box])
    if (mesh.get("source_id") != "world-test" or not mesh.data.polygons or
            not np.allclose(points.min(axis=0), (1, 2, 3)) or
            not np.allclose(points.max(axis=0), (3, 6, 9))):
        raise ValueError("Mesh, source ID or world bounds changed after reopening")


def main():
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Start a fresh background process without a .blend file")
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args and args[0] and args[0] != bpy.app.version_string:
        raise RuntimeError(f"Manifest requires Blender {args[0]}, got {bpy.app.version_string}")

    with tempfile.TemporaryDirectory(prefix="world-blender-") as folder:
        blend = str(Path(folder) / "probe.blend")
        glb = str(Path(folder) / "probe.glb")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system = "METRIC"
        bpy.ops.mesh.primitive_cube_add(location=(2, 4, 6), scale=(1, 2, 3))
        bpy.context.object["source_id"] = "world-test"
        bpy.ops.wm.save_as_mainfile(filepath=blend)
        bpy.ops.wm.open_mainfile(filepath=blend, load_ui=False, use_scripts=False)
        verify_mesh()
        bpy.ops.export_scene.gltf(filepath=glb, export_format="GLB", export_yup=True, export_extras=True)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=glb)
        verify_mesh()
    print("WORLD_BLENDER_OK", bpy.app.version_string, "Python", sys.version.split()[0],
          "NumPy", np.__version__, "BLEND + GLB")


if __name__ == "__main__":
    main()
