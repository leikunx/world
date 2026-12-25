"""Reopen 051 and verify the editable parts in Blender and a GLB round trip.

Blender --background --factory-startup --disable-autoexec --python-exit-code 1
--python stand-detail.py -- mesh.json 051-white.blend new-output-directory
"""
import hashlib
import json
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

mesh_file, white, out = map(Path, sys.argv[sys.argv.index("--")+1:])
out.mkdir(parents=True, exist_ok=True)
master = out/'051-detail.blend'
asset = out/'051-detail.glb'
if master.exists() or asset.exists():
    raise FileExistsError(out)
data = json.loads(mesh_file.read_text())
assert data['id'] == '051'
bpy.ops.wm.open_mainfile(filepath=str(white), load_ui=False, use_scripts=False)
group = bpy.data.collections['051']
height = group.objects['中央台基'].dimensions.z
assert abs(height-2.688) < .00001
for obj in list(group.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
group['scope'] = 'Terrace, enclosed dais, all rails, west covered return, five service rooms and the canopy.'
group['reference_mesh'] = hashlib.sha256(mesh_file.read_bytes()).hexdigest()
group['survey_frame'] = json.dumps(data['stand'])
colors = {}


def material(rgb):
    name = ''.join(f'{k:02x}' for k in rgb)
    if name not in colors:
        m = bpy.data.materials.new('色样-'+name)
        def linear(v):
            a = v/255
            return a/12.92 if a < .04045 else ((a+.055)/1.055)**2.4
        m.diffuse_color = tuple(map(linear, rgb))+(1,)
        colors[name] = m
    return colors[name]


def chunks(seq, size):
    assert len(seq) % size == 0
    return [seq[i:i+size] for i in range(0, len(seq), size)]


templates = {}
for block in data['meshes']:
    name, points, indices = block['name'], block['points'], block['indices']
    is_part = block['instanced']
    for j, raw in enumerate(block['transforms']):
        key = (name, tuple(block['colors'][j]) if is_part else None)
        if key not in templates:
            geo = bpy.data.meshes.new(name)
            geo.from_pydata(chunks(points, 3), [], chunks(indices, 3))
            assert not geo.validate(verbose=False)
            if is_part:
                geo.materials.append(material(key[1]))
            else:
                assert len(block['colors']) == len(geo.polygons)
                slots = {}
                for poly, rgb in zip(geo.polygons, block['colors']):
                    m = material(rgb)
                    if m.name not in slots:
                        slots[m.name] = len(slots)
                        geo.materials.append(m)
                    poly.material_index = slots[m.name]
            geo.update()
            templates[key] = geo
        obj = bpy.data.objects.new(f"{name}-{j:04d}", templates[key])
        group.objects.link(obj)
        obj.matrix_world = Matrix(chunks(raw, 4))
        assert obj.matrix_world.to_3x3().determinant()>0
bpy.context.view_layer.update()


def inspect(objects):
    lower = [float('inf')]*3
    upper = [-float('inf')]*3
    triangles = 0
    for obj in objects:
        if obj.type != 'MESH':
            continue
        geo = obj.data
        assert len(geo.materials)
        triangles += len(geo.loop_triangles)
        assert obj.matrix_world.to_3x3().determinant()>0
        for vertex in geo.vertices:
            point = obj.matrix_world @ vertex.co
            for k, value in enumerate(point):
                lower[k] = min(lower[k], value)
                upper[k] = max(upper[k], value)
    assert triangles == data['triangles'], triangles
    assert -35.8 < lower[0] < -35 and 58 < upper[0] < 60
    assert -10 < lower[1] < -9 and 6 < upper[1] < 7
    assert -.15 < lower[2] < .01 and 10.4 < upper[2] < 10.7
    return lower+upper


before = inspect(group.objects)
bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)
bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
assert len(bpy.data.collections['051'].objects) == data['solids']+1
assert max(abs(a-b) for a, b in zip(before, inspect(bpy.context.scene.objects))) < 1e-4
print('REOPEN 051 DETAIL', data['solids'], data['triangles'], before)
bpy.ops.export_scene.gltf(filepath=str(asset), export_format='GLB', export_yup=True,
                          export_apply=True, export_cameras=False, export_lights=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(asset))
after = inspect(bpy.context.scene.objects)
difference = max(abs(a-b) for a, b in zip(before, after))
assert difference < .001
print('REIMPORT 051', difference, hashlib.sha256(asset.read_bytes()).hexdigest())
