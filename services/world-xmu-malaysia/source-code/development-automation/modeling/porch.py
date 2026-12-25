"""Blender study of the lawn-facing ground-floor porticoes, in local metres.

Blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P
porch.py -- <survey frames from survey.ts> <output> [<detail mesh folder>]
"""
from pathlib import Path
import json
import sys

import bpy
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_parts import build, measure

root = Path(__file__).resolve().parents[2]
plan = json.loads((root/'frontend-web-ux/src/teaching-porch.json').read_text())
arg = [Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:]]
frames, out = arg[:2]
out.mkdir(parents=True, exist_ok=True)
detailed = len(arg) == 3
white = out/'014-017-white.blend'
master = out/'014-017-detail.blend' if detailed else white
if master.exists():
    raise FileExistsError(master)
items = json.loads(frames.read_text())
assert [f['place'] for f in items] == ['014', '015', '016', '017']


def white_model():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    bpy.ops.mesh.primitive_cube_add(size=1)
    unit = bpy.context.object.data
    bpy.data.objects.remove(bpy.context.object, do_unlink=True)
    # Neutral values let the flat beam, recess and piers read in the
    # unlit orthographic views. White geometry stays unchanged.
    panes = unit.copy()
    glass = bpy.data.materials.new('白模玻璃投影')
    glass.diffuse_color = (.31, .31, .31, 1)
    panes.materials.append(glass)
    for f in items:
        group = bpy.data.collections.new(f['place'])
        scene.collection.children.link(group)
        group['reference'] = 'VT000, VT006; XMUM 2023 Introduction 22s. Local dimensions D.'
        group['axes'] = 'Viewer right +X, front -Y, Z up. Three local=(X,Z,-Y). Rotate around Y then translate by survey frame.'
        group['frame'] = json.dumps(f)
        wall = f['width']
        j, b = plan['jamb'], plan['beam']
        pitch = (wall/2-plan['corner']-j)/plan['bays']

        def part(name, x, y, z, w, h, d):
            ob = bpy.data.objects.new(name, panes if name == '玻璃分隔' else unit)
            ob.location = x, -z, y
            ob.scale = w, d, h
            group.objects.link(ob)

        part('平直过梁', 0, (b['top']+b['bottom'])/2, (b['front']+b['back'])/2,
             wall, b['top']-b['bottom'], b['front']-b['back'])
        part('上沿', 0, 4.92, -1.08, wall+.43, .42, 2.59)
        part('门头', 0, 5.15, .67, 6.12, .71, 2.65)
        part('檐板', 0, 5.54, .7, 6.29, .13, 2.72)
        part('玻璃分隔', 0, 2.36, -1.43, wall-1.16, 4.72, .12)
        for sign in (-1, 1):
            for i in range(plan['bays']+1):
                corner = i == plan['bays']
                part('方柱', sign*(j+i*pitch), 2.36, -.58 if corner else -.54,
                     1.16 if corner else .95, 4.72, 1.16 if corner else 1.07)
            part('门廊侧柱', sign*j, 2.54, .74, .81, 5.08, 2.43)
        s = plan['sill']
        part('门槛', 0, s['top']/2, (s['back']+s['front'])/2, s['width'],
             s['top'], s['front']-s['back'])


def check(objects, f):
    result = measure(objects)
    bounds = result[:6]
    assert abs(bounds[3]-bounds[0]-f['width']-.43) < .001, bounds
    assert abs(bounds[2]) < .001 and abs(bounds[5]-5.605) < .001, bounds
    assert -2.07 < bounds[1] < -2 and 2.3 < bounds[4] < 2.4, bounds
    return result


build(items, white_model, check, white, master, arg[2] if detailed else None, 'porch')
