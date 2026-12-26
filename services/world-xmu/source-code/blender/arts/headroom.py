"""Walk the measured player trace against the actual Blender triangles.

blender -b arts-white.blend -P headroom.py -- trace.json headroom.json
trace = [[east, south, footY], ...] in SIM-1 metres. Report any intrusions
into the walking envelope as well as missing floors on raised levels.
"""

from collections import Counter
import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def check(rows):
    scene = bpy.context.scene
    ox, oz, _, base = scene["frameSIM1"]
    points, faces, labels = [], [], []
    for ob in scene.objects:
        if ob.type != "MESH" or ob.hide_render:
            continue
        start = len(points)
        points.extend(ob.matrix_world @ v.co for v in ob.data.vertices)
        faces.extend([start + i for i in p.vertices] for p in ob.data.polygons)
        labels.extend([ob.name] * len(ob.data.polygons))
    tree = BVHTree.FromPolygons(points, faces)
    issues = {}
    hits = Counter()
    up = Vector((0, 0, 1))
    if not rows:
        raise ValueError("Empty trace")
    for x, z, y in rows:
        foot = Vector((x - ox, oz - z, y - base))
        for dx, dz in [(0, 0), (.21, 0), (0, .21), (-.21, 0), (0, -.21)]:
            origin = foot + Vector((dx, dz, .26))
            hit, normal, k, gap = tree.ray_cast(origin, up, 1.55)
            if hit is not None:
                name = labels[k]
                hits[name] += 1
                issues.setdefault(name, [x, z, y, dx, dz, gap + .26])
        if y > base + .2 and not tree.ray_cast(foot + up * .09, -up, .337)[0]:
            hits["missing floor"] += 1
            issues.setdefault("missing floor", [x, z, y])
    return dict(positions=len(rows), heights=[.26, 1.81], samplesPerPosition=5,
                intrusions=hits, examples=issues)


if __name__ == "__main__":
    src, out = map(Path, sys.argv[-2:])
    report = check(json.loads(src.read_bytes()))
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print("Arts check", report["positions"], report["intrusions"])
    if report["intrusions"]:
        raise ValueError("Recheck intersections before accepting the trace")
