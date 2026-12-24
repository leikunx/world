"""南门、柱廊、钟楼和侧廊。门与花窗序列见 020 / 会堂门位。"""

from math import cos, pi, sin, tau

from jiannan_hall import ARCHES, COLUMNS, DOORS, FRONT, grade
from joinery import CEDAR, IRON, LIP, SHADE, STONE, Face

PEARL = "e9dfcb"
LINTEL = "cfc4ad"
BRONZE = "594736"
BLUE = "235456"


def tracery(w, x, index):
    h = 7.01
    n = (4, 8, 32, 8, 4)[index]
    z = 0.775 if n == 8 else 0.641
    # In jn6-2/015 the outer two rondels have four straight arms.
    # The middle opening is a five-blade iris with a clear pentagon.
    w.block(x, -0.086, h, 1.19, 0.077, 1.19, STONE)
    if n == 4:
        for k in range(4):
            a = k * pi / 2

            def arm(u, v, a=a):
                return (x + u * cos(a) - v * sin(a), h + u * sin(a) + v * cos(a))

            w.plate(
                [
                    arm(u, y)
                    for u, y in [
                        (0.45, -0.52),
                        (0.91, -0.18),
                        (1.24, -0.18),
                        (1.24, 0.18),
                        (0.91, 0.18),
                        (0.45, 0.52),
                    ]
                ],
                -0.151,
                0.087,
                "776859",
            )
        n = 32
    phase = pi / 8 if n == 8 else 0
    w.disc(x, -0.229, h, 0.595, IRON, n, z - 0.042, phase)
    w.ring(x, -0.253, h, 0.643, z - 0.01, 0.165, 0.132, "7d6d5a", n, phase=phase)
    w.ring(x, -0.293, h, 0.741, z + 0.092, 0.071, 0.112, LINTEL, n, phase=phase)
    w.disc(x, -0.265, h, 0.526, "4a5559", n, z - 0.127, phase)
    w.ring(x, -0.304, h, 0.535, z - 0.115, 0.073, 0.055, "322d27", n, phase=phase)
    if index == 2:
        for k in range(5):
            a = 0.216 + tau * k / 5
            b = a + tau / 5
            # Continue only to the next side of the ring, never across
            # the empty centre as a pentagram.
            p = (x + 0.241 * cos(a), -0.327, h + 0.241 * sin(a))
            q = (x + 0.241 * cos(b), -0.327, h + 0.241 * sin(b))
            end = tuple(q[i] + 1.21 * (q[i] - p[i]) for i in range(3))
            w.strip(p, end, 0.052, "282523", 6)
    elif index in (1, 3):
        for sign in (-1, 1):
            w.block(x + sign * 0.205, -0.289, h, 0.062, 0.05, 0.998, "312e2c")
            w.block(x, -0.289, h + sign * 0.34, 0.854, 0.05, 0.051, "312e2c")
    else:
        w.ring(x, -0.317, h, 0.123, 0.123, 0.033, 0.041, "262322", 20)
        for i in range(4):
            a = tau * i / 4
            w.strip(
                (x + 0.119 * cos(a), -0.314, h + 0.119 * sin(a)),
                (
                    x + 0.119 * cos(a) + 0.474 * sin(a),
                    -0.314,
                    h + 0.119 * sin(a) - 0.474 * cos(a),
                ),
                0.048,
                "252324",
                5,
            )


def archway(w, x, width, h):
    r = width / 2
    fan = [(x + r * cos(i * pi / 24), h + r * sin(i * pi / 24)) for i in range(25)]
    w.plate(fan, -0.084, 0.097, "2b3d41")
    for radius, depth, band, color in [
        (r + 0.25, 0.081, 0.11, LINTEL),
        (r + 0.143, 0.132, 0.141, STONE),
        (r + 0.075, 0.17, 0.052, LIP),
        (r - 0.018, 0.138, 0.093, BRONZE),
    ]:
        w.ring(x, -depth, h, radius, radius, band, 0.133, color, 24, end=pi)
        for s in (-1, 1):
            w.block(x + s * radius, -depth, h * 0.5, band, 0.138, h, color)
    for i in range(1, 12):
        a = pi * i / 12
        w.strip(
            (x, -0.133, h), (x + r * cos(a), -0.133, h + r * sin(a)), 0.037, "ad9075", 4
        )
        w.strip(
            (x + (r + 0.066) * cos(a), -0.211, h + (r + 0.066) * sin(a)),
            (x + (r + 0.295) * cos(a), -0.211, h + (r + 0.295) * sin(a)),
            0.017,
            SHADE,
            4,
        )
    w.ring(x, -0.169, h, 0.335, 0.335, 0.057, 0.044, LINTEL, 15, end=pi)
    w.block(x, -0.135, h + 0.036, width, 0.237, 0.112, BRONZE)
    w.plate(
        [
            (x - 0.119, h + r + 0.135),
            (x + 0.119, h + r + 0.135),
            (x + 0.194, h + r + 0.46),
            (x - 0.194, h + r + 0.46),
        ],
        -0.212,
        0.28,
        LIP,
    )
    for s in (-1, 1):
        w.block(x + s * (r + 0.163), -0.14, h, 0.455, 0.24, 0.103, LIP)
    w.open_pair(x, 0, width, h)


