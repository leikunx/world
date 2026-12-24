"""Bind metre-based camera moves to a fresh Blender copy. Never render or update the input."""

import argparse
import json
import math
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

import bpy
import numpy as np
from mathutils import Quaternion, Vector


def sample(keys, fps):
    """Natural cubic spline through time, ENU, unwrapped angles and focal length."""
    rows = np.asarray(keys, dtype=float)
    if (
        rows.ndim != 2
        or rows.shape[1] != 8
        or len(rows) < 2
        or not np.isfinite(rows).all()
    ):
        raise ValueError("Each take needs at least two finite eight-column controls")
    t, pose = rows[:, 0], rows[:, 1:]
    h = np.diff(t)
    if t[0] != 0 or min(h) <= 0:
        raise ValueError("Take times in seconds must start at zero and increase")
    count = round(t[-1] * fps)
    if count < 1 or count > 1048574 or abs(count - t[-1] * fps) > 1e-5:
        raise ValueError("End each take on an exact frame boundary")
    if np.max(np.abs(np.diff(pose[:, 3:6], axis=0))) > 180:
        raise ValueError(
            "Unwrap angles across 360 degrees or add intermediate controls"
        )

    # Solve for second derivatives, leaving both endpoints at zero curvature.
    second = np.zeros_like(pose)
    if len(h) > 1:
        diagonal = 2 * (h[:-1] + h[1:])
        upper = np.diag(h[1:-1], 1)
        slopes = np.diff(pose, axis=0) / h[:, None]
        second[1:-1] = np.linalg.solve(
            np.diag(diagonal) + upper + upper.T, 6 * np.diff(slopes, axis=0)
        )
    # Each camera owns two extra keys on each side for shutter sampling.
    clock = np.arange(-2, count + 2) / fps
    i = np.clip(np.searchsorted(t, clock) - 1, 0, len(h) - 1)
    b = ((clock - t[i]) / h[i])[:, None]
    a = 1 - b
    bend = ((a**3 - a) * second[i] + (b**3 - b) * second[i + 1]) * (h[i, None] ** 2 / 6)
    pts = a * pose[i] + b * pose[i + 1] + bend
    if (
        not np.isfinite(pts).all()
        or (np.abs(pts[:, 4]) >= 90).any()
        or (pts[:, 6] < 1).any()
    ):
        raise ValueError(
            "Inspect spline overshoot, vertical pitch or invalid focal length"
        )
    return pts.round(7).tolist()


def camera(scene, collection, index, take):
    name = f"{index:02d} · {take.get('name') or take['id']}"
    lens = bpy.data.cameras.new(name)
    lens.sensor_fit, lens.sensor_width = "HORIZONTAL", 36
    lens.clip_start, lens.clip_end = 0.062, 30000
    cam = bpy.data.objects.new(name, lens)
    collection.objects.link(cam)
    cam.rotation_mode = "QUATERNION"
    cam["take"] = take["id"]
    previous = None
    for frame, (x, y, z, yaw, pitch, roll, mm) in enumerate(
        take["points"], take["first"]
    ):
        a, b = math.radians(yaw), math.radians(pitch)
        look = Vector(
            (math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))
        )
        q = look.to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), -math.radians(roll))
        if previous is not None and previous.dot(q) < 0:
            q.negate()
        previous = q
        cam.location, cam.rotation_quaternion, lens.lens = (x, y, z), q, mm
        cam.keyframe_insert("location", frame=frame)
        cam.keyframe_insert("rotation_quaternion", frame=frame)
        lens.keyframe_insert("lens", frame=frame)
    for target in (cam, lens):
        for curve in target.animation_data.action.fcurves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"
            curve.update()
    scene.timeline_markers.new(cam.name, frame=take["start"]).camera = cam
    return cam


