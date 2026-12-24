"""Find close approaches along a sampled route against a single evaluated mesh snapshot."""

import argparse
import json
import math
import sys
import time
from itertools import pairwise
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def sample_route(route, spacing, handle):
    """Sample the same piecewise linear path as the baked keys. Never bridge a cut."""
    points, frames, spans = [], [], []
    for take in route["shots"]:
        a, b = take["start"], take["end"]
        start = a - take["first"]
        stop = start + b - a + 1
        path = np.asarray(take["points"], dtype=float)
        if not (
            0 <= start < stop <= len(path)
            and path.ndim == 2
            and path.shape[1] >= 3
            and np.isfinite(path).all()
        ):
            raise ValueError(f"Missing or invalid positions for {take['id']}")
        part = path[start:stop, :3]
        if handle:
            if start == 0 or stop == len(path):
                raise ValueError(
                    "Missing shutter handles. Check the route or use --handle 0."
                )
            before = part[0] + handle * (path[start - 1, :3] - part[0])
            after = part[-1] + handle * (path[stop, :3] - part[-1])
            part = np.vstack([before, part, after])
        begin = len(points)
        for i, (p, q) in enumerate(pairwise(part)):
            steps = max(1, math.ceil(np.linalg.norm(q - p) / spacing))
            points.extend(p + np.arange(steps)[:, None] / steps * (q - p))
            frames.extend([max(a, a + i - int(bool(handle)))] * steps)
        points.append(part[-1])
        frames.append(b)
        spans.append((take["id"], begin, len(points)))
    if not points:
        raise ValueError("No route samples")
    return np.asarray(points), np.asarray(frames), spans


def measure(points, cap):
    index = KDTree(len(points))
    for i, point in enumerate(points):
        index.insert(point, i)
    index.balance()
    gaps = np.full(len(points), cap, dtype=float)
    nearest = [None] * len(points)
    meshes = tested = 0
    bounds = {}
    deps = bpy.context.evaluated_depsgraph_get()
    for link in deps.object_instances:
        ob = link.object
        if ob.type != "MESH" or not ob.data.polygons:
            continue
        if not link.is_instance and (
            ob.hide_render
            or (
                ob.original.users_collection
                and all(c.hide_render for c in ob.original.users_collection)
            )
        ):
            continue
        meshes += 1
        mesh = ob.data
        key = mesh.as_pointer()
        if key not in bounds:
            low, high = Vector(ob.bound_box[0]), Vector(ob.bound_box[6])
            bounds[key] = ((high + low) / 2, (high - low) / 2)
        center, half = bounds[key]
        matrix = link.matrix_world
        middle = matrix @ center
        transform = np.asarray(matrix)
        extents = np.einsum("ij,j->i", np.abs(transform[:3, :3]), np.abs(half))
        radius = float(np.linalg.norm(extents)) + cap
        if index.find(middle)[2] > radius:
            continue
        ids = np.asarray(
            [row[1] for row in index.find_range(middle, radius)], dtype=int
        )
        offsets = np.maximum(0, np.abs(points[ids] - np.asarray(middle)) - extents)
        candidates = ids[(offsets * offsets).sum(axis=1) <= gaps[ids] ** 2]
        if not len(candidates):
            continue
        # Transform the actual mesh. Object-space distances fail under nonuniform scale.
        tested += 1
        verts = np.empty((len(mesh.vertices), 3), dtype=np.float32)
        mesh.vertices.foreach_get("co", verts.ravel())
        xyz = np.einsum("ij,kj->ik", verts, transform[:3, :3]) + transform[:3, 3]
        faces = np.empty((len(mesh.loop_triangles), 3), dtype=np.int32)
        mesh.loop_triangles.foreach_get("vertices", faces.ravel())
        if not np.isfinite(xyz).all() or not len(faces):
            raise ValueError(f"Invalid mesh geometry on {ob.name}")
        bvh = BVHTree.FromPolygons(xyz.tolist(), faces.tolist(), all_triangles=True)
        for i in candidates:
            dist = bvh.find_nearest(points[i], gaps[i])[3]
            if dist is not None and dist < gaps[i]:
                gaps[i], nearest[i] = dist, ob.name
    if not meshes:
        raise ValueError("No mesh geometry to test")
    return gaps, nearest, meshes, tested


def main():
    tic = time.monotonic()
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("route", type=Path)
    p.add_argument("--out", required=True, type=Path)
    p.add_argument(
        "--margin",
        type=float,
        required=True,
        help="Required distance to a surface in metres",
    )
    p.add_argument(
        "--spacing", type=float, default=0.125, help="Maximum metres between samples"
    )
    p.add_argument(
        "--handle",
        type=float,
        default=0.25,
        help="Fraction of frame on either side of a cut",
    )
    args = p.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    s = bpy.context.scene
    if (
        not bpy.app.background
        or not bpy.data.filepath
        or args.out.exists()
        or s.unit_settings.scale_length != 1
    ):
        p.error(
            "Use a saved metre-scale project in background mode and a new report path"
        )
    if (
        not all(0 < x < math.inf for x in (args.margin, args.spacing))
        or not 0 <= args.handle <= 1
    ):
        p.error("Use positive margin and spacing, and a handle from zero to one")
    plan = json.loads(args.route.read_text(encoding="utf-8-sig"))
    pts, frames, spans = sample_route(plan, args.spacing, args.handle)
    # A point between samples may be half the spacing closer to a surface.
    review = args.margin + args.spacing / 2
    cap = max(3.25, review + args.spacing)
    gaps, nearest, count, tested = measure(pts, cap)
    results = []
    for name, start, end in spans:
        idx = start + int(gaps[start:end].argmin())
        close = frames[start:end][gaps[start:end] <= review]
        results.append(
            {
                "id": name,
                "closest_sample_m": round(float(gaps[idx]), 5)
                if nearest[idx]
                else None,
                "frame": int(frames[idx]) if nearest[idx] else None,
                "object": nearest[idx],
                "review_frames": np.unique(close).tolist(),
            }
        )
    report = {
        "snapshot_frame": s.frame_current,
        "evaluated_meshes": count,
        "detailed_tests": tested,
        "samples": len(pts),
        "spacing_m": args.spacing,
        "handle_frames": args.handle,
        "margin_m": args.margin,
        "review_m": review,
        "search_cap_m": cap,
        "shots": results,
    }
    with args.out.open("x", encoding="utf-8") as out:
        json.dump(report, out, indent=2, ensure_ascii=False, allow_nan=False)
    print(
        "SNAPSHOT",
        len(pts),
        "samples",
        count,
        "meshes",
        tested,
        "detailed tests",
        round(time.monotonic() - tic, 2),
        "seconds",
    )
    if any(t["review_frames"] for t in results):
        raise ValueError("Inspect near-surface intervals in the report")


if __name__ == "__main__":
    main()
