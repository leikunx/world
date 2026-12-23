"""Extract editable Xiang'an studies for the web. See not-code/landmark-studies.md."""
import hashlib
import json
from pathlib import Path

import bpy

MODELS = Path(__file__).resolve().parents[2] / "models"
NAMES = {
    "学武楼": "Xuewu",
    "坤銮楼": "Kunluan",
    "文宣楼": "Wenxuan",
    "主楼群5号楼": "Building5",
    "主校门·南广场": "Plaza",
    "黄朝阳楼": "Huang",
    "周隆泉楼": "Zhou",
    "新工科大楼": "Engineering",
}
# Pane surrounds, bars and sills share one instanced bay in the color view.
REPEATED = {"窗套", "窗棂", "窗台", "檐托", "遮阳竖肋"}
PROFILES = {"山花", "圆窗", "拱券"}


def round_mm(values):
    return [round(n, 3) for n in values]


def blocks(mesh):
    """Convert the source's rectangular rings to Y-up boxes or hipped roof courses."""
    assert len(mesh.vertices) % 8 == 0
    for i in range(0, len(mesh.vertices), 8):
        raw = [v.co for v in mesh.vertices[i:i+8]]
        x, y, z = zip(*raw)
        width, depth = max(x) - min(x), max(y) - min(y)
        box = [(max(x)+min(x))/2, -(max(y)+min(y))/2, width, depth, min(z), max(z)-min(z)]
        if min(x[4:]) != min(x) or min(y[4:]) != min(y):
            box.extend([max(x[4:])-min(x[4:]), max(y[4:])-min(y[4:])])
        assert min(width, depth, box[5]) > 0
        yield round_mm(box)


def bays(mesh, surrounds):
    """Pack each original row of glazing as start, bay pitch and count."""
    panes = list(blocks(mesh))
    frames = list(blocks(surrounds))
    assert len(frames) == len(panes)
    runs = {}
    i = 0
    while i < len(panes):
        x, z, w, d, y, h = panes[i]
        across = w > d
        end = i + 1
        while end < len(panes):
            u, v, width, depth, floor, height = panes[end]
            if (w, d, y, h) != (width, depth, floor, height) or (v != z if across else u != x):
                break
            end += 1
        n = end - i
        assert n >= 2
        first = x if across else z
        last = panes[end-1][0 if across else 1]
        pitch = (last-first)/(n-1)
        # Keep adjoining wings on the same plane as separate runs.
        assert all(abs(p[0 if across else 1] - first - j*pitch) < .002
                   for j,p in enumerate(panes[i:end]))
        sign = 1 if (z - frames[i][1] if across else x - frames[i][0]) > 0 else -1
        key = (x, z, sign * (1 if across else 2), max(w, d), h, n, round(pitch, 5))
        runs.setdefault(key, []).append(y)
        i = end
    return [[*key, *floors] for key, floors in runs.items()]


def profile(mesh):
    # Extruded pediments, arches and oculi have two matching end rings.
    n = len(mesh.polygons[0].vertices)
    assert len(mesh.vertices) == n * 2
    pts = [v.co for v in mesh.vertices]
    return round_mm([-pts[n].y, pts[n].y - pts[0].y] +
                    [c for p in pts[:n] for c in (p.x, p.z)])


def scene(file):
    bpy.ops.wm.open_mainfile(filepath=str(MODELS / file), use_scripts=False)
    assert not bpy.data.libraries
    data = {}
    for name, key in NAMES.items():
        collection = bpy.data.collections[name]
        parts = {}
        for obj in collection.objects:
            if obj.type != 'MESH':
                continue
            part = obj.name.split('.')[0]
            if part in REPEATED:
                continue
            assert obj.parent.name == name and obj.matrix_basis.is_identity
            color = obj.active_material.name
            if part == '玻璃':
                frame, = [o for o in collection.objects if o.name.split(".")[0] == "窗套"]
                parts["bays"] = bays(obj.data, frame.data)
            elif part in PROFILES:
                parts.setdefault(part + '/' + color, []).append(profile(obj.data))
            else:
                parts.setdefault(part + '/' + color, []).extend(blocks(obj.data))
        data[key] = parts
    return data


def statue():
    """Evaluate the embedded collection only, reducing dense sculpt and inscription meshes."""
    plaza = bpy.data.collections["主校门·南广场"]
    source, = [o.instance_collection for o in plaza.objects if o.instance_collection]
    target = bpy.context.scene.collection
    objects = []
    for obj in source.all_objects:
        if obj.type != "MESH":
            continue
        copy = obj.copy()
        copy.data = obj.data.copy()
        copy.parent = None
        copy.matrix_world = obj.matrix_world
        target.objects.link(copy)
        objects.append(copy)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
        if len(obj.data.vertices) > 30:
            reduce = obj.modifiers.new('Web', 'DECIMATE')
            reduce.ratio = .12 if obj.active_material.name == 'Letters' else min(.18, 650 / len(obj.data.vertices))
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    statue = bpy.context.object
    statue.name = "ChenJiageng"
    statue.data.name = "Bronze"
    # Bake the object's transform so the foot of the original plinth is at local zero.
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    base = min(v.co.z for v in statue.data.vertices)
    for vertex in statue.data.vertices:
        vertex.co.z -= base
    assert 5 < statue.dimensions.z < 8
    bpy.ops.export_scene.gltf(
        filepath=str(MODELS / "jiageng.glb"), export_format='GLB', export_yup=True,
        use_selection=True, export_texcoords=False, export_animations=False, export_cameras=False,
        export_lights=False, export_image_format='NONE', export_extras=False,
    )


white = scene("xiang-an-white.blend")
detail = scene("xiang-an.blend")
for key, parts in white.items():
    # The white and detailed studies must agree on every wing and ridge.
    for part in ['主体', '坡屋面', '平屋面', '校门石柱', '水面']:
        if part + '/trim' in parts:
            assert parts[part + '/trim'] == next(v for k,v in detail[key].items() if k.split('/')[0] == part)
files = {f: hashlib.sha256((MODELS / f).read_bytes()).hexdigest()
         for f in ('xiang-an.blend', 'xiang-an-white.blend')}
glazing = {name: parts.pop("bays") for name, parts in detail.items() if "bays" in parts}
(MODELS / "landmark-bays.json").write_text(
    json.dumps(glazing, separators=(',', ':')) + '\n', encoding='utf8',
)
(MODELS / "landmarks.json").write_text(
    json.dumps(dict(sources=files, studies=detail), ensure_ascii=False, separators=(',', ':')) + '\n',
    encoding='utf8',
)
statue()
