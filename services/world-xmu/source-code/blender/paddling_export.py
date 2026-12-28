"""Export articulated copies of J38/J39 without the reservoir mooring transform.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P source-code/blender/paddling_export.py
"""
from math import pi
from pathlib import Path
import sys
import tempfile

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import watersports


def export():
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Use factory-startup in background mode")
    root = HERE.parents[1]
    folder = root / "models/326-水上运动中心"
    assets = root / "source-code/frontend-web-ux/public/assets"
    folder.mkdir(exist_ok=True)
    for name, board, color in [
        ("kayak", False, watersports.RED),
        ("sup", True, watersports.BLUE),
    ]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        collection = bpy.context.scene.collection
        materials = {}
        hull = watersports.small_hull(color, board)
        paddle = watersports.paddle(board)
        # The rider faces -Z after glTF's Y-up conversion. Leave the shaft
        # centred on its local X axis so both hand targets can follow it.
        for part, label, base, turn in [
            (hull, "Hull", color, pi / 2),
            (paddle, "Paddle", "242e35", 0),
        ]:
            obj = part.emit(collection, materials, label, base)
            obj.name = label
            obj.location = (0, 0, 0)
            obj.rotation_euler.z = turn
            del obj["placement"], obj["lake_way"]
        bpy.context.view_layer.update()
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            source = Path(tmp) / (name + ".blend")
            model = Path(tmp) / (name + ".glb")
            bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
            bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
            if {o.name for o in bpy.context.scene.objects} != {"Hull", "Paddle"}:
                raise RuntimeError("Missing equipment after reloading " + name)
            bpy.ops.export_scene.gltf(
                filepath=str(model), export_format="GLB", export_animations=False,
                export_cameras=False, export_lights=False, export_yup=True,
                export_materials="EXPORT", export_texcoords=False,
            )
            if model.stat().st_size < 1024:
                raise RuntimeError("Empty export for " + name)
            source.replace(folder / source.name)
            model.replace(assets / model.name)


if __name__ == "__main__":
    export()
