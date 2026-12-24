"""Rebuild only the 013 entrance study, using the same local metres as the game.

Run with Blender --background --factory-startup --disable-autoexec --python-exit-code 1
--python source-code/development-automation/modeling/concert.py -- /new/output/folder
"""
import json
import math
from pathlib import Path
import sys

import bpy

root = Path(__file__).resolve().parents[3]
plan = json.loads((root / "source-code/frontend-web-ux/src/concert-plan.json").read_text())
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
path = out / "013-white.blend"
if path.exists():
    raise FileExistsError(path)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
group = bpy.data.collections.new("013")
scene.collection.children.link(group)
group["source"] = "VT175 and campus map 384825. Depth and heights approximate (D)."
group["local"] = "X right, -Y outward, Z up. Origin on threshold. Game local u=X, v=-Y."
group["campus"] = "concert pose, local (-20.4,-1), yaw -90 degrees. Local ground 0."
def link(obj, name):
    obj.name = name
    for bag in list(obj.users_collection):
        bag.objects.unlink(obj)
    group.objects.link(obj)
    return obj

def block(name, x, h, v, w, height, d, yaw=0, round_pier=False):
    loc = (x, -v, h)
    if round_pier:
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=w / 2, depth=height, location=loc)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = link(bpy.context.object, name)
    if not round_pier:
        obj.scale = (w, d, height)
    obj.rotation_euler.z = yaw
    return obj

# The bay between the entrance glass and the column line remains open.
# This collection stops at the first glass screen, not the arena interior.
w, d, h, head = (plan[k] for k in ("width","depth","roof","soffit"))
block("厅体占位", 0, h/2, -d/2, w, h, d)
for sign in (-1, 1):
    block("深窗", sign*7.75,head/2,.12,8.69,head,.23)
    block("侧廊净高示意", sign*(w/2+1.25),7.88,-d/2,3.12,.48,d+.32)
    for i in range(16):
        block("旧廊柱位",sign*(w/2+2.22),3.75,-(i*2.72),.56,7.5,.48)
    for pier in plan["piers"]:
        x = sign*pier["x"]
        radius = plan["radius"]
        yaw = math.asin(x/radius)
        v = plan["pierLine"]+math.sqrt(radius**2-x*x)-radius
        block("圆柱" if pier["round"] else "方柱",x,head/2,v,pier["width"],head,pier["depth"],yaw,pier["round"])
block("玻璃门",0,plan["transom"]/2,.17,6.81,plan["transom"],.23)
block("竖向题名底板",0,(plan["transom"]+head)/2,.16,6.82,head-plan["transom"],.27)
for i in range(24):
    x=(i-11.5)*1.066
    radius=plan["radius"]
    v=plan["entablature"]+math.sqrt(radius**2-x*x)-radius
    block("连续弧形檐",x,(h+head)/2,v/2-.1,1.08,h-head,v+.2)
    block("檐端",x,h,v+.03,1.13,.22,.49,math.asin(x/radius))
assert plan["piers"][0]["x"]*2 - plan["piers"][0]["width"] > 2.5
count = len(group.objects)
bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
assert len(bpy.data.collections["013"].objects)==count
print("013 whitebox",count,"meshes, clear span",plan["piers"][0]["x"]*2-plan["piers"][0]["width"])
