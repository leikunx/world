"""Refine the inspected white collection. Never modify the source file."""

import hashlib
import json
from pathlib import Path

import bpy
import numpy as np


def refine(m):
    original = bpy.data.collections.get(m.name)
    scene = bpy.context.scene
    if not original or not np.allclose(tuple(scene["frame"]), m.frame):
        raise RuntimeError("White collection or survey frame has changed")
    # Validate every named white member against the schedule first, including
    # its local vertices. An artist edit requires an explicit new survey.
    for name, mesh in m.layers.items():
        obj = original.objects.get(name)
        if not obj or len(mesh.points) != len(obj.data.vertices):
            raise RuntimeError(f"White model topology changed for {name}")
        co = np.empty(len(mesh.points) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", co)
        if not np.allclose(co.reshape((-1, 3)), np.asarray(mesh.points), atol=0.00001):
            raise RuntimeError(f"White model shape changed for {name}")
    scene["whiteSource"] = Path(bpy.data.filepath).name
    scene["whiteSHA256"] = hashlib.sha256(
        Path(bpy.data.filepath).read_bytes()
    ).hexdigest()
    # Keep the checked opening geometry, replacing the white material pass
    # and the two seat proxies. Re-use the inspected collection.
    for name in ("Ground stalls", "Upper stalls"):
        if name in m.layers:
            del m.layers[name]
    m.shell = set(m.layers)
    m.ornament = True
    if m.key == "jiannan":
        import hall_front
        import house
        import roofs

        hall_front.finish(m)
        roofs.finish(m)
        house.finish(m)
    else:
        import centre

        centre.finish(m)


def emit(model, folder):
    folder = Path(folder)
    web = "jiannan-hall" if model.key == "jiannan" else "ziqin-centre"
    build = bpy.data.collections[model.name]
    parts = [obj for obj in build.objects if obj.get("detail")]
    template = None
    if model.key == "jiannan":
        from house import chair

        template = chair().build(bpy.context.scene.collection, "Walnut", {}, False)
        parts.append(template)
    meta = {}
    for label, objects in [
        (web, parts),
        (model.key + "-complete", list(build.objects)),
    ]:
        path = folder / (label + ".glb")
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            use_selection=True,
            export_format="GLB",
            export_materials="NONE",
            export_vertex_color="ACTIVE",
            export_normals=True,
            export_animations=False,
            export_extras=False,
            export_cameras=False,
            export_lights=False,
            export_texcoords=False,
            export_yup=True,
        )
        meta[label] = {
            "bytes": path.stat().st_size,
            "meshes": len(objects),
            "triangles": sum(len(obj.data.loop_triangles) for obj in objects),
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "min": [
                min(
                    obj.bound_box[i][k] + obj.location[k]
                    for obj in objects
                    for i in range(8)
                )
                for k in range(3)
            ],
            "max": [
                max(
                    obj.bound_box[i][k] + obj.location[k]
                    for obj in objects
                    for i in range(8)
                )
                for k in range(3)
            ],
        }
    if template:
        bpy.data.objects.remove(template, do_unlink=True)
    (folder / "exports.json").write_text(json.dumps(meta, indent=2) + "\n")
    print("EXPORT", meta)
