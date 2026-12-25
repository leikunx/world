"""Build and reopen the 051 terrace study in metres. Never overwrite a master."""
from pathlib import Path
import json
import math
import sys

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
plan = json.loads((root / 'frontend-web-ux/src/stand-plan.json').read_text())
terrace, dais, aisles, passage = (plan[k] for k in ('terrace', 'dais', 'aisles', 'passage'))
out = Path(sys.argv[sys.argv.index('--') + 1])
out.mkdir(parents=True, exist_ok=True)
target = out / '051-white.blend'
if target.exists():
    raise FileExistsError(target)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
group = bpy.data.collections.new('051')
scene.collection.children.link(group)
group['reference'] = 'VT154, VT155, VT156; XMUM bbNjMTOu2wI 46s. Dimensions D.'
group['axes'] = 'X right, -Y towards field, Z up. Three local (-X, Z, Y), origin (325.72882, 0, 92.68826), yaw 74.56 deg.'
group['scope'] = 'Concrete terraces, deck, guard, columns and roof. The separate rear annexes and passage remain in the campus model.'


def box(label, x, y, z, w, h, d):
    # Component centres follow the local frame of athletics.ts
    if min(w, h, d) <= 0:
        raise ValueError(label)
    p = bpy.data.objects.new(label, unit)
    p.location = -x, z, y
    p.scale = w, d, h
    group.objects.link(p)
    return p


def beam(label, a, b, width):
    a, b = Vector(a), Vector(b)
    t = b-a
    p = box(label, *((a+b)*.5), width, t.length, width)
    p.rotation_mode = 'QUATERNION'
    p.rotation_quaternion = Vector((-t.x, t.z, t.y)).to_track_quat('Z', 'Y')


def roof(u, k):
    q = u*u
    x = 35.32*u
    return ((x, 6.52+1.38*q, -9.42+2.64*q),
            (x, 10.37+.09*q, -2.23+.81*q),
            (x, 8.12+1.49*q, 6.35-5.66*q))[k]


bpy.ops.mesh.primitive_cube_add(size=1)
unit = bpy.context.object.data
bpy.data.objects.remove(bpy.context.object, do_unlink=True)
front, step, rise, rows, half = (terrace[k] for k in ('front', 'step', 'rise', 'rows', 'half'))
width = 2*dais['half']
level = rise * rows
end = front + step*rows
box('中央台基', 0, level/2, (front+end)/2, width, level, end-front)
box('横向通道', 0, level/2, (end+1.97)/2, 2*half, level, 1.97-end)
box('挡墙顶', 0, level+dais['curb']/2, front+dais['lip']/2, width, dais['curb'], dais['lip'])
guard = level + dais['rail']
box('栏杆上沿', 0, guard, front+.11, width, .055, .055)
for j in range(-8, 9):
    box(f'护栏-{j:+d}', j*width/16, (level+guard)/2, front+.11, .045, guard-level, .045)
bounds = [-half] + [x+t*passage/2 for x in aisles for t in (-1, 1)] + [half]
for b, (x0, x1) in enumerate(zip(bounds, bounds[1:])):
    if x0 < 0 < x1:
        continue
    stride = 1 if b % 2 else 2
    for i in range(stride, rows+1, stride):
        label = '踏步' if stride == 1 else '座阶'
        box(f'{label}-{b}-{i}', (x0+x1)/2, rise*i/2, front+(i-stride/2)*step,
            x1-x0, rise*i, step*stride)
    if b % 2:
        for x in (x0, x1):
            beam('扶手', (x, .97, front+.3), (x, level+.92, end-.1), .064)
for i in range(-5, 6):
    x = 6.3*i
    u = x/35.32
    box(f'后柱-{i:+d}', x, 5.11, 2.627, 1.35, 4.91, 1.012)
    box('柱帽', x, 7.49, 2.96, 1.49, .46, 4.28)
    knee = (x, 6.277+.98*u*u, -2.56)
    for end_point in (roof(u, 0), roof(u, 1), (x, 7.48, 4.27)):
        beam('下弦', knee, end_point, .16)
    for s in (-1, 1):
        beam('斜撑', (x, 7.58, 1.5), (x+s*1.46, roof(u, 1)[1]-.17, -1.62), .127)
vertices, faces = [], []
for i in range(-42, 43):
    for k in range(3):
        x, y, z = roof(i/42, k)
        vertices.append((-x, z, y))
        if i > -42 and k > 0:
            j = len(vertices)-1
            faces.append((j-4, j-3, j, j-1))
mesh = bpy.data.meshes.new('檐线')
mesh.from_pydata(vertices, [], faces)
mesh.update()
assert min(f.normal.z for f in mesh.polygons) > .6
canopy = bpy.data.objects.new('双坡罩棚', mesh)
group.objects.link(canopy)
canopy.modifiers.new('厚度', 'SOLIDIFY').thickness = .172
box('回廊背墙', 0, level/2, 2.56, half*2, level, 1.18)
box('记录室', 0, 4.6, 3.67, 12.43, 3.82, 3.31)
count = len(group.objects)
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
bpy.ops.wm.open_mainfile(filepath=str(target), load_ui=False, use_scripts=False)
objects = bpy.data.collections['051'].objects
assert len(objects) == count
assert abs(objects['中央台基'].dimensions.x - 15.04) < .00001
assert abs(objects['中央台基'].dimensions.z - level) < .00001
assert len([p for p in objects if p.name.startswith('踏步')]) == 64
assert len([p for p in objects if p.name.startswith('后柱')]) == 11
print('REOPEN 051', count, 'OK')
