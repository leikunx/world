"""Add a camera cut and a moving test block to a temporary whitebox."""

import sys
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(sys.argv[-1])
if (
    not bpy.app.background
    or out.exists()
    or out.name not in {"test-scene.blend", "blocked.blend"}
):
    raise ValueError("Use a fresh test-scene.blend in background mode")
s = bpy.context.scene
s.name = "Test"
s.render.engine = "CYCLES"
s.render.fps = 24
s.render.resolution_x, s.render.resolution_y = 192, 108
s.render.resolution_percentage = 100
s.cycles.samples = 1
s.cycles.use_denoising = False
s.frame_start, s.frame_end = 11, 18
s.world = bpy.data.worlds.new("Sky")
s.world.color = (0.3, 0.4, 0.65)
bpy.ops.object.light_add(type="SUN", rotation=(0.45, -0.5, 0.1))
bpy.context.object.data.energy = 2
bpy.ops.mesh.primitive_cube_add(size=1, location=(-3, -7, 0.5))
car = bpy.context.object
car.name = "Car"
for n, x in ((11, -3), (18, 3)):
    car.location.x = x
    car.keyframe_insert("location", frame=n)
for n, x in ((11, 9), (15, -8)):
    bpy.ops.object.camera_add(location=(x, -25, 16))
    cam = bpy.context.object
    cam.rotation_euler = (
        (Vector((0, 0, 2)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    s.timeline_markers.new(cam.name, frame=n).camera = cam
    if n == 11:
        s.camera = cam
s.frame_set(11)
if out.name == "blocked.blend":
    cam = s.camera
    center = cam.matrix_world @ Vector((0, 0, -cam.data.clip_start / 2))
    bpy.ops.mesh.primitive_cube_add(size=cam.data.clip_start / 2, location=center)
    bpy.context.object.name = "Obstruction"
    editor = s.sequence_editor_create()
    strips = editor.strips if hasattr(editor, "strips") else editor.sequences
    strips.new_effect(
        name="Existing edit", type="COLOR", channel=1, frame_start=11, frame_end=19
    )
    s.render.use_sequencer = True
bpy.ops.wm.save_as_mainfile(filepath=str(out.resolve()), check_existing=True)