def omit_backdrops():
    # Retain all objects, including any empties used as parents or tracking targets.
    candidates = set()
    for data in bpy.data.cameras:
        candidates.update(bg.image for bg in data.background_images if bg.image)
        data.background_images.clear()
    for obj in bpy.data.objects:
        if (
            obj.type == "EMPTY"
            and obj.empty_display_type == "IMAGE"
            and obj.data
            and obj.users_collection
            and all(c.hide_render for c in obj.users_collection)
        ):
            candidates.add(obj.data)
            obj.data = None
    # Blender 4.5 can keep a stale users count after clearing camera backgrounds.
    if not candidates:
        return
    for image, owners in bpy.data.user_map(subset=candidates).items():
        if not owners and not image.use_fake_user and not image.packed_file:
            bpy.data.images.remove(image, do_unlink=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("controls", type=Path)
    parser.add_argument(
        "--out",
        required=True,
        type=Path,
        help="New folder for flight.blend and route.json",
    )
    parser.add_argument(
        "--size", type=int, nargs=2, required=True, metavar=("WIDTH", "HEIGHT")
    )
    parser.add_argument(
        "--shots",
        nargs="+",
        help="Optional ordered take IDs, retimed to start at frame 1",
    )
    parser.add_argument(
        "--replace-markers",
        action="store_true",
        help="Replace bound camera markers only in the copy",
    )
    parser.add_argument(
        "--omit-backdrops",
        action="store_true",
        help="Detach camera backgrounds and hidden reference-board images in the copy",
    )
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    dest = args.out.absolute()
    if (
        not bpy.app.background
        or not bpy.data.filepath
        or dest.exists()
        or dest.is_symlink()
    ):
        parser.error(
            "Open a saved project in background mode and choose a fresh output folder"
        )
    scene = bpy.context.scene
    if scene.unit_settings.scale_length != 1 or any(
        n < 4 or n > 65536 or n % 2 for n in args.size
    ):
        parser.error("Use metre coordinates and even output pixels from 4 to 65536")
    old = [m for m in scene.timeline_markers if m.camera]
    if old and not args.replace_markers:
        parser.error("Review the existing camera cuts before using --replace-markers")
    plan = json.loads(args.controls.read_text(encoding="utf-8-sig"))
    rate = Fraction(str(plan["fps"]))
    takes = {t["id"]: t for t in plan["shots"]}
    ids = args.shots or list(takes)
    if (
        not ids
        or len(takes) != len(plan["shots"])
        or len(set(ids)) != len(ids)
        or not set(ids) <= takes.keys()
    ):
        parser.error("Expected unique, known shot IDs")
    r = scene.render
    if rate <= 0:
        parser.error("Expected positive fps")
    r.fps = math.ceil(rate)
    r.fps_base = float(r.fps / rate)
    if Fraction(r.fps, 1) / Fraction(str(round(r.fps_base, 6))) != rate:
        parser.error("Use a frame rate representable in Blender, e.g. 30 or 30000/1001")
    r.resolution_x, r.resolution_y = args.size
    r.resolution_percentage = 100
    shots = []
    start = 1
    for key in ids:
        take = takes[key]
        points = sample(take["keyframes"], float(rate))
        end = start + len(points) - 5
        if end > 1048574:
            parser.error("Flight exceeds Blender's timeline")
        shots.append(
            {
                "id": key,
                "name": take.get("name", key),
                "start": start,
                "end": end,
                "first": start - 2,
                "keyframes": take["keyframes"],
                "points": points,
            }
        )
        start = end + 1
    for marker in old:
        scene.timeline_markers.remove(marker)
    if args.omit_backdrops:
        omit_backdrops()
    group = bpy.data.collections.new("FPV")
    scene.collection.children.link(group)
    cameras = [camera(scene, group, n, take) for n, take in enumerate(shots, 1)]
    scene.frame_start, scene.frame_end, scene.frame_step = 1, start - 1, 1
    scene.camera = cameras[0]
    scene.frame_set(1)
    # A sibling staging folder keeps relative references valid after the rename.
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent, prefix=".flight-") as tmp:
        folder = Path(tmp)
        (folder / "route.json").write_text(
            json.dumps(
                {"fps": plan["fps"], "shots": shots},
                ensure_ascii=False,
                allow_nan=False,
            ),
            encoding="utf-8",
        )
        result = bpy.ops.wm.save_as_mainfile(
            filepath=str(folder / "flight.blend"),
            copy=True,
            relative_remap=True,
            compress=True,
        )
        if "FINISHED" not in result or dest.exists() or dest.is_symlink():
            raise ValueError("Could not publish a fresh flight project")
        folder.rename(dest)
    print("FLIGHT_CREATED", dest, len(shots), "shots", start - 1, "frames", rate, "fps")


if __name__ == "__main__":
    main()
