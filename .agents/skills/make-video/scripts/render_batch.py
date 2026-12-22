"""Render selected stills from a self-contained Cycles scene. The .blend is never saved."""

import argparse
import json
import math
import shutil
import sys
import tempfile
import time
from fractions import Fraction
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import video_batch as batch


def options():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--batch", type=Path, required=True)
    p.add_argument(
        "--range",
        type=int,
        nargs=2,
        metavar=("FIRST", "LAST"),
        help="Inclusive batch timeline, defaults to scene range",
    )
    p.add_argument(
        "--device",
        required=True,
        choices=["CPU", "METAL", "OPTIX", "CUDA", "HIP", "ONEAPI"],
    )
    p.add_argument("--samples", type=int, help="Override the saved sample ceiling")
    p.add_argument("--size", type=int, nargs=2, metavar=("WIDTH", "HEIGHT"))
    p.add_argument("--limit", type=int, help="Maximum new frames this invocation")
    p.add_argument(
        "--minutes", type=float, help="Soft stop between frames, including startup here"
    )
    action = p.add_mutually_exclusive_group(required=True)
    action.add_argument(
        "--plan", action="store_true", help="Inspect only. No output writes."
    )
    action.add_argument("--frames", help="Selected frames, e.g. 1,10-12,52")
    action.add_argument("--missing", action="store_true", help="Fill the batch's gaps")
    a = p.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    for value in (a.minutes, a.limit, a.samples):
        if value is not None and (value <= 0 or not math.isfinite(value)):
            p.error("Expected positive, finite limits")
    return a


def cycles_device(scene, backend):
    if backend == "CPU":
        scene.cycles.device = "CPU"
        return ["CPU"]
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = backend
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == backend
    names = sorted(d.name for d in prefs.devices if d.use)
    batch.require(names, f"No {backend} device found. Check hardware before switching.")
    scene.cycles.device = "GPU"
    return names


def configure(scene, args, first, last):
    require = batch.require
    r, c = scene.render, scene.cycles
    require(bpy.data.filepath and scene.camera, "Open a saved scene with a camera")
    require(r.engine == "CYCLES", "Set up Cycles in a working copy first")
    # Blender can allocate an empty sequence editor when binding markers.
    editor = scene.sequence_editor
    if r.use_sequencer and editor is not None:
        strips = getattr(editor, "strips_all", None)
        if strips is None:
            strips = editor.sequences_all
        require(len(strips) == 0, "Check the active sequencer strips in a copy")
    r.use_sequencer = False
    require(
        scene.display_settings.display_device == "sRGB",
        "Review the display transform before output to SDR",
    )
    r.image_settings.color_management = "FOLLOW_SCENE"
    require(
        not (r.use_compositing and scene.use_nodes), "Use a separate compositing pass"
    )
    require(
        not (r.use_border or r.use_multiview or r.film_transparent),
        "Use a full, single-view, opaque render",
    )
    require(r.pixel_aspect_x == r.pixel_aspect_y, "Expected square pixels")
    require(
        not bpy.data.libraries
        and not bpy.data.movieclips
        and not bpy.data.cache_files
        and not bpy.data.volumes,
        "Review linked data or caches and make a self-contained copy",
    )
    unpacked = [
        item.name
        for item in [*bpy.data.images, *bpy.data.fonts, *bpy.data.sounds]
        if (
            getattr(item, "source", "") in {"MOVIE", "SEQUENCE", "TILED"}
            or (item.filepath and item.filepath != "<builtin>" and not item.packed_file)
        )
    ]
    require(
        not unpacked,
        f"Pack still dependencies or use a project-specific renderer: {unpacked[:8]}",
    )
    devices = cycles_device(scene, args.device)
    if args.samples:
        c.samples = args.samples
        c.adaptive_min_samples = min(c.adaptive_min_samples, c.samples)
        require(c.samples == args.samples, "Requested samples out of bounds")
    if args.size:
        w, h = args.size
        require(
            w * r.resolution_y == h * r.resolution_x,
            "Reframe a copy before changing aspect ratio",
        )
        r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
        require([r.resolution_x, r.resolution_y] == args.size, "Invalid size")
    size = [
        n * r.resolution_percentage // 100 for n in (r.resolution_x, r.resolution_y)
    ]
    require(
        all(n > 0 and n % 2 == 0 for n in size), "Use positive even output dimensions"
    )
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.image_settings.color_depth = "16"
    r.image_settings.compression = 12
    r.use_file_extension = True
    r.use_persistent_data = True
    r.use_stamp = False
    r.use_overwrite = False
    r.use_placeholder = False
    cuts = sorted((m.frame, m.camera.name) for m in scene.timeline_markers if m.camera)
    require(len({f for f, _ in cuts}) == len(cuts), "Conflicting camera bindings")
    scene.frame_set(first)
    cameras = [[first, scene.camera.name]] + [
        [n, name] for n, name in cuts if first < n <= last
    ]
    return {
        "schema": 1,
        "scene": scene.name,
        "project_sha256": batch.sha(bpy.data.filepath),
        "renderer_sha256": batch.sha(__file__),
        "blender": bpy.app.version_string,
        "build": bpy.app.build_hash.decode(),
        "engine": r.engine,
        "backend": args.device,
        "devices": devices,
        "width": size[0],
        "height": size[1],
        "channels": "PNG RGB16",
        "fps": str(Fraction(r.fps, 1) / Fraction(str(round(r.fps_base, 6)))),
        "first": first,
        "last": last,
        "cameras": cameras,
        "samples": c.samples,
        "view": scene.view_settings.view_transform,
        "look": scene.view_settings.look,
        "motion_blur": r.use_motion_blur,
        "shutter": r.motion_blur_shutter,
        "denoise": c.use_denoising,
        "seed": c.seed,
        "bounces": c.max_bounces,
    }


