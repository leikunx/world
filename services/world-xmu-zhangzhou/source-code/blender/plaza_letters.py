"""Red freestanding letter boards at Jiageng Square, 108 south and 109 north.

J04-04, EW54-05 and EW104-04 establish two groups of six, read left
to right from the gate. These are our own stroke drawings on a 100 unit
grid, top left origin. Their exact profiles and the backs are estimates.
Rebuild with Blender 4.5, --factory-startup --disable-autoexec.
"""

import sys
from collections import Counter
from pathlib import Path
from math import hypot
import bpy
import bmesh
from mathutils import Vector, geometry

sys.path.insert(0, str(Path(__file__).resolve().parent))
import exterior_blocks as parts

# Each pen path has its own stroke width, followed by xy pairs.
letters = {
    "弘": [
        [10, 5, 10, 39, 10, 39, 33, 10, 33, 7, 53, 39, 53, 36, 89, 32, 93, 15, 91],
        [11, 76, 5, 65, 51, 55, 86, 89, 80],
        [10, 76, 55, 94, 94],
    ],
    "扬": [
        [10, 21, 3, 21, 89, 18, 94, 6, 92],
        [9, 3, 26, 39, 26],
        [9, 3, 64, 39, 49],
        [10, 42, 12, 84, 12, 45, 42, 91, 42, 88, 86, 83, 93, 68, 91],
        [9, 56, 43, 49, 62, 37, 75],
        [9, 75, 43, 68, 68, 60, 82, 46, 94],
    ],
    "嘉": [
        [8, 7, 12, 93, 12],
        [9, 50, 2, 50, 25],
        [7, 13, 24, 87, 24],
        [7, 20, 35, 80, 35, 80, 47, 20, 47, 20, 35],
        [7, 29, 48, 34, 59],
        [7, 71, 48, 66, 59],
        [8, 4, 59, 96, 59],
        [8, 6, 72, 45, 72, 43, 91, 40, 94, 29, 94],
        [8, 25, 60, 22, 78, 16, 88, 5, 95],
        [8, 58, 71, 88, 71, 88, 93, 58, 93, 58, 71],
    ],
    "庚": [
        [10, 46, 3, 56, 16],
        [10, 96, 17, 16, 17, 16, 59, 13, 80, 7, 93],
        [8, 29, 33, 84, 33, 84, 62, 28, 62],
        [8, 21, 47, 97, 47],
        [10, 55, 20, 55, 52, 52, 69, 43, 83, 24, 94],
        [10, 58, 64, 70, 79, 94, 93],
    ],
    "精": [
        [9, 22, 3, 22, 97],
        [8, 5, 14, 12, 35],
        [8, 39, 13, 31, 34],
        [9, 3, 43, 40, 43],
        [8, 21, 45, 14, 64, 4, 79],
        [8, 23, 47, 37, 65],
        [8, 44, 14, 94, 14],
        [7, 46, 27, 92, 27],
        [8, 41, 40, 97, 40],
        [9, 69, 3, 69, 40],
        [9, 49, 97, 49, 52, 89, 52, 89, 92, 86, 94, 74, 94],
        [7, 49, 65, 89, 65],
        [7, 49, 79, 89, 79],
    ],
    "神": [
        [10, 14, 4, 26, 19],
        [9, 3, 27, 35, 27, 26, 43, 14, 56, 4, 64],
        [10, 22, 50, 22, 97],
        [8, 24, 46, 39, 63],
        [9, 46, 22, 91, 22, 91, 73, 46, 73, 46, 22],
        [8, 46, 47, 91, 47],
        [10, 68, 3, 68, 97],
    ],
    "奋": [
        [10, 5, 22, 95, 22],
        [11, 51, 2, 48, 20, 34, 35, 15, 45, 4, 48],
        [10, 55, 22, 72, 37, 96, 46],
        [9, 19, 51, 81, 51, 81, 92, 19, 92, 19, 51],
        [8, 19, 71, 81, 71],
        [9, 50, 51, 50, 92],
    ],
    "进": [
        [10, 9, 6, 24, 24],
        [10, 3, 41, 21, 41, 21, 79, 32, 89, 46, 91, 97, 91],
        [10, 22, 78, 4, 92],
        [10, 33, 25, 92, 25],
        [10, 29, 50, 97, 50],
        [10, 50, 4, 50, 48, 48, 64, 37, 79],
        [10, 75, 4, 75, 82],
    ],
    "一": [[14, 4, 49, 96, 49]],
    "流": [
        [10, 10, 5, 27, 18],
        [10, 5, 33, 22, 46],
        [10, 9, 93, 25, 60],
        [9, 55, 3, 65, 17],
        [9, 32, 20, 96, 20],
        [9, 57, 21, 36, 45, 85, 42],
        [9, 74, 30, 93, 51],
        [9, 43, 54, 42, 73, 39, 84, 30, 94],
        [9, 61, 54, 61, 94],
        [9, 80, 53, 80, 89, 84, 93, 93, 92, 95, 78],
    ],
    "征": [
        [10, 34, 4, 21, 18, 5, 27],
        [10, 35, 32, 20, 48, 4, 60],
        [10, 20, 49, 20, 97],
        [10, 40, 13, 94, 13],
        [10, 70, 13, 70, 89],
        [10, 70, 48, 93, 48],
        [10, 46, 39, 46, 89],
        [10, 30, 90, 97, 90],
    ],
    "程": [
        [9, 6, 15, 23, 12, 40, 7],
        [9, 24, 11, 24, 97],
        [9, 3, 35, 42, 35],
        [9, 23, 37, 15, 57, 4, 73],
        [8, 25, 39, 36, 55],
        [9, 49, 10, 88, 10, 88, 36, 49, 36, 49, 10],
        [9, 43, 50, 94, 50],
        [8, 45, 69, 92, 69],
        [10, 69, 50, 69, 91],
        [10, 37, 91, 97, 91],
    ],
}
groups = {"108": "弘扬嘉庚精神", "109": "奋进一流征程"}