def portico(m):
    m.section = "Carved lanterns"
    w = Face(m, 0, FRONT - 0.25)
    for i, x in enumerate((-7.96, -4.61, 0, 4.61, 7.96)):
        tracery(w, x, i)
    for x in (-4.61, 4.61):
        w.window(
            x, 2.79, 1.65, 2.54, d=-0.096, glass="753226", wood="582722", cols=4, rows=5
        )
        w.block(x, -0.131, 4.44, 2.27, 0.19, 0.109, LIP)
        for s in (-1, 1):
            w.block(x + s * 1.031, -0.176, 2.84, 0.23, 0.16, 2.93, "d5c5a9")
            for i in range(7):
                w.disc(x + s * 1.031, -0.278, 1.75 + i * 0.366, 0.067, LIP, 8)
    m.section = "Fanlights"
    for x, width, h in ARCHES:
        archway(w, x, width, h)
    # Inside face of the portico. Two glazed bays are not entrances.
    inner = Face(m, 0, FRONT + 0.25, pi)
    for x, width, h in ARCHES:
        archway_inner(inner, x, width, h)
    for x in (-4.61, 4.61):
        inner.window(x, 2.79, 1.65, 2.54, cols=4, rows=5)
    m.section = "Ionic"
    for x in COLUMNS:
        face = Face(m, x, -1.96)
        for level, r, z in [
            (0, 0.69, 0.145),
            (0.53, 0.68, 0.13),
            (0.684, 0.568, 0.104),
            (0.757, 0.477, 0.063),
            (7.94, 0.484, 0.091),
            (8.035, 0.582, 0.122),
            (8.22, 0.63, 0.235),
            (8.433, 0.689, 0.118),
        ]:
            face.block(
                0,
                0,
                level,
                2 * r,
                2 * r,
                z,
                PEARL,
                sides=24 if 0.55 < level < 8.2 else 0,
            )
        for side in [-1, 1]:
            for r in [0.165, 0.095]:
                face.ring(0.454 * side, -0.61, 8.18, r, r, 0.072, 0.127, LIP, 14)
            face.block(0.621 * side, 0, 0.239, 0.022, 0.92, 0.411, "c1af92")
            face.block(0, 0.631 * side, 0.261, 0.9, 0.028, 0.424, "c1b39a")
            face.block(0, 0.649 * side, 0.261, 0.75, 0.018, 0.343, PEARL)
        for i in range(20):
            a = tau * i / 20
            face.block(
                0.423 * cos(a), 0.423 * sin(a), 4.39, 0.018, 0.036, 7.03, "d4cab5", a
            )
    m.section = "South cornices"
    w = Face(m)
    for y, width, t, d, b, c in [
        (8.458, 25.8, 0.22, -2.48, 0.353, STONE),
        (8.657, 26.28, 0.118, -2.712, 0.31, LIP),
        (8.934, 26.66, 0.189, -2.735, 0.334, LIP),
        (9.11, 25.84, 0.17, -2.508, 0.3, SHADE),
        (9.23, 26.58, 0.109, -2.376, 0.39, LIP),
    ]:
        w.block(0, d, y, width, b, t, c)
    for i in range(-42, 43):
        w.block(i * 0.303, -2.675, 8.565, 0.135, 0.194, 0.15, PEARL)
    # Recessed soffit bays with pendant lights above the openings.
    for x in (-7.96, -4.61, 0, 4.61, 7.96):
        w.block(x, -0.326, 8.506, 0.43, 0.43, 0.086, "645545", sides=12)
        w.block(x, -0.326, 8.35, 0.061, 0.061, 0.37, IRON, sides=8)
        w.block(x, -0.326, 8.123, 0.427, 0.427, 0.234, "f3ead9", sides=12)
        for level in [8.041, 8.25]:
            w.block(x, -0.326, level, 0.465, 0.465, 0.052, "47382c", sides=12)
    for s in [-1, 1]:
        for dx in [8.33, 10.29]:
            w.block(s * dx, -0.387, 8.183, 0.071, 0.071, 0.669, IRON)
            w.block(s * dx, -0.387, 7.858, 0.342, 0.342, 0.097, "c6a26a", sides=12)
    for dx in [-6.43, -2.59, 2.59, 6.43]:
        w.block(dx, -0.808, 8.145, 0.074, 0.074, 0.631, IRON)
        w.block(dx, -0.808, 7.836, 0.291, 0.291, 0.207, "eddaa4", sides=10)


