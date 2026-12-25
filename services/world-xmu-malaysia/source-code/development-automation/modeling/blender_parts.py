"""Build Blender collections from the editable meshes in mesh-parts.ts."""
import hashlib
import json
from pathlib import Path

import bpy
from mathutils import Matrix


def chunks(seq, n):
    assert not len(seq) % n
    return [seq[i:i+n] for i in range(0, len(seq), n)]


def refine(f, folder):
    datafile = folder/(f['place']+'.json')
    data = json.loads(datafile.read_text())
    assert data['frame'] == f
    group = bpy.data.collections[f['place']]
    assert json.loads(group['frame']) == f
    group['meshDigest'] = hashlib.sha256(datafile.read_bytes()).hexdigest()
    for obj in list(group.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    templates = {}
    for row in data['meshes']:
        name = row['name']
        for i, transform in enumerate(row['transforms']):
            rgb = tuple(row['colors'][i])
            key = (name, rgb)
            if key not in templates:
                mesh = bpy.data.meshes.new(name)
                mesh.from_pydata(chunks(row['points'], 3), [], chunks(row['indices'], 3))
                assert not mesh.validate(verbose=False)
                mat_name = '材质-'+''.join(f'{c:02x}' for c in rgb)
                mat = bpy.data.materials.get(mat_name) or bpy.data.materials.new(mat_name)
                mat.diffuse_color = tuple((v/255/12.92 if v/255 < .04045 else
                                           ((v/255+.055)/1.055)**2.4) for v in rgb)+(1,)
                mesh.materials.append(mat)
                mesh.update()
                templates[key] = mesh
            part = bpy.data.objects.new(f['place']+'-'+name, templates[key])
            group.objects.link(part)
            part.matrix_world = Matrix(chunks(transform, 4))
    bpy.context.view_layer.update()
    assert len(group.objects) == data['solids']
    assert sum(len(ob.data.loop_triangles) for ob in group.objects) == data['triangles']


def measure(objects):
    points = []
    n = 0
    for ob in objects:
        if ob.type != 'MESH':
            continue
        assert ob.matrix_world.to_3x3().determinant() > 0
        points.extend(ob.matrix_world @ v.co for v in ob.data.vertices)
        n += len(ob.data.loop_triangles)
    bounds = [fn(p[k] for p in points) for fn in (min, max) for k in range(3)]
    return bounds+[n]


def reopen(file):
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False, use_scripts=False)


def build(items, white_model, check, white, master, folder, suffix):
    def inspect():
        return [check(bpy.data.collections[f['place']].objects, f) for f in items]


    if folder:
        reopen(white)
        inspect()
        for frame in items:
            refine(frame, folder)
    else:
        white_model()
    bpy.context.view_layer.update()
    original = inspect()
    bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)
    reopen(master)
    assert inspect() == original
    print('REOPEN', master.name, original)
    if folder:
        for f, previous in zip(items, original):
            asset = master.parent/(f['place']+'-'+suffix+'.glb')
            assert not asset.exists()
            bpy.ops.object.select_all(action='DESELECT')
            for obj in bpy.data.collections[f['place']].objects:
                obj.select_set(True)
            bpy.ops.export_scene.gltf(filepath=str(asset), export_format='GLB', export_yup=True,
                                      export_apply=True, use_selection=True,
                                      export_cameras=False, export_lights=False)
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.ops.import_scene.gltf(filepath=str(asset))
            new = check(bpy.context.scene.objects, f)
            error = max(abs(a-b) for a, b in zip(new, previous))
            assert error < .001
            print('REIMPORT', f['place'], error, hashlib.sha256(asset.read_bytes()).hexdigest())
            reopen(master)
