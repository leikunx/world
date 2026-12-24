"""Render a building's orthographic reference views without saving the source scene."""
import sys
from pathlib import Path

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
out = Path(args[0]).resolve()
prefix = args[1] if len(args) > 1 else ""
size = int(args[2]) if len(args) > 2 else 1280
out.mkdir(parents=True, exist_ok=False)
scene = bpy.context.scene
deps = bpy.context.evaluated_depsgraph_get()
points = []
for obj in scene.objects:
    if obj.type == "MESH" and obj.name.startswith(prefix) and not obj.hide_render:
        mesh = obj.evaluated_get(deps)
        points.extend(mesh.matrix_world @ Vector(p) for p in mesh.bound_box)
    else:
        obj.hide_render = True
if not points:
    raise ValueError("No visible mesh matching " + prefix)
lo, hi = (Vector(fn(p[i] for p in points) for i in range(3)) for fn in (min, max))
center = (lo + hi) / 2
span = max(hi - lo)
if span <= 0:
    raise ValueError("Empty bounds")
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = size
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = False
scene.render.use_compositing = False
scene.render.use_sequencer = False
scene.world = bpy.data.worlds.new("Studio")
scene.world.color = (0.18, 0.18, 0.18)
clay = bpy.data.materials.new("Clay")
clay.diffuse_color = (0.83, 0.83, 0.83, 1)
bpy.context.view_layer.material_override = clay
bpy.ops.object.light_add(type="SUN", rotation=(0.65, -0.55, -0.25))
bpy.context.object.data.energy = 2.2
bpy.context.object.data.angle = 0.2
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = "ORTHO"
camera.data.ortho_scale = span * 1.14
camera.data.clip_end = span * 10 + 100
for name, direction in (("front", (0,-1,0)), ("right", (1,0,0)), ("top", (0,0,1))):
    camera.location = center + Vector(direction) * (span * 3 + 1)
    camera.rotation_euler = (0,0,0) if name == "top" else (-Vector(direction)).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath = str(out / (name + ".png"))
    bpy.ops.render.render(write_still=True)
print("White views complete", prefix, tuple(hi-lo))
