"""Run with Blender -b --factory-startup --python-exit-code 1 -P this_file.py."""
import hashlib
import json
from pathlib import Path
import runpy
import sys
from tempfile import TemporaryDirectory

import bpy
import numpy as np


script = Path(__file__).resolve().parents[1] / "scripts/five_views.py"


def render(target, *options):
    sys.argv = [str(script), "--", "--out", str(target), "--collection", "Building", *options]
    runpy.run_path(str(script), run_name="__main__")
    return json.loads((target / "views.json").read_text())


def mask(path):
    image = bpy.data.images.load(str(path), check_existing=False)
    pixels = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    # Blender stores the bottom row first.
    return pixels.reshape(256, 256, 4)[:, :, 3] > 0.5


def expect_failure(folder, expected, *options):
    try:
        render(folder, *options)
    except ValueError as exc:
        assert expected in str(exc), exc
    else:
        raise AssertionError(f"Expected rejection: {expected}")
    assert not (folder / "views.json").exists()


def check(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    building = bpy.data.collections.new("Building")
    bpy.context.scene.collection.children.link(building)
    # Front faces +X. A small detached marker is above the front left corner.
    for point, size in [((7, 11, 1), 2), ((10, 9, 3.5), 0.5)]:
        bpy.ops.mesh.primitive_cube_add(size=size, location=point)
        building.objects.link(bpy.context.object)
    bpy.ops.mesh.primitive_cube_add(size=20, location=(50, 50, 50))  # unrelated geometry
    source = folder / "fixture.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(source))
    original = hashlib.sha256(source.read_bytes()).digest()

    frame = render(folder / "a", "--yaw", "90", "--size", "256")
    assert set(frame["views"]) == {"front", "back", "left", "right", "top"}
    assert abs(frame["ortho_scale"] - 4.25 * 1.15) < 1e-4
    for face, on_left in [("front", True), ("back", False), ("left", False), ("right", True)]:
        marker = mask(folder / "a" / (face + ".png"))[-65:]
        assert marker.any() and (np.where(marker)[1].mean() < 128) == on_left, face
    top = mask(folder / "a/top.png")
    assert top[:65, :96].any() and not top[:65, 128:].any()

    # Check the pixels, too. A label in JSON or a filename alone is not a caption.
    page = (folder / "a/views.html").read_text(encoding="utf-8")
    expected = dict(front="正面图", back="背面图", left="左侧图", right="右侧图", top="俯视图")
    bands = set()
    for name, label in expected.items():
        record = frame["views"][name]
        assert record["label"] == label and record["labelled"] == f"labelled/{name}.png"
        assert f'<a href="labelled/{name}.png"><img src="{name}.png" alt="{label}"></a><figcaption>{label}</figcaption>' in page
        fh = record["caption_height"]
        png = bpy.data.images.load(str(folder / "a" / record["labelled"]), check_existing=False)
        try:
            assert tuple(png.size) == (256, 256 + fh)
            rgba = np.empty(256 * (256 + fh) * 4, dtype=np.float32)
            png.pixels.foreach_get(rgba)
            ink = rgba.reshape(-1, 256, 4)[:fh, :, :3].mean(axis=2) < .6
            y, x = np.where(ink)
            assert len(x) > 24 and min(y) > 0 and max(y) < fh - 1
            assert abs((int(x.min()) + int(x.max())) / 2 - 128) < 4
            bands.add(ink.tobytes())
        finally:
            bpy.data.images.remove(png)
    assert len(bands) == 5, "Missing glyphs or repeated label"

    other = render(folder / "b", "--frame", str(folder / "a/views.json"))
    assert other == frame
    frame["ortho_scale"] /= 2
    narrow = folder / "narrow.json"
    narrow.write_text(json.dumps(frame))
    expect_failure(folder / "clipped", "exceeds", "--frame", str(narrow))

    building.hide_render = True
    expect_failure(folder / "hidden", "hidden", "--yaw", "90")
    building.hide_render = False
    hidden = bpy.data.collections.new("Hidden contents")
    building.children.link(hidden)
    for obj in list(building.objects):
        hidden.objects.link(obj)
        building.objects.unlink(obj)
    hidden.hide_render = True
    expect_failure(folder / "blank", "Empty projection", "--yaw", "90", "--size", "256")
    assert hashlib.sha256(source.read_bytes()).digest() == original


with TemporaryDirectory() as directory:
    check(Path(directory))
print("Five views verified")
