"""Probe the actual reopened span in Blender, independent of game navigation."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
site = scene["siteCode"]
stage = scene["stage"]
# Nominal cross-sections, in Blender metres. X along the public corridor.
span, width, surface, spacing, railing = {
    "strand": (23.2, 4.44, 6.74, 11.6, 1.09),
    "yanwu": (47, 10, 14.88, 35, 1.06),
    "lookout": (32, 2.4, 4.48, 21, 1.035),
}[site]
probes = []


def ray(a, b, expected):
    delta = Vector(b) - Vector(a)
    hit, point, _, _, obj, _ = scene.ray_cast(
        graph, Vector(a), delta.normalized(), distance=delta.length
    )
    group = obj.name.split(" · ")[0] if hit else None
    probes.append([a, b, group, list(point) if hit else None])
    if group not in expected:
        raise ValueError((expected, probes[-1]))
    return point


# Include the end planes in every horizontal run. An accidental end
# balustrade would not be found by casting down at the midpoint.
for side in [-1, 1]:
    for lane in [0, 0.32, 0.67]:
        y = width * 0.5 * lane
        for height in [0.24, 0.55, 1.0, 1.7, 2.02]:
            x = (span / 2 + 1) * side
            ray((-x, y * side, surface + height), (x, y * side, surface + height), [None])
        for station in [0, 0.4, 0.77, 0.997]:
            x = station * side * span / 2
            p = ray(
                (x, y * side, surface + 1),
                (x, y * side, surface - 0.5),
                ["Paving", "Deck"],
            )
            assert abs(p.z - surface) < 0.005
    for station in [-0.493, -0.22, 0.05, 0.27, 0.48]:
        z = surface + railing - 0.05
        x = station * span
        p = ray((x, 0, z), (x, side * width, z), ["Parapet"])
        assert width / 2 - 0.2 < side * p.y < width / 2
    x = spacing / 2 * side
    ray((x, -width, 1.6), (x, width, 1.6), ["Pier"])
    ray((0, side * width, 1.6), (0, 0, 1.6), [None])
    if site == "yanwu":
        # Flared head above the cylindrical stem.
        ray((x + 1.74, -width, 13.4), (x + 1.74, width, 13.4), ["Pier"])
        ray((x + 1.74, -width, 8), (x + 1.74, width, 8), [None])

result = dict(site=site, stage=stage, probes=probes)
with Path(sys.argv[-1]).open("x") as output:
    json.dump(result, output, ensure_ascii=False)
print("Open cross-section", site, stage, len(probes))
