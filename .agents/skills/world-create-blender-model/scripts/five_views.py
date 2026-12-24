"""Render a static Blender collection from five orthographic directions, without saving the blend."""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector


# Position of the observer in building-local space. The camera looks along its -Z.
VIEWS = {
    "front": (0, -1, 0),
    "back": (0, 1, 0),
    "left": (-1, 0, 0),
    "right": (1, 0, 0),
    "top": (0, 0, 1),
}


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--collection", required=True)
    parser.add_argument("--out", type=Path, required=True, help="New directory for five PNGs and views.json")
    parser.add_argument("--size", type=int, help="Square image width in pixels (default 1200)")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--yaw", type=float, help="Degrees around +Z from a front facing -Y")
    source.add_argument("--frame", type=Path, help="Reuse the framing in an earlier views.json")
    return parser.parse_args(sys.argv[sys.argv.index("--") + 1:])


def isolate(name):
    collection = bpy.data.collections.get(name)
    if collection is None:
        raise ValueError(f"Unknown collection: {name}")
    if collection.hide_render:
        raise ValueError(f"Collection is hidden for rendering: {name}")
    original = bpy.context.scene
    scene = bpy.data.scenes.new("Five orthographic views")
    scene.collection.children.link(collection)
    scene.unit_settings.scale_length = original.unit_settings.scale_length
    scene.frame_set(original.frame_current)
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    return scene


def bounds(scene, world_to_local):
    corners = []
    graph = bpy.context.evaluated_depsgraph_get()
    for obj in scene.objects:
        if obj.hide_render or obj.type in {"CAMERA", "LIGHT"}:
            continue
        if obj.is_instancer or obj.type not in {"MESH", "EMPTY"}:
            raise ValueError(f"Realize instances and convert geometry to mesh in a copy: {obj.name}")
        if obj.type == "EMPTY":
            continue
        mesh = obj.evaluated_get(graph)
        if mesh.data.polygons:
            corners.extend(world_to_local @ (mesh.matrix_world @ Vector(v)) for v in mesh.bound_box)
    if not corners:
        raise ValueError("No renderable mesh in collection")
    low = Vector(map(min, zip(*corners)))
    high = Vector(map(max, zip(*corners)))
    return low, high


def check_image(path, size):
    """Transparent margins distinguish a clean silhouette from an empty or clipped export."""
    image = bpy.data.images.load(path, check_existing=False)
    try:
        if tuple(image.size) != (size, size) or image.channels != 4:
            raise ValueError(f"Unexpected dimensions or missing alpha: {path}")
        pixels = np.empty(size * size * 4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        alpha = pixels.reshape(size, size, 4)[:, :, 3]
        if not alpha.any():
            raise ValueError(f"Empty projection: {path}")
        if alpha[[0, -1], :].any() or alpha[:, [0, -1]].any():
            raise ValueError(f"Projection reaches the edge: {path}")
    finally:
        bpy.data.images.remove(image)


def main():
    if not bpy.app.background or not bpy.data.filepath:
        raise RuntimeError("Open a saved .blend with Blender --background")
    args = arguments()
    previous = json.loads(args.frame.read_text(encoding="utf-8")) if args.frame else None
    yaw = previous["yaw"] if previous else args.yaw
    size = previous["size"] if previous else (args.size if args.size is not None else 1200)
    if not math.isfinite(yaw) or not 64 <= size <= 8192 or args.size not in (None, size):
        raise ValueError("Use a finite yaw and a matching image size between 64 and 8192")
    scene = isolate(args.collection)
    unit = scene.unit_settings.scale_length
    rotation = Matrix.Rotation(math.radians(yaw), 3, "Z")
    low, high = bounds(scene, rotation.transposed())
    if previous:
        if not math.isclose(previous["metres_per_unit"], unit):
            raise ValueError("Source and target scenes have different unit scales")
        center = Vector(previous["center"])
        span = previous["ortho_scale"]
        local = rotation.transposed() @ center
        if max(max(high - local), max(local - low)) >= span / 2:
            raise ValueError("Collection exceeds the reference frame. Choose a larger framing.")
    else:
        center = rotation @ ((low + high) / 2)
        span = max(high - low) * 1.15
    if not math.isfinite(span) or span <= 0 or not all(map(math.isfinite, center)):
        raise ValueError("Invalid bounds")

    args.out.mkdir(parents=True, exist_ok=False)
    render = scene.render
    render.engine = "BLENDER_WORKBENCH"
    render.resolution_x = render.resolution_y = size
    render.resolution_percentage = 100
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA"
    render.film_transparent = True
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_specular_highlight = False
    scene.view_settings.view_transform = "Standard"
    camera = bpy.data.cameras.new("Orthographic")
    camera.type = "ORTHO"
    camera.ortho_scale = span
    camera.clip_start = span * 0.01
    camera.clip_end = span * 4
    rig = bpy.data.objects.new(camera.name, camera)
    scene.collection.objects.link(rig)
    scene.camera = rig

    report = dict(source=Path(bpy.data.filepath).name, collection=args.collection,
                  frame=scene.frame_current, yaw=yaw, center=list(center), size=size,
                  ortho_scale=span, metres_per_unit=unit, views={})
    for name, offset in VIEWS.items():
        outward = rotation @ Vector(offset)
        up = rotation @ Vector((0, 1, 0) if name == "top" else (0, 0, 1))
        axes = Matrix((up.cross(outward), up, outward)).transposed()
        rig.matrix_world = Matrix.Translation(center + outward * (2 * span)) @ axes.to_4x4()
        render.filepath = str((args.out / (name + ".png")).resolve())
        if "FINISHED" not in bpy.ops.render.render(write_still=True, scene=scene.name):
            raise RuntimeError(f"Failed to render {name}")
        check_image(render.filepath, size)
        report["views"][name] = dict(position=list(rig.location), up=list(up))
    (args.out / "views.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
