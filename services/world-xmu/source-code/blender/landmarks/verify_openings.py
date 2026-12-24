"""Probe the re-opened architectural meshes, without reading game collision."""

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
checks = []


def cast(a, b, expect):
    vector = Vector(b) - Vector(a)
    hit, p, _, _, obj, _ = scene.ray_cast(
        graph, Vector(a), vector.normalized(), distance=vector.length
    )
    checks.append(
        {
            "from": list(a),
            "to": list(b),
            "hit": obj.name if hit else None,
            "point": list(p) if hit else None,
        }
    )
    if hit != expect:
        raise ValueError(checks[-1])


if scene["siteCode"] == "jiannan":
    for h in (0.25, 1.13, 1.85):
        for x in (-7.96, 0, 7.96):
            for offset in (-0.46, 0, 0.46):
                cast((x + offset, -0.7, h), (x + offset, 4.65, h), False)
        for x in (-4.61, 4.61):
            cast((x, -0.7, h), (x, 4.65, h), True)
        for d in (21.55, 33.25, 44.95):
            y = h - (d - 7.25) * 1.4 / 43.5
            for s in (-1, 1):
                for offset in (-0.5, 0, 0.5):
                    cast((22 * s, d + offset, y), (18.65 * s, d + offset, y), False)
                cast((22 * s, d + 2.5, y), (18.65 * s, d + 2.5, y), True)
    for x in (-6.4, -2.56, 2.56, 6.4):
        cast((x, -3, 1), (x, -0.4, 1), True)
    for x in (-0.35, 0, 0.35):
        for h in (0.35, 1.78):
            cast((x, 2.2, h), (x, 7.25, h), False)
            cast((x, 7.25, h), (x, 50.75, h - 1.4), False)
    cast((-15, 19.99, 3), (15, 19.99, 3), True)
    # Walk across the whole gallery after exiting either foyer stair.
    for y in (4.55, 5.02, 6.11):
        for d in (14.62, 15, 15.37):
            cast((-18.3, d, y), (18.3, d, y), False)
    cast((0, 15, 5.04), (0, 16.4, 5.04), True)
    cast((0, 15, 5.04), (0, 13.9, 5.04), True)
else:
    from math import sqrt

    for x in (-2.5, 0, 2.5):
        for h in (0.85, 1.7):

            def at(d, x=x, h=h):
                return (10.1 + (x - d) / sqrt(2), -7.3 + (d + x) / sqrt(2), h)

            cast(at(-5.4), at(-0.3), False)
            cast(at(-0.3), at(0.6), True)
    cast((0, -18, 1), (0, -2, 1), True)
    # Both extremities of each glyph must face the close-up lens, clear
    # of the pilaster, base and circular column. Reopen before raycasting.
    plaque = scene.objects.get("Plaza dedication")
    if plaque is not None:
        from math import atan2

        eye = (23.85, -12.13, 1.23)
        points = [v.co for v in plaque.data.vertices]
        for lo, hi in [
            (78, 136),
            (154, 187),
            (217, 277),
            (286, 330),
            (360, 406),
            (430, 471),
            (497, 544),
            (577, 618),
            (652, 686),
            (713, 764),
        ]:
            sector = [
                p
                for p in points
                if lo - 4
                < 419 + 1250 * (atan2(p.x - 15.46, -2.79 - p.y) - 0.496)
                < hi + 4
            ]
            assert len(sector) >= 20
            for point in (
                min(sector, key=lambda v: v.x),
                max(sector, key=lambda v: v.x),
            ):
                cast(eye, point + (Vector(eye) - point).normalized() * 0.06, False)

Path(sys.argv[-1]).write_text(json.dumps(checks, indent=2))
print("Mesh rays", scene["siteCode"], len(checks), "passed")
