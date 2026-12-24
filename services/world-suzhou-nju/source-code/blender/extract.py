"""Read the unmodified SpatiaOS v1.0.0 scene in Blender 4.5 LTS.

Run with --factory-startup --disable-autoexec and pass a scratch directory
after --. No operators, evaluated animation or file writes to the source.
"""
import collections
import hashlib
import json
from pathlib import Path
import sys

import bpy
import numpy as np

SHA = "07c0b01eb54357dd338bc15bdfbdcc89a90e10d0be5f6add5b29a9089978440f"
out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(parents=True, exist_ok=True)
with open(bpy.data.filepath, "rb") as source:
    if hashlib.file_digest(source, "sha256").hexdigest() != SHA:
        raise ValueError("Expected the original NJU-Suzhou-Campus.blend v1.0.0")
scene = next(s for s in bpy.data.scenes if s.name.startswith("07 "))
assert scene.unit_settings.scale_length == 1 and len(scene.objects) == 28130
materials = list(bpy.data.materials)
palette = {m.name: i for i, m in enumerate(materials)}
colors = [[m.name, list(m.diffuse_color[:3])] for m in materials]
objects = []
plants = []
sizes = collections.Counter()
seen = set()


def array(data, key, dtype="f", columns=3):
    values = np.empty(len(data) * columns, dtype=dtype)
    data.foreach_get(key, values)
    return values.reshape(-1, columns)


def export(obj, group, path):
    if obj.type != "MESH" or obj.hide_render or obj.name in seen:
        return
    seen.add(obj.name)
    d = obj.data
    m = np.asarray(obj.matrix_world, dtype="f")
    vertices = np.einsum("ij,kj->ki", m[:3, :3], array(d.vertices, "co")) + m[:3, 3]
    if not len(d.polygons):
        # The point cloud driving Instance on Points includes exact sizes and
        # Euler rotations. Extract once instead of realizing 468,837 instances.
        if "size_m" in d.attributes:
            size = array(d.attributes["size_m"].data, "vector")
            turn = array(d.attributes["turn"].data, "vector")
            species = obj.name.split(" × ")[0]
            count = len(vertices)
            nodes = obj.modifiers[0].node_group.nodes
            proxy = next(n for n in nodes if n.type == "OBJECT_INFO").inputs[0].default_value
            plants.append([species, proxy.name, count])
            np.column_stack([vertices, size, turn]).astype("<f4").tofile(instances)
        return
    if group in (18, 19):
        return  # film fog and far horizon beyond the playable area
    triangles = array(d.loop_triangles, "vertices", "i")
    mat = np.array([palette[slot.name] for slot in obj.material_slots], dtype="<u2")
    if len(mat) > 1:
        face = array(d.loop_triangles, "material_index", "i", 1).ravel()
        face_mat = mat[face]
    else:
        face_mat = np.full(len(triangles), mat[0], dtype="<u2")
    if np.linalg.det(m[:3, :3]) < 0:
        triangles = triangles[:, ::-1]
    objects.append([group, path, obj.name, len(vertices), len(triangles), geometry.tell()])
    sizes[group] += len(triangles)
    vertices.astype("<f4").tofile(geometry)
    triangles.astype("<i4").tofile(geometry)
    face_mat.tofile(geometry)


def visit(collection, group, path=""):
    for obj in collection.objects:
        export(obj, group, path)
    for child in collection.children:
        visit(child, group, path + "/" + child.name)


with (out / "meshes.raw").open("wb") as geometry, (out / "trees.raw").open("wb") as instances:
    for child in scene.collection.children:
        visit(child, int(child.name[:2]))
        print("Collection", child.name, len(objects), geometry.tell(), flush=True)

for img in bpy.data.images:
    if img.packed_file and any(tag in img.name.lower() for tag in ("diff", "color", "albedo")):
        (out / Path(img.name).name).write_bytes(img.packed_file.data)
(out / "source.json").write_text(json.dumps(dict(
    source=SHA, scene=scene.name, palette=colors, objects=objects, plants=plants,
    triangles=sizes, blender=bpy.app.version_string), ensure_ascii=False))
print("EXTRACTED", len(objects), "MESHES", sum(sizes.values()), "TRIANGLES",
      sum(row[2] for row in plants), "PLACEMENTS", dict(sizes))
