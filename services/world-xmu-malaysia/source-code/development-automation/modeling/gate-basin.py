"""Blender study for 031. The JSON is also used in the campus and by collision tests."""
import json
import math
import sys
from pathlib import Path

import bpy

source = Path(__file__).resolve().parents[2]
p = json.loads((source / "frontend-web-ux/src/gate-basin.json").read_text())
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
target = out / "031-white.blend"
if target.exists():
    raise FileExistsError(target)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
group = bpy.data.collections.new("031")
scene.collection.children.link(group)
group["evidence"] = "VT000 and public kh2hG79GscE at 52–57.5 s. Dimensions D."
group["axes"] = "Centre of pool at grade. +X right, -Y faces street, Z up. Game (X, Z-3.15, 131.37-Y)."


def link(name):
    obj = bpy.context.object
    obj.name = name
    for collection in list(obj.users_collection):
        collection.objects.unlink(obj)
    group.objects.link(obj)
    return obj


def box(name, w, d, low, high, y):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y, (low + high) / 2))
    link(name).scale = (w, d, high - low)


def drum(name, rx, ry, low, high, x=0.0, y=0.0, n=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=1, depth=high-low, location=(x, y, (low+high)/2))
    link(name).scale = (rx, ry, 1.0)


drum("池底", p["radiusX"], p["radiusZ"], -0.02, 0.16)
drum("水位示意", p["waterX"], p["waterZ"], 0.16, p["water"])
box("校名石", p["width"], p["depth"], 0.16, p["height"], 0)
for name, width, low, high in [("英文占位", 5.17, .97, 1.20), ("中文占位", 4.24, .50, .91)]:
    box(name, width, 0.024, low, high, -p["depth"] / 2 - 0.012)

for i in range(48):
    verts = []
    for j in (i + .008, i + .992):
        angle = math.tau * j / 48
        for h in (.16, p["lip"]):
            for a, b in [("waterX", "waterZ"), ("radiusX", "radiusZ")]:
                verts.append((p[a]*math.cos(angle), p[b]*math.sin(angle), h))
    mesh = bpy.data.meshes.new("弧形压顶")
    mesh.from_pydata(verts, [], [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    mesh.update()
    assert mesh.polygons[3].normal.z > .99 and mesh.polygons[2].normal.z < -.99
    group.objects.link(bpy.data.objects.new(f"池沿-{i+1:02}", mesh))

for i in range(p["count"]):
    a = math.tau * i / p["count"]
    x, y = p["jetX"] * math.sin(a), -p["jetZ"] * math.cos(a)
    assert abs(x)>p["width"]/2+.18 or abs(y)>p["depth"]/2+.18
    drum(f"喷口-{i+1:02}", .054, .054, .16, p["water"]+.013, x, y, 12)
count = len(group.objects)
bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True)
bpy.ops.wm.open_mainfile(filepath=str(target), load_ui=False, use_scripts=False)
objects = bpy.data.collections["031"].objects
assert len(objects) == count
assert abs(objects["校名石"].dimensions.x - p["width"]) < .0001
assert abs(objects["水位示意"].dimensions.y - 2*p["waterZ"]) < .0001
print("REOPEN 031", count, "OK")