def profile(paths):
    pts, faces = [], []
    for w, *coords in paths:
        r = w / 2
        line = list(zip(coords[::2], coords[1::2]))
        for i, ((x, y), (X, Y)) in enumerate(zip(line, line[1:])):
            a, b = X - x, Y - y
            m = hypot(a, b)
            a, b = a / m * r, b / m * r
            if i:
                x -= a
                y -= b
            if i < len(line) - 2:
                X += a
                Y += b
            start = len(pts)
            pts.extend(
                [
                    Vector((u, 100 - v))
                    for u, v in [
                        (x - b, y + a),
                        (X - b, Y + a),
                        (X + b, Y - a),
                        (x + b, y - a),
                    ]
                ]
            )
            faces.append(list(range(start, start + 4)))
    # One watertight union per glyph. Preserve counters and disjoint strokes.
    verts, _, tri, _, _, ids = geometry.delaunay_2d_cdt(pts, [], faces, 0, 0.02)
    keep = [t for t, ref in zip(tri, ids) if ref]
    used = sorted({i for face in keep for i in face})
    points = [(round(verts[i].x, 3), round(verts[i].y, 3)) for i in used]
    caps = [[used.index(i) for i in t] for t in keep]
    assert len(used) == len(set(points)) and all(len(t) == 3 for t in caps)
    edges = Counter((a, b) for t in caps for a, b in zip(t, t[1:] + t[:1]))
    rim = [[a, b] for a, b in edges if (b, a) not in edges]
    return dict(
        xy=[k for p in points for k in p],
        tri=[k for t in caps for k in t],
        rim=[k for v in rim for k in v],
    )


def raised(ch, shape, x, slot):
    xy, tri, rim = shape.values()
    n = len(xy) // 2
    pts = [
        ((a - 50) * 0.0108, y, (b - 50) * 0.0108)
        for y in [-0.089, 0.089]
        for a, b in zip(xy[::2], xy[1::2])
    ]
    faces = []
    for a, b, c in zip(tri[::3], tri[1::3], tri[2::3]):
        faces.extend([(a, b, c), (c + n, b + n, a + n)])
    faces.extend((b, a, a + n, b + n) for a, b in zip(rim[::2], rim[1::2]))
    mesh = bpy.data.meshes.new(ch)
    mesh.from_pydata(pts, [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    assert all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True) > 0, ch
    bm.free()
    mesh.materials.append(slot)
    obj = bpy.data.objects.new(ch, mesh)
    parts.col.objects.link(obj)
    obj.location = (x, 0.285, 1.638)


def save(code, name):
    blend = parts.folder / (name + ".blend")
    glb = parts.folder / (name + ".glb")
    before = parts.bounds()
    scene = bpy.context.scene
    count = len(scene.objects)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend), load_ui=False, use_scripts=False)
    assert before == parts.bounds()
    bpy.ops.export_scene.gltf(filepath=str(glb), export_format="GLB", export_yup=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    assert len(bpy.context.scene.objects) == count
    assert max(abs(a - b) for a, b in zip(parts.bounds(), before)) < 0.001
    print(
        "ZZ_EXTERIOR_OK" if name == "white" else "ZZ_LETTERS_OK",
        code,
        before,
        count,
        flush=True,
    )


# Short feet under solid strokes, including the single high crossbar.
mounts = dict(
    zip(
        "弘扬嘉庚精神奋进一流征程",
        [
            [29, 71],
            [20, 82],
            [38, 76],
            [38, 75],
            [22, 84],
            [22, 68],
            [28, 72],
            [34, 76],
            [29, 71],
            [35, 84],
            [20, 76],
            [24, 75],
        ],
    )
)
for code, label in groups.items():
    parts.reset(code)
    parts.box("石座", 0, 0, 0.095, 9.52, 1.39, 0.19, "stone")
    parts.box("花阶", 0, 0.19, 0.29, 9.38, 0.87, 0.20, "trim")
    parts.box("题字底板", 0, 0.285, 0.702, 9.38, 0.49, 0.624, "oxide")
    for i, ch in enumerate(label):
        x = (i - 2.5) * 1.417
        parts.box("字框" + ch, x, 0.285, 1.638, 1.08, 0.178, 1.08, "sandbrick")
        for u in mounts[ch]:
            top = 1.64 if ch == "一" else 1.34
            parts.box(
                "扁钢支架",
                x + (u - 50) * 0.0108,
                0.342,
                (1.007 + top) / 2,
                0.042,
                0.046,
                top - 1.007,
                "steel",
            )
    save(code, "white")

profiles = {k: profile(v) for k, v in letters.items()}
for code, label in groups.items():
    bpy.ops.wm.open_mainfile(
        filepath=str(parts.folder.parent / code / "white.blend"),
        load_ui=False,
        use_scripts=False,
    )
    parts.folder = parts.folder.parent / code
    parts.col = bpy.data.collections[code]
    slot = bpy.data.materials.new("暖金漆")
    slot.diffuse_color = (0.92, 0.49, 0.132, 1)
    slot.metallic = 0.44
    slot.roughness = 0.38
    for i, ch in enumerate(label):
        bpy.data.objects.remove(parts.col.objects["字框" + ch], do_unlink=True)
        raised(ch, profiles[ch], (i - 2.5) * 1.417, slot)
    bpy.data.materials["oxide"].diffuse_color = (0.68, 0.021, 0.018, 1)
    save(code, "fine")
parts.write("plaza-letters.json", dict(mounts=mounts, profiles=profiles))