def archway_inner(w, x, width, h):
    r = width / 2
    for s in (-1, 1):
        w.block(x + s * (r + 0.09), -0.063, h / 2, 0.16, 0.131, h, LINTEL)
    w.plate(
        [(x + r * cos(pi * i / 21), h + r * sin(pi * i / 21)) for i in range(22)],
        -0.059,
        0.075,
        "547074",
    )
    w.ring(x, -0.083, h, r + 0.054, r + 0.054, 0.189, 0.18, LIP, 22, end=pi)
    for i in range(1, 8):
        w.strip(
            (x, -0.128, h),
            (x + r * cos(i * pi / 8), -0.128, h + r * sin(i * pi / 8)),
            0.048,
            BRONZE,
        )


def upper(m):
    w = Face(m)
    m.section = "Red shutters"
    for i, x in enumerate([-10.51, -7.28, -4.36, 0, 4.36, 7.28, 10.51]):
        w.window(
            x,
            11.142,
            1.39,
            2.57,
            d=-0.744,
            wood="77372c",
            glass="973e2c",
            cols=4,
            rows=6,
        )
    for side in (-1, 1):
        for x in (7.51, 10.45):
            w.window(side * x, 15.54, 1.39, 2.62, d=-1.517, glass="853629", rows=5)
        for x in (14.69, 17.97):
            for h in (2.04, 6.37, 10.87):
                w.window(side * x, h, 1.486, 2.71, d=-0.01, glass="83382b", rows=5)
        for h in (2.04, 6.37):
            w.window(side * 11.081, h, 1.38, 2.56, d=-2.412, glass="793125", rows=5)
        w.block(side * 11.081, -2.48, 4.254, 1.947, 0.211, 0.799, STONE)
        w.block(side * 11.081, -2.598, 4.254, 1.657, 0.052, 0.611, SHADE)
        w.disc(side * 11.081, -2.642, 4.254, 0.24, LIP, 8)
        for x in (21.64, 24.163):
            for h in (1.85, 6.193):
                w.window(side * x, h, 1.544, 2.49, d=4.213, glass="7c362b", rows=5)
        for x in (9.15, 19.87):
            w.block(side * x, -0.095, 4.62, 0.433, 0.263, 8.21, LINTEL)
        w.block(side * 16.45, -0.091, 8.592, 8.096, 0.281, 0.178, LIP)
        w.block(side * 16.45, -0.079, 8.365, 8.096, 0.212, 0.096, SHADE)
        w.block(side * 23.17, 4.167, 10.751, 5.44, 0.199, 0.162, LIP)
        for i in range(14):
            w.block(
                side * (20.619 + i * 0.404), 4.171, 10.389, 0.16, 0.143, 0.626, STONE
            )
    m.section = "Belfry"
    for x in (-4.31, 0, 4.31):
        w.window(
            x,
            15.38,
            3.51 if x else 3.997,
            3.514,
            d=0.13,
            wood="afc7bf",
            glass="253f44",
            cols=6,
            rows=6,
            trim=False,
        )
    for z in (17.02, 17.544, 18.29):
        w.block(0, -1.387, z, 12.81, 0.617, 0.32, BLUE)
        w.block(0, -1.705, z - 0.128, 12.82, 0.064, 0.055, "c29855")
    for x in (-6.06, -2.2, 2.2, 6.06):
        for y, depth, width in [
            (13.78, 0.493, 0.736),
            (16.827, 0.234, 0.664),
            (17.2, 0.38, 0.914),
            (17.81, 0.268, 1.194),
            (18.227, 0.28, 1.463),
        ]:
            w.block(x, -1.335, y, width, width, depth, BLUE if y > 17 else PEARL)
    for i in range(-15, 16):
        w.block(i * 0.403, -1.682, 14.013, 0.135, 0.133, 0.931, LIP)
    w.block(0, -1.69, 14.483, 12.92, 0.227, 0.193, PEARL)
    w.block(0, -1.754, 13.609, 13.112, 0.247, 0.161, LIP)
    # The sign at the centre is separate hand lettering in the walking scene.
    w.block(0, -1.804, 14.012, 4.163, 0.326, 1.239, "d9c8a3")
    w.block(0, -1.988, 14.012, 3.732, 0.08, 0.966, "847863")
    w.block(0, -2.043, 14.012, 3.549, 0.06, 0.845, "bdb498")
    for s in (-1, 1):
        w.block(s * 1.936, -2.049, 14.012, 0.139, 0.114, 1.11, PEARL)
        w.block(0, -2.049, 14.012 + s * 0.505, 3.914, 0.114, 0.099, PEARL)
    for i in range(-8, 9):
        w.block(i * 0.718, -1.64, 17.77, 0.371, 0.303, 0.32, "ac7549", sides=8)


