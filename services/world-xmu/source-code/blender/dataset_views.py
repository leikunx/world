"""Render offline, model-only orthographic references from the sandbox in memory.

Run Blender with --factory-startup --disable-autoexec and xmu-sandbox.blend.
Pass the list of views and a fresh output directory after --. Each requested
axis points from the target towards the camera, in Blender east/north/up.
No scene file is saved. The test set must keep these views at level C.
"""

import hashlib
import json
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def project(scene, camera, view, destination):
    name = view["code"]
    if not re.fullmatch(r"[0-9]{3,}-[1-9][0-9]*", name):
        raise ValueError(name)
    aim = Vector(view["target"])
    axis = Vector(view["axis"]).normalized()
    if not axis.length or view["width"] <= 0:
        raise ValueError(f"Invalid camera {name}")
    camera.location = aim + axis * 1250
    # Keep north up at the pole. Other views use the projected vertical.
    camera.rotation_euler = (
        (0, 0, 0) if axis.z == 1 else (-axis).to_track_quat("-Z", "Y").to_euler()
    )
    camera.data.ortho_scale = view["width"]
    bpy.context.view_layer.update()
    image = destination / (name + ".webp")
    scene.render.filepath = str(image)
    bpy.ops.render.render(write_still=True)
    if scene.camera != camera:
        raise RuntimeError("A scene marker replaced the survey camera")
    direction = camera.matrix_world.to_3x3()
    if ((direction @ Vector((0, 0, 1))) - axis).length > 1e-5:
        raise RuntimeError(f"Projection axis changed for {name}")
    pose = {
        "position": list(camera.location),
        "target": list(aim),
        "up": list(direction @ Vector((0, 1, 0))),
        "height": camera.data.ortho_scale
        * scene.render.resolution_y
        / scene.render.resolution_x,
        "resolution": [scene.render.resolution_x, scene.render.resolution_y],
        "clip": [camera.data.clip_start, camera.data.clip_end],
        "sha256": hashlib.sha256(image.read_bytes()).hexdigest(),
    }
    (destination / (name + ".json")).write_text(json.dumps(pose) + "\n")


def main():
    plan, output = sys.argv[sys.argv.index("--") + 1 :]
    views = json.loads(Path(plan).read_bytes())
    if not views or len({row["code"] for row in views}) != len(views):
        raise ValueError("Expected unique camera IDs")
    source = Path(bpy.data.filepath)
    if not bpy.app.background or source.name != "xmu-sandbox.blend":
        raise RuntimeError("Load the XMU sandbox in background mode")
    destination = Path(output).resolve()
    destination.mkdir(exist_ok=False)
    scene = bpy.context.scene
    scene.timeline_markers.clear()
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 85
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.use_border = False
    scene.render.use_compositing = False
    scene.render.use_sequencer = False
    scene.display.render_aa = "FXAA"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = True
    shading.cavity_type = "WORLD"
    shading.show_shadows = False
    shading.show_object_outline = False
    shading.show_specular_highlight = False
    scene.view_settings.view_transform = "Standard"
    lens = bpy.data.cameras.new("Dataset")
    lens.type = "ORTHO"
    lens.clip_start = 0.5
    lens.clip_end = 2500
    camera = bpy.data.objects.new("Dataset", lens)
    scene.collection.objects.link(camera)
    scene.camera = camera
    for row in views:
        project(scene, camera, row, destination)
    receipt = {
        "source": hashlib.sha256(source.read_bytes()).hexdigest(),
        "blender": bpy.app.version_string,
        "count": len(views),
        "frame": scene.frame_current,
        "studio": shading.studio_light,
        "hidden": [c.name for c in bpy.data.collections if c.hide_render],
    }
    (destination / "complete.json").write_text(
        json.dumps(receipt, ensure_ascii=False) + "\n"
    )


if __name__ == "__main__":
    main()
