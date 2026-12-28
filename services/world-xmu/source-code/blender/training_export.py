"""Rebuild only the lake equipment, in campus metres. No changes to the master scene.

Run via Blender in background factory mode with auto-execution disabled:
blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P source-code/blender/training_export.py
"""
import json
import sys
import tempfile
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import watersports


def export():
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Use a new factory-startup scene in background mode")
    root = HERE.parents[1]
    folder = root / "models/326-水上运动中心"
    folder.mkdir(exist_ok=True)
    asset = root / "source-code/frontend-web-ux/public/assets/watersports.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dock = bpy.data.collections.new("326 · 思源谷水上训练基地")
    bpy.context.scene.collection.children.link(dock)
    info = watersports.build(dock)
    bpy.context.view_layer.update()
    if len(dock.all_objects) != 12:
        raise RuntimeError("Incomplete equipment collection")
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        work = Path(tmp)
        source = work / "watersports.blend"
        bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
        bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
        obj = bpy.context.scene.collection.all_objects
        if len(obj) != info["objects"] or sum(len(o.data.loop_triangles) for o in obj) != info["triangles"]:
            raise RuntimeError("Saved and reopened geometry disagree")
        model = work / asset.name
        bpy.ops.export_scene.gltf(
            filepath=str(model), export_format="GLB", export_animations=False,
            export_cameras=False, export_lights=False, export_yup=True,
            export_materials="EXPORT", export_extras=True,
            export_texcoords=True, export_apply=False,
        )
        if not model.is_file() or model.stat().st_size < 1024:
            raise RuntimeError("Empty equipment export")
        source.replace(folder / source.name)
        model.replace(asset)
        print(json.dumps(info, ensure_ascii=False))


if __name__ == "__main__":
    export()
