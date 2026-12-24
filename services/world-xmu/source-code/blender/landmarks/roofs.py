"""Folded gables and ridges. Reuse the sampled eave profile in the frame."""

from math import pi

from joinery import LIP, STONE, Face

VERDIGRIS = "497868"
IRON = "384943"
RIDGE = "d0c4ae"
RIDGELINE = "86786c"


def profile(x, d, z, a, b, rise, cut):
    def along(u, v):
        y = rise * max(0, min(1 - abs(v), 3 * (1 - abs(u)))) ** 1.42
        y += 1.02 * abs(u) ** 6 * (0.23 + 0.77 * abs(v) ** 3)
        if cut and v < 0:
            v *= 1 - 0.53 * min(1, max(0, (7.4 - abs(u) * a) * 2))
        return x + a * u, d + b * v, z + y

    return along


def finish(m):
    m.section = "Glazed ridges"
    w = Face(m)
    for mode, _, *values in m.schedule:
        if mode != "hip":
            continue
        x, d, z, width, depth, rise, cut = values
        a = width / 2
        b = depth / 2

        along = profile(x, d, z, a, b, rise, cut)

        for side in [-1, 1]:
            # Hipped corners and the short, upswept ceramic finials.
            for edge in (-1, 1):
                pt = along(side, edge)
                for i in range(7):
                    t = (i + 1) / 7
                    nxt = along(side * (1 - t / 3), edge * (1 - t))
                    w.strip(pt, nxt, 0.22, IRON, 7)
                    pt = nxt
                tip = along(side, edge)
                end = (tip[0] + 0.167 * side, tip[1] + 0.113 * edge, tip[2] + 0.592)
                w.strip(tip, end, 0.109, RIDGE, 6)
                for k in range(18):
                    u = k / 18
                    if cut and edge < 0 and a * u < 7.42:
                        continue
                    w.strip(
                        along(side * u, edge),
                        along(side * (k + 1) / 18, edge),
                        0.157,
                        IRON,
                        6,
                    )
            p = (x + side * a * 0.639, d, z + rise + 0.09)
            q = (p[0] + side * 1.042, d, p[2] + 0.173)
            w.strip(p, q, 0.292, IRON, 7)
            w.strip(q, (q[0] + 0.368 * side, d, q[2] + 0.662), 0.186, RIDGE, 7)
            # Brick tympanum set into each side of the stone gatehouse.
            sideface = Face(m, side * a * 0.814, d, side * pi / 2)
            sideface.plate(
                [
                    (-b * 0.562, z + 0.362),
                    (b * 0.562, z + 0.362),
                    (0, z + rise + 0.049),
                ],
                -0.049,
                0.178,
                "a7492d",
            )
            sideface.block(0, -0.13, z + 0.375, b * 1.199, 0.278, 0.129, LIP)
            for sign in [-1, 1]:
                sideface.strip(
                    (sign * b * 0.577, -0.16, z + 0.393),
                    (0, -0.166, z + rise + 0.187),
                    0.174,
                    STONE,
                    6,
                )
            sideface.window(
                0,
                z + 1.526,
                1.056,
                1.089,
                d=-0.216,
                wood="575448",
                glass="3d4b52",
                cols=3,
                rows=4,
                trim=False,
            )
            sideface.ring(
                0, -0.353, z + 2.061, 0.529, 0.366, 0.092, 0.085, STONE, 12, end=pi
            )
        w.block(0, d, z + rise + 0.091, width * 0.652, 0.31, 0.29, IRON)
        w.block(0, d, z + rise + 0.251, width * 0.659, 0.179, 0.062, RIDGE)
        # Alternate jade and moss coloured barrel tiles along the roof slope.
        for i in range(-int(a / 0.407), int(a / 0.407) + 1):
            u = i * 0.407 / a
            for sign in (-1, 1):
                if cut and sign < 0 and abs(u) * a < 7.41:
                    continue
                for j in range(4):
                    p = along(u, sign * j / 4)
                    q = along(u, sign * (j + 1) / 4)
                    w.strip(p, q, 0.088, "4d7562" if i % 3 else "69826b", 4)
    m.section = "Terracotta ridge"
    for d in (14.39, 59.44):
        w.plate([(-21.81, 12.44), (21.81, 12.44), (0, 18.25)], d, 0.182, "cd7246")
    # The main orange roof reads as one longitudinal ridge from above,
    # independent of the three transverse green gate roofs.
    for side in [-1, 1]:
        for delta in (0, 0.22):
            w.block(
                side * (21.98 - delta),
                36.9,
                12.731 + delta * 0.17,
                0.152,
                45.33,
                0.163,
                "cd7841",
            )
        for i in range(104):
            d = 14.61 + i * 0.43
            w.strip(
                (0, d, 18.388),
                (side * 22, d, 12.681),
                0.102,
                ("d67b47", "c77340", "db8250")[i % 3],
                4,
            )
        for d in (14.28, 59.51):
            w.strip((0, d, 18.452), (side * 22, d, 12.667), 0.246, "e2a276", 6)
    w.block(0, 36.9, 18.465, 0.378, 45.45, 0.242, "d9905e")