def sides(m):
    for side in [-1, 1]:
        m.section = "Graded side doors"
        wall = Face(m, 20.45 * side, 0, side * pi / 2)
        for d in DOORS:
            y = grade(d)
            x = side * d
            wall.open_pair(x, y, 2.24, 3.074, outer=True)
            for s in [-1, 1]:
                wall.block(x + s * 1.195, -0.08, y + 1.605, 0.159, 0.24, 3.208, LIP)
            wall.block(x, -0.111, y + 3.226, 2.556, 0.275, 0.173, STONE)
            wall.block(x, -0.172, y + 3.396, 2.85, 0.396, 0.17, LIP)
            wall.block(x, -0.174, y + 3.093, 2.251, 0.093, 0.102, CEDAR)
            # Finish against the interior face as well as the exterior.
            for s in [-1, 1]:
                wall.block(
                    x + s * 1.15, 0.491, y + 1.558, 0.129, 0.131, 3.148, "714538"
                )
            wall.block(x, 0.503, y + 3.126, 2.376, 0.166, 0.133, "714538")
        m.section = "Side sashes"
        for i in range(13):
            d = 17.81 + i * 2.81
            wall.window(
                side * d, 5.54, 1.293, 1.971, trim=False, glass="586676", cols=3
            )
            if min(abs(d - door) for door in DOORS) > 1.91:
                wall.window(side * d, grade(d) + 2.191, 1.324, 1.835, trim=False)
        for h, c in [(7.028, LIP), (7.221, LINTEL), (7.536, STONE), (11.63, STONE)]:
            wall.block(34.783 * side, -0.11, h, 37.818, 0.316, 0.171, c)
        for x, d0, step, n, hhs in [
            (20.55, 1.733, 2.957, 5, [1.78, 6.063, 10.37]),
            (25.715, 5.841, 3.024, 3, [1.764, 6.108]),
            (24.49, 55.491, 3.027, 2, [0.72, 4.09, 7.475]),
        ]:
            face = Face(m, x * side, 0, side * pi / 2)
            for i in range(n):
                for h in hhs:
                    face.window(
                        side * (d0 + i * step),
                        h,
                        1.31,
                        2.316,
                        glass="5e4a42",
                        cols=3,
                        rows=4,
                    )
    m.section = "North wing"
    w = Face(m, 0, 61.561, pi)
    for s in (-1, 1):
        for h in (0.97, 4.812, 8.566):
            for x in (8.026, 11.21, 14.47, 17.8):
                w.window(x * s, h, 1.43, 2.025, glass="574741")
    back = Face(m, 0.35, 67.661, pi)
    for x in [-4.41, -1.47, 1.47, 4.41]:
        for h in (1.73, 5.45):
            back.window(x, h, 1.391, 1.937)


def finish(m):
    portico(m)
    upper(m)
    sides(m)
