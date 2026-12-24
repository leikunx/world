"""Probe a short animated perspective-camera pass for intersections before rendering.

Samples the camera, four near-plane corners and their connecting segments.
This is a risk screen in the evaluated view layer, not continuous collision proof.
"""

import argparse
import json
import math
import sys
from pathlib import Path

import bpy


def pose(scene):
    deps = bpy.context.evaluated_depsgraph_get()
    cam = scene.camera.evaluated_get(deps)
    if cam.data.type != "PERSP":
        raise ValueError("Use a perspective flight camera")
    world = cam.matrix_world.normalized()
    corners = [
        world @ (v * (-cam.data.clip_start / v.z))
        for v in cam.data.view_frame(scene=scene)
    ]
    return cam.name, world.to_quaternion(), [world.translation, *corners], deps


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--range", nargs=2, type=int, required=True, metavar=("FIRST", "LAST")
    )
    p.add_argument("--steps", type=int, default=2, help="Temporal samples per frame")
    p.add_argument(
        "--cuts",
        type=int,
        nargs="*",
        default=[],
        help="Additional hard-cut start frames",
    )
    p.add_argument("--out", type=Path, required=True)
    args = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    first, last = args.range
    s = bpy.context.scene
    if not bpy.app.background or not s.camera or args.out.exists() or args.steps < 1:
        p.error(
            "Use background mode, an active camera, a fresh output and positive steps"
        )
    if not s.frame_start <= first <= last <= s.frame_end:
        p.error("Outside the scene range")
    cuts = {m.frame for m in s.timeline_markers if m.camera} | set(args.cuts)
    peak_speed = peak_turn = 0
    fps = s.render.fps / s.render.fps_base
    scale = s.unit_settings.scale_length
    rows = []
    hits = []
    checks = 0
    previous = None
    # Skip subframes across cuts, including the interval before a bound marker.
    for frame in range(first, last + 1):
        steps = 1 if frame == last or frame + 1 in cuts else args.steps
        for step in range(steps):
            sub = step / args.steps
            s.frame_set(frame, subframe=sub)
            name, rotation, points, deps = pose(s)
            speed = turn = 0
            segments = [(points[0], v) for v in points[1:]]
            segments.extend((points[i], points[i % 4 + 1]) for i in range(1, 5))
            if previous and frame + sub not in cuts and previous[0] == name:
                _, prior_rotation, prior_points = previous
                speed = (points[0] - prior_points[0]).length * scale * fps * args.steps
                # Relative quaternion keeps a stationary orientation at zero even at high fps.
                q = prior_rotation.rotation_difference(rotation)
                radians = 2 * math.atan2(math.hypot(q.x, q.y, q.z), abs(q.w))
                turn = math.degrees(radians) * fps * args.steps
                peak_speed = max(peak_speed, speed)
                peak_turn = max(peak_turn, turn)
                segments.extend(zip(prior_points, points))
            for a, b in segments:
                d = b - a
                if d.length < 1e-7:
                    continue
                checks += 1
                hit, loc, _, _, obj, _ = s.ray_cast(
                    deps, a, d.normalized(), distance=d.length
                )
                if hit:
                    hits.append(
                        {
                            "frame": frame + sub,
                            "camera": name,
                            "object": obj.name,
                            "location": list(loc),
                        }
                    )
            rows.append(
                {
                    "frame": frame + sub,
                    "camera": name,
                    "speed_m_s": round(speed, 4),
                    "turn_deg_s": round(turn, 4),
                }
            )
            previous = (name, rotation, points)
    report = {
        "samples": rows,
        "rays": checks,
        "hits": hits,
        "max_speed_m_s": peak_speed,
        "max_turn_deg_s": peak_turn,
    }
    with args.out.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2, allow_nan=False)
    print("FLIGHT", len(rows), "samples", checks, "rays", len(hits), "hits")
    if hits:
        raise ValueError("Review intersections in the flight report")


if __name__ == "__main__":
    main()
