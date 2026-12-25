"""Test literal openings on the reloaded model, without the game collider."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

scene = bpy.context.scene
site = scene["siteCode"]
graph = bpy.context.evaluated_depsgraph_get()
results = []


def ray(a, b, blocked):
    delta = Vector(b) - Vector(a)
    hit, p, _, _, obj, _ = scene.ray_cast(
        graph, Vector(a), delta.normalized(), distance=delta.length
    )
    results.append(
        {
            "from": a,
            "to": b,
            "object": obj.name if hit else None,
            "point": list(p) if hit else None,
        }
    )
    if hit != blocked:
        raise ValueError(results[-1])
    return p


if site == "portal":
    for h in (0.24, 1.72, 3.13):
        for u in (-1.94, 0, 1.94):
            ray((u, -4, h), (u, 18, h), False)
        ray((-22, 4, h), (22, 4, h), False)
        for u in (-10.7, 10.7, -3.94, 3.94):
            ray((u, -5, h), (u, 4, h), True)
    for u in (-10.7, 10.7):
        p = ray((u, -5, 11), (u, 4, 11), True)
        assert abs(p.y + 2.59) < 0.03
    ray((0, -2, 8.94), (0, -0.2, 8.94), True)
    ray((0, -2, 7.84), (0, -0.2, 7.84), False)
    for u in (-4.38, -1.46, 1.46, 4.38):
        ray((u, -2, 18.38), (u, 0, 18.38), True)
elif site.startswith("court"):
    for h in (0.56, 1.58, 2.91):
        for v in (-1.4, 0, 1.4):
            ray((-34, v, h), (34, v, h), False)
        for s in (-1, 1):
            ray((0, 0, h), (0, s * 21, h), True)
    ray((0, 0, 28), (0, 0, 0), False)
    for x in (-18.05, 17.43) if site == "court16" else (-14.3, 20.7):
        ray((x, 0, 28), (x, 0, 0), True)
else:
    assert site == "gable"
    for s in (-1, 1):
        ray((0, s * 12, 17.3), (0, s * 6, 17.3), True)
        ray((0, s * 12, 19.27), (0, s * 6, 19.27), True)
        for h in (1, 5, 9, 13, 17):
            ray((s * 33, 1.8, h), (s * 27, 1.8, h), True)
Path(sys.argv[-1]).write_text(json.dumps(results, indent=2))
print("Mesh rays", site, scene["stage"], len(results), "passed")
