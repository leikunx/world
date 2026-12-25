"""Editable D6 roof study. Blender -b --factory-startup --disable-autoexec
--python-exit-code 1 -P dining-roof.py -- <frames.json> <output> [<parts>].
"""
from pathlib import Path
import json
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_parts import build, measure

args = [Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:]]
frame_file, out = args[:2]
out.mkdir(exist_ok=True, parents=True)
frames = json.loads(frame_file.read_text())
assert len(frames) == 1 and frames[0]['place'] == '007'
white = out/'007-white.blend'
master = out/'007-detail.blend' if len(args) == 3 else white
if master.exists():
    raise FileExistsError(master)


def white_model():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    group = bpy.data.collections.new('007')
    group['frame'] = json.dumps(frames[0])
    group['reference'] = 'VT001, VT002, VT004 and VT162. Dimensions estimated.'
    group['axes'] = 'D6 student approach at -Y. Three local to d6 = (Y,Z,X).'
    scene.collection.children.link(group)
    bpy.ops.mesh.primitive_cube_add(size=1)
    unit = bpy.context.object.data
    bpy.data.objects.remove(bpy.context.object, do_unlink=True)

    def part(name, x, y, z, w, depth, height):
        ob = bpy.data.objects.new(name, unit)
        ob.location = x, y, z
        ob.scale = w, depth, height
        group.objects.link(ob)

    part('前盖板', 0, -2.21, 17.48, 50.94, 20.35, .53)
    part('中缝采光顶', 0, 11.84, 17.34, 8.5, 7.56, 1.73)
    for sign in [-1, 1]:
        part('后部设备间', 8.36*sign, 11.84, 18.885, 8.14, 7.66, 4.93)
        part('小屋面', 8.36*sign, 11.84, 21.42, 8.43, 7.95, .22)
        for dx in [-10.6, 6.91]:
            for i in range(5):
                part('边柱', (15.1+2.15*i)*sign, dx, 14.16, .39, .39, 6.18)


def check(objects, frame):
    result = measure(objects)
    x0, y0, z0, x1, y1, z1 = result[:6]
    assert abs(x1-x0-50.94) < .001 and .39 < y1-15 < 1.2
    assert 12.35 < -y0 < 12.7 and abs(z0-11.07) < .001
    assert 21.5 < z1 < 22 and frame['place'] == '007'
    return result


build(frames, white_model, check, white, master, args[2] if len(args) == 3 else None, 'roof')