def render_one(root, info, scene, n):
    start = time.monotonic()
    scene.frame_set(n)
    expected = batch.camera(info["settings"], n)
    batch.require(
        scene.camera and scene.camera.name == expected, f"Camera changed at {n}"
    )
    # Publish the image and its receipt together. A crash can leave only a staging folder.
    with tempfile.TemporaryDirectory(dir=root, prefix=".incoming-") as tmp:
        stage = Path(tmp) / "pair"
        stage.mkdir()
        path = stage / "frame.png"
        scene.render.filepath = str(path)
        result = bpy.ops.render.render(write_still=True, scene=scene.name)
        batch.require("FINISHED" in result and path.is_file(), f"Render failed at {n}")
        decoded = bpy.data.images.load(str(path), check_existing=False)
        try:
            width, height = decoded.size
            batch.require(
                (width, height)
                == (info["settings"]["width"], info["settings"]["height"])
                and math.isfinite(decoded.pixels[0]),
                f"Invalid image at {n}",
            )
        finally:
            bpy.data.images.remove(decoded)
        data = {
            "frame": n,
            "camera": expected,
            "version": info["version"],
            "sha256": batch.sha(path),
            "bytes": path.stat().st_size,
            "seconds": time.monotonic() - start,
        }
        batch.write_json(stage / "receipt.json", data)
        dest = batch.frame_dir(root, n)
        batch.require(
            not dest.exists() and not dest.is_symlink(), f"Frame already present {n}"
        )
        stage.rename(dest)
        print("FRAME_OK", json.dumps(data, ensure_ascii=False), flush=True)


def main():
    start = time.monotonic()
    args = options()
    scene = bpy.context.scene
    first, last = args.range or (scene.frame_start, scene.frame_end)
    batch.require(
        scene.frame_start <= first <= last <= scene.frame_end, "Outside the scene range"
    )
    selection = batch.indices(args.frames, first, last)
    settings = configure(scene, args, first, last)
    root = args.batch.resolve()
    info = {"settings": settings, "version": batch.fingerprint(settings)}
    if root.exists():
        batch.require(
            batch.job(root) == info, "Batch mismatch. Keep it and use a new directory."
        )
    valid, missing, conflicts = batch.inspect(root, info, selection)
    batch.require(not conflicts, f"Inspect first, no overwrites: {conflicts}")
    planned = missing[: args.limit]
    peak = settings["width"] * settings["height"] * 7 + 65536
    print(
        "PLAN",
        json.dumps(
            dict(
                **info,
                reused=len(valid),
                planned=batch.ranges(planned),
                png_space_bound=peak * len(planned),
            ),
            ensure_ascii=False,
        ),
        flush=True,
    )
    if args.plan or not planned:
        return
    if not root.exists():
        root.mkdir(parents=True)
        batch.write_json(root / "batch.json", info)
    (root / "frames").mkdir(exist_ok=True)
    for n in planned:
        if args.minutes and time.monotonic() - start >= 60 * args.minutes:
            print("TIME_LIMIT before frame", n)
            break
        batch.require(
            shutil.disk_usage(root).free > peak + 1024**3, "Keep at least 1 GiB free"
        )
        render_one(root, info, scene, n)


if __name__ == "__main__":
    main()
