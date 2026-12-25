"""Render a static Blender collection from five orthographic directions, without saving the blend."""
import argparse
import html
import json
import math
from pathlib import Path
import sys

import blf
import bpy
import imbuf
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


LABELS = dict(front="正面图", back="背面图", left="左侧图", right="右侧图", top="俯视图")


def caption(path, dest, text, font):
    """Append a dedicated caption strip, keeping the alpha mask and scale of the raw PNG."""
    image = bpy.data.images.load(str(path), check_existing=False)
    width, height = image.size
    points = max(12, round(width * .028))
    footer = points * 2
    result = bpy.data.images.new("Labelled view", width, height + footer, alpha=True)
    try:
        pixels = np.ones((height + footer, width, 4), dtype=np.float32)
        image.pixels.foreach_get(pixels[footer:].ravel())
        # Composite onto white to keep the ink legible in dark-mode viewers.
        body = pixels[footer:]
        body[:, :, :3] = body[:, :, :3] * body[:, :, 3:] + (1 - body[:, :, 3:])
        body[:, :, 3] = 1
        result.pixels.foreach_set(pixels.ravel())
        result.file_format = "PNG"
        result.save(filepath=str(dest))
    finally:
        bpy.data.images.remove(result)
        bpy.data.images.remove(image)
    buffer = imbuf.load(str(dest))
    try:
        blf.size(font, points)
        w, h = blf.dimensions(font, text)
        if not 0 < w < width or not 0 < h < footer:
            raise ValueError(f"Invalid caption size for {text}")
        with blf.bind_imbuf(font, buffer):
            blf.color(font, .11, .20, .26, 1)
            blf.position(font, round((width - w) / 2), round(footer * .34), 0)
            blf.draw_buffer(font, text)
        imbuf.write(buffer, filepath=str(dest))
    finally:
        buffer.free()
    return footer


def reading_copy(out, report):
    fonts = Path(bpy.utils.system_resource("DATAFILES", path="fonts"))
    font = blf.load(str(fonts / "Noto Sans CJK Regular.woff2"))
    if font < 0:
        raise RuntimeError("Blender CJK font unavailable")
    cards = []
    try:
        for name, view in report["views"].items():
            label = LABELS[name]
            file = f"labelled/{name}.png"
            footer = caption(out / f"{name}.png", out / file, label, font)
            view.update(label=label, labelled=file, caption_height=footer)
            cards.append(f'<figure><a href="{file}"><img src="{name}.png" alt="{label}"></a>'
                         f'<figcaption>{label}</figcaption></figure>')
    finally:
        blf.unload(str(fonts / "Noto Sans CJK Regular.woff2"))
    title = html.escape(report["collection"])
    page = f"""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · 五视图</title>
<style>
body{{margin:3vw;background:#f1f5f5;color:#163339;font:16px/1.6 system-ui,sans-serif}}
h1{{font-size:1.25rem}}main{{display:grid;gap:1rem;grid-template-columns:repeat(auto-fit,minmax(min(21rem,100%),1fr))}}
figure{{margin:0;background:white;border-radius:.6rem;overflow:hidden}}
img{{display:block;width:100%}}figcaption{{padding:.6rem;text-align:center;font-size:.95rem}}
</style>
<h1>{title}</h1><p>面向正面区分左右。俯视图下方为正面。点击各图查看带方位标注的大图。</p>
<main>{''.join(cards)}</main></html>"""
    (out / "views.html").write_text(page, encoding="utf-8")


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
    (args.out / "labelled").mkdir()
    reading_copy(args.out, report)
    (args.out / "views.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
