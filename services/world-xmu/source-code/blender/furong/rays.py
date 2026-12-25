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

# Check photographs and the independently traced lot dimensions. Do not
# read the schedule or the runtime collision boxes back as expectations.
half, front, count = {
    "fr1": (58.8, 6.3, 11),
    "fr2": (63.7, 6.8, 12),
    "fr3": (50.6, 7.05, 9),
    "fr4": (50.1, 7.75, 9),
}[site]
detail = scene["stage"] == "detail"
tall = site in ("fr2", "fr3")

for sign in [-1, 1]:
    # Egress across the full length of each public arcade. Both stairs
    # land in a bay. Neither is aligned with a masonry pier.
    for z in [0.79, 1.72, 2.81]:
        for y in [0.9, 1.91]:
            ray((6 * sign, y - front, z), (sign * (half - 11.4), y - front, z), False)
    span = (half - 16.5) / count
    for j in range(count):
        u = (5.5 + (j + 0.5) * span) * sign
        ray((u, -front - 1, 1.68), (u, -front + 1.52, 1.68), False)
        # A real return inside every arch and masonry between arches.
        ray((u, -front - 1, 10.79), (u, -front + 1.45, 10.79), False)
        ray((u, -front - 1, 11.83), (u, -front + 0.75, 11.83), True)
        pier = (5.5 + (j + 1) * span) * sign
        ray((pier, -front - 1, 1.62), (pier, -front + 1.31, 1.62), True)
        p = ray((u, 1.45 - front, 1.61), (u, 1.45 - front, -0.42), True)
        assert abs(p.z - 0.515) < 0.001
    # One side gate is visible in the photograph of the second dormitory.
    # A solid wall also blocks a ray. Test the recess, not just the hit.
    # At eye level, ornate window guards project too. Probe below the sills.
    p = ray((sign * (half + 5), 0, 0.89), (sign * (half - 2), 0, 0.89), True)
    if site == "fr2" and sign < 0:
        assert abs(p.x) > half + 0.25
    else:
        assert abs(p.x) < half + 0.095
    p = ray((sign * (half - 5.5), 0, 26), (sign * (half - 5.5), 0, 0), True)
    assert (18.8 < p.z < 20.4 if tall else 13.7 < p.z < 16.7)

for height in [1.29, 2.3, 3.11]:
    p = ray((0, -front - 3, height), (0, 1 - front, height), True)
    assert -p.y > front + 0.76
windows = [-4.02, -2.01, 0, 2.01, 4.02] if site == "fr2" else [-3.35, 0, 3.35]
for z in [6.14, 10.11]:
    for u in windows:
        p = ray((u + 0.249, -front - 3, z), (u + 0.249, -front, z), True)
        assert 0.704 < -p.y - front < 0.731
if tall:
    for u in [-3.87, -1.29, 1.29, 3.87]:
        ray((u, -front - 1.8, 13.91), (u, -front + 1.66, 13.91), False)
        if detail:
            ray((u, -front - 1.8, 13.14), (u, -front + 1.66, 13.14), True)
if site == "fr4":
    for u, z in [(0, 14.38), (2.6, 12.75), (4.62, 12.32)]:
        ray((u, -front - 2, z), (u, -front + 0.4, z), True)
    ray((2.75, -front - 2, 14.26), (2.75, -front + 0.4, 14.26), False)
Path(sys.argv[-1]).write_text(json.dumps(results, indent=2))
print("Mesh rays", site, scene["stage"], len(results), "passed")
