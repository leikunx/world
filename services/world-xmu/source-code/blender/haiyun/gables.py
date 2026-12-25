"""Relief at both ends of the tiled dormitories in photograph 044.

Each prototype is in metres, normal +X. Its datum is the end of the
sixth-floor roof slab centreline, not the centre of the whole building.
"""

from math import cos, sin, sqrt, tau

from massing import Mesh, profile
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


def panel(mesh, path, rear, front, pigment, holes=()):
    """Extrude a concave stepped outline and preserve the circular reveal."""
    loops = [path, *holes]
    contours = [[Vector((u, h, 0)) for u, h in ring] for ring in loops]
    pts = [p for ring in loops for p in ring]
    start = len(mesh.points)
    n = len(pts)
    for x in rear, front:
        mesh.points.extend((x, u, h) for u, h in pts)
        mesh.colors.extend([pigment] * n)
    for face in tessellate_polygon(contours):
        mesh.faces.append([start + i for i in face[::-1]])
        mesh.faces.append([start + n + i for i in face])
    base = start
    for loop in loops:
        for j in range(len(loop)):
            a = base + j
            b = base + (j + 1) % len(loop)
            mesh.faces.append((a, b, b + n, a + n))
        base += len(loop)
    mesh.count += 1


def firewall(depth, *, compact=False):
    mesh = Mesh()
    # Retain the projecting shoulders on the downhill and uphill sides.
    # Heights and moulding setbacks are fitted, not survey measurements.
    edge = depth * 0.5 + 0.83
    half = [
        (0, 4.68),
        (0.145, 4.68),
        (2.36, 3.75),
        (2.36, 3.29),
        (3.93, 3.29),
        (4.66, 2.54),
        (5.79, 1.92),
        (6.06, 1.93),
        (6.06, 1.48),
        (edge - 0.49, 1.48),
        (edge, 1.75),
    ]
    cap = [(-y, z) for y, z in half[:0:-1]] + half
    crest = [(-edge, 0.17), (edge, 0.17), *cap[::-1]]
    centre = 2.085

    edges = 20 if compact else 24

    def circle(r):
        return [
            (r * cos(tau * i / edges), centre + r * sin(tau * i / edges))
            for i in range(edges)
        ]

    panel(mesh, crest, -0.16, 0.291, "e5e4dc", [circle(0.995)[::-1]])
    # The piers project only on the outside. A continuous return on the
    # coping makes the stepped cap readable from an elevated camera.
    # The hand-held view shares the outline, grille, recess and pigment.
    # Collapse the two narrow coping courses into one at the same height.
    courses = (
        [(0, 0.255, -0.265, 0.435, "96958e")]
        if compact
        else [
            (0, 0.14, -0.245, 0.395, "888884"),
            (0.14, 0.115, -0.265, 0.435, "b8b7ad"),
        ]
    )
    for z, t, rear, front, paint in courses:
        # Miter the two vertical steps to keep both edges from doubling back.
        rings = []
        for k, (y, h) in enumerate(cap):
            oy = 0
            if 0 < k < len(cap) - 1 and (y == cap[k - 1][0] or y == cap[k + 1][0]):
                oy = 0.61 if y > 0 else -0.61
            rings.append(
                [
                    (rear, y + oy * z, h + z),
                    (front, y + oy * z, h + z),
                    (front, y + oy * (z + t), h + z + t),
                    (rear, y + oy * (z + t), h + z + t),
                ]
            )
        mesh.loft(rings, paint)
    for sign in (-1, 1):
        mesh.loft(
            profile(0.055, sign * (edge - 0.18), 1.34, 0.67, 0.41, 1.18, 0, 0, 0),
            "d4d2c9",
        )
    # A recessed dark reveal with a raised stone surround, a narrow
    # inner fillet and separate iron bars. No painted circular decal.
    panel(mesh, circle(1.22), 0.25, 0.415, "a5a39d", [circle(0.985)[::-1]])
    panel(mesh, circle(1.015), 0.12, 0.466, "777875", [circle(0.896)[::-1]])
    panel(mesh, circle(1.00), 0.007, 0.04, "1c2325")
    for i in range(-3, 4):
        y = i * 0.242
        r = sqrt(0.91**2 - y**2)
        mesh.loft(profile(0.199, y, centre + r, 0.068, 0.053, 2 * r, 0, 0, 0), "888e90")
    return mesh
