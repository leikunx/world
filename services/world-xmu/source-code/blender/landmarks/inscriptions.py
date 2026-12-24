"""Extrude measured outlines with their photographed reading order. No font lookup.

The local point (0,0) is the top left of the rectified inscription plane.
Source identifiers and trace limits are documented with the corresponding
location. A cyclic ring can represent an inner counter as well as a stroke.
"""

import json
from pathlib import Path

import bmesh
import bpy

ROOT = Path(__file__).resolve().parents[3] / "data" / "survey" / "inscriptions"


def outline(name, width, height, depth):
    sample = json.loads((ROOT / (name + ".json")).read_text(encoding="utf-8"))
    w, h = sample["size"]
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = depth / 2
    for path in sample["rings"]:
        ring = curve.splines.new("POLY")
        ring.use_cyclic_u = True
        ring.points.add(len(path) - 1)
        for point, (x, y) in zip(ring.points, path):
            point.co = ((x / w - 0.5) * width, (0.5 - y / h) * height, 0, 1)
    temp = bpy.data.objects.new("Outline", curve)
    bpy.context.scene.collection.objects.link(temp)
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(graph))
    bpy.data.objects.remove(temp, do_unlink=True)
    bpy.data.curves.remove(curve)
    for vertex in mesh.vertices:
        x, y, z = vertex.co
        vertex.co = (x, -z - depth / 2, y)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.000001)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    if mesh.validate() or not mesh.polygons:
        raise ValueError(f"Incomplete lettering: {name}")
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj["inscription"] = sample["reading"]
    obj["source"] = sample["source"]
    return obj


def create_jiannan():
    # Face sizes include the small flanking characters, matching the tablet
    # aspect ratios. The upper tablet is grey stone, the lower panels are gold.
    return [
        outline("Hall", 3.52, 0.812, 0.035),
        outline("Field", 1.39, 0.49, 0.033),
        outline("FieldWest", 0.419, 1.49, 0.016),
        outline("FieldEast", 0.419, 1.49, 0.016),
    ]


# Dimensions are the whole rectified field, including inter-character gaps,
# not four identical em squares. Each plate has a separate sight line.
PLACARDS = {
    "Danan": (4.98, 1.16, 0.058),
    "Qunxian": (5.74, 1.26, 0.095),
    "South": (5.22, 0.775, 0.056),
    "Baicheng": (5.5, 0.693, 0.042),
    "Luxun": (5.57, 1.395, 0.043),
}


def save_jiannan(folder):
    return export_objects(folder / "jiannan-letters.glb", create_jiannan())


def save_placards(folder):
    for key, dimensions in PLACARDS.items():
        objects = [outline(key, *dimensions)]
        export_objects(folder / (key.lower() + "-plaque.glb"), objects)


def export_objects(path, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        use_selection=True,
        export_format="GLB",
        export_materials="NONE",
        export_vertex_color="NONE",
        export_normals=False,
        export_animations=False,
        export_texcoords=False,
        export_yup=True,
    )
    print(path, path.stat().st_size)
    if path.stat().st_size >= 100_000:
        raise ValueError("Split or simplify before use in the small landmark tier")
    return objects


if __name__ == "__main__":
    import sys

    target = Path(sys.argv[sys.argv.index("--") + 1])
    target.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if "--placards" in sys.argv:
        save_placards(target)
    else:
        save_jiannan(target)
