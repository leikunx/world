"""Extract small, unlit source meshes from a copy of the XMU FPV shot assets.

Run with Blender 4.5 in background mode on XMU-FPV.blend. Inputs are read
only. The game supplies placement and lighting on its own surveyed terrain.
"""

import sys
from pathlib import Path

import bmesh
import bpy
from mathutils.geometry import intersect_point_line


def simplify(points, tolerance):
    """Keep all stroke corners and reduce curves to a millimetre tolerance."""
    if len(points) < 3:
        return points
    a, b = points[0], points[-1]
    distances = [(p - intersect_point_line(p, a, b)[0]).length for p in points[1:-1]]
    if max(distances) <= tolerance:
        return [a, b]
    i = 1 + distances.index(max(distances))
    return simplify(points[:i + 1], tolerance)[:-1] + simplify(points[i:], tolerance)


def strokes(mesh):
    # Internal edges occur twice in opposite directions. Keep the outline of
    # the raised face, ignoring the bevel, back and hidden side walls.
    top = max(v.co.z for v in mesh.vertices)
    border = {}
    for face in mesh.polygons:
        if all(mesh.vertices[i].co.z > top - 1e-5 for i in face.vertices):
            for i, j in zip(face.vertices, list(face.vertices[1:]) + [face.vertices[0]]):
                if (j, i) in border:
                    del border[j, i]
                else:
                    border[i, j] = True
    adjacent = dict(border.keys())
    assert len(adjacent) == len(border)
    tolerance = min(0.0017, 0.004 * max(v.co.y for v in mesh.vertices))
    while adjacent:
        first = i = min(adjacent)
        points = []
        while True:
            points.append(mesh.vertices[i].co.xy)
            i = adjacent.pop(i)
            if i == first:
                break
        mid = max(range(len(points)), key=lambda j: (points[j] - points[0]).length)
        loop = simplify(points[:mid + 1], tolerance)[:-1]
        loop += simplify(points[mid:] + [points[0]], tolerance)[:-1]
        yield loop if len(loop) >= 3 else points


def inscription(name, text):
    source = bpy.data.objects["楣题 · " + text]
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "2D"
    curve.fill_mode = "BOTH"
    curve.extrude = (max(v.co.z for v in source.data.vertices) -
                     min(v.co.z for v in source.data.vertices)) / 2
    depth = curve.extrude
    for line in strokes(source.data):
        ring = curve.splines.new("POLY")
        ring.use_cyclic_u = True
        ring.points.add(len(line) - 1)
        for point, (x, y) in zip(ring.points, line):
            point.co = (x, y, 0, 1)
    temp = bpy.data.objects.new("Outline", curve)
    bpy.context.scene.collection.objects.link(temp)
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(temp.evaluated_get(graph))
    bpy.data.objects.remove(temp, do_unlink=True)
    bpy.data.curves.remove(curve)
    # glTF Y-up. Anchor the rear face on the wall, not the mid-plane.
    for v in mesh.vertices:
        x, y, z = v.co
        v.co = (x, -z - depth, y)
    return part(name, mesh)


def part(name, mesh):
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00001)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.name = name
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def save(folder, slug, objects, color=False):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    path = folder / (slug + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(path), use_selection=True, export_format="GLB", export_materials="NONE",
        export_vertex_color="ACTIVE" if color else "NONE", export_normals=color,
        export_animations=False, export_texcoords=False, export_yup=True,
    )
    print(path, path.stat().st_size, [(ob.name, len(ob.data.vertices), len(ob.data.polygons)) for ob in objects])
    assert path.stat().st_size < 100_000


out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(exist_ok=True, parents=True)
save(out, "library-letters", [
    inscription("Library", "图 书 馆"), inscription("English", "L I B R A R Y"),
])
# Use the same empty-scene label as the independent Blender exports.
bpy.context.scene.name = "Scene"
# The two original straight gables in the film have been superseded
# by the stepped parapets recorded in photograph 044.
sys.dont_write_bytecode = True
directory = Path(__file__).resolve().parent
sys.path[:0] = [str(directory / "haiyun"), str(directory / "landmarks")]
from gables import firewall

save(out, "haiyun-gables", [
    firewall(depth, compact=True).build(bpy.context.scene.collection, label, {}, False)
    for depth, label in [(16, "Gable58"), (15, "Gable55")]
], True)
# Jiannan and the field have independent tracings from the present
# building. Do not overwrite those faces with the film's generic font.
from inscriptions import save_jiannan

save_jiannan(out)
