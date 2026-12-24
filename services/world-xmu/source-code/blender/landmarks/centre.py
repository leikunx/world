"""048. Fins, louvres, single east oculus and diagonal glazed entrance."""

from itertools import pairwise
from math import atan2, cos, hypot, pi, sin, tau

from joinery import LIP, Face
from ziqin_hall import ANGLE, HEIGHT, PIER_LINE, PIERS, at, canopy

SAND = "d8cab4"
MULLION = "253443"
BRICK = "aa523d"
SILL = "a99b8c"
STEEL = "9ca9b1"
MORTAR = "934634"
REFLECT = ["435778", "51698a", "4a6287", "3c5472", "586d8b"]


def corner(m):
    m.section = "Entry"
    lobby = Face(m, *at(0, 0), ANGLE)
    # The hall at 048 is closed behind glass. The public stepped apron is
    # walkable; its outer face and jambs belong to the collision shell.
    for j in range(-4, 5):
        lobby.window(
            j * 1.39,
            2.069,
            1.35,
            3.469,
            d=-0.058,
            wood=MULLION,
            glass="223045",
            cols=2,
            rows=1,
            trim=False,
        )
        lobby.block(j * 1.39, -0.211, 3.211, 1.39, 0.102, 0.132, STEEL)
        for side in (-1, 1):
            lobby.block(
                j * 1.39 + 0.087 * side, -0.249, 1.68, 0.037, 0.058, 0.59, "bba87b"
            )
    for i in (-4.14, -1.391, 1.391, 4.14):
        lobby.block(i, -0.337, 2.178, 0.422, 0.422, 3.789, "8b8577", sides=16)
        lobby.block(i, -0.338, 0.861, 0.474, 0.474, 1.063, "bfc2c1", sides=16)
    m.section = "Glass drum"
    # Concentric metal ring and soffit in front of the glazed lobby.
    for i in range(18):
        a = pi + (i + 0.5) * pi / 18
        x, d = lobby.at(8.56 * cos(a), 0.48 + 3.14 * sin(a))
        front = Face(m, x, d, ANGLE + atan2(3.14 * cos(a), -8.56 * sin(a)))
        run = hypot(3.14 * cos(a), 8.56 * sin(a)) * pi / 18
        front.block(0, 0.09, 3.928, run + 0.04, 0.354, 0.234, "685b4e")
        front.block(0, -0.031, 4.153, run + 0.03, 0.09, 0.202, SAND)
        if i % 2 == 1:
            front.block(0, 0.15, 3.797, 0.117, 0.147, 0.021, "fff4cf", sides=10)
    for j in range(26):
        a = (j - 1) * tau / 48 - pi
        b = a + tau / 48
        p1 = (6.746 * cos(a), 4.41 + 5.957 * sin(a))
        p2 = (6.746 * cos(b), 4.41 + 5.957 * sin(b))
        x, d = lobby.at((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2)
        dx, dy = p2[0] - p1[0], p2[1] - p1[1]
        pane = Face(m, x, d, ANGLE + atan2(dy, dx))
        width = hypot(dx, dy)
        for level, rise in [(6.475, 4.057), (11.478, 4.517)]:
            pane.block(
                0, -0.019, level, width, 0.051, rise, REFLECT[(j + int(level)) % 5]
            )
            pane.block(0, -0.065, level + rise * 0.336, width, 0.062, 0.058, MULLION)
            pane.block(0, -0.065, level - rise * 0.302, width, 0.062, 0.042, MULLION)
            pane.block(0, -0.064, level, 0.038, 0.081, rise, MULLION)
        pane.block(-width / 2, -0.159, 9.124, 0.123, 0.257, 9.466, MULLION)
        pane.block(0, -0.132, 13.793, width, 0.221, 0.151, MULLION)
        pane.block(0, -0.132, 8.888, width, 0.138, 0.424, "a9a69b")
    m.section = "Canopy joints"
    for u in PIERS:
        for i in range(1, 20):
            lobby.block(
                u, PIER_LINE, 1.69 + i * 0.781, 1.146, 1.146, 0.018, "968570", sides=24
            )
        lobby.block(u, PIER_LINE, 17.223, 1.343, 1.343, 0.218, SAND, sides=24)
    for k in range(21):
        m.span(canopy(k, 8.13), canopy(k, 12.26), HEIGHT - 0.363, 0.034, 0.029, SILL)
        if not k % 2 and 0 < k < 20:
            x, d = canopy(k)
            m.part(x, d, HEIGHT - 0.361, 0.359, 0.32, 0.079, "a19581", "", k * pi / 40)
            m.post(x, d, HEIGHT - 0.42, 0.095, 0.029, "fff5c7", 10)
        if k < 20:
            for r in [8.13, 9.184, 11.27, 12.261]:
                m.span(
                    canopy(k, r), canopy(k + 1, r), HEIGHT - 0.353, 0.028, 0.052, SILL
                )
            m.span(canopy(k, 12.28), canopy(k + 1, 12.28), HEIGHT, 0.063, 0.093, LIP)
    for i in range(25):
        m.part(-23.43 + i * 1.218, -14.322, HEIGHT - 0.359, 0.026, 4.132, 0.031, SILL)
    for j in range(4):
        m.part(-8.59, -15.934 + 1.09 * j, HEIGHT - 0.359, 32.343, 0.023, 0.032, SILL)


def curves(m):
    m.section = "Red ceramic"
    for x, d, r, z, base in [
        (15.46, -2.79, 4.15, 15.47, 2.52),
        (1.02, -12.48, 3.18, 4.85, 0.778),
        (2.66, -10.49, 3.03, 15.56, 4.85),
    ]:
        for i in range(int((z - base) / 0.569)):
            m.post(
                x,
                d,
                base + 0.569 * i,
                r + 0.023,
                0.032,
                MORTAR,
                "",
                40 if x > 10 else 32,
            )
        m.post(x, d, z + 0.017, r + 0.048, 0.119, "b3a18c", "", 32)
    # Cut stone facing with staggered joints, around the drum and plinth.
    for i in range(14):
        a = 0.149 * i - 0.585
        w = Face(m, 15.46 + 4.315 * sin(a), -2.79 - 4.315 * cos(a), a)
        w.block(0, 0, 1.142, 0.63, 0.11, 2.839, ("afb6be", "abb4bc", "bcc0c4")[i % 3])
        w.block(0, -0.049, 2.514, 0.641, 0.053, 0.084, "c6c6c2")
    # The parapet rises gently to the top of the vertical inscription.
    for j in range(20):

        def rib(k):
            t = k / 20
            return (
                15.377 + 4.275 * t,
                -5.955 + 0.374 * t,
                15.54 + 1.045 * (1 - (1 - t) ** 2),
            )

        Face(m).strip(rib(j), rib(j + 1), 0.203, SAND, 8)
    # Single circular opening faces the same corner as the photograph.
    face = Face(m, 15.46 + 4.17 * sin(0.51), -2.79 - 4.17 * cos(0.51), 0.51)
    face.disc(0, 0, 12.418, 0.796, "202a37")
    face.ring(0, -0.049, 12.418, 0.838, 0.838, 0.122, 0.101, "834439")
    face.ring(0, -0.106, 12.418, 0.736, 0.736, 0.088, 0.184, "42382f")
    face.disc(0, -0.121, 12.418, 0.682, "385070")
    face.block(0, -0.156, 12.418, 1.394, 0.049, 0.073, "989998")
    # Slit glazing belongs only to the low curved wing on the left.
    for k in range(16):
        angle = (-0.81 + k / 16) * pi
        tilt = angle + pi / 2
        wall = Face(m, 1.02 + 3.206 * cos(angle), -12.48 + 3.206 * sin(angle), tilt)
        wall.window(
            0,
            3.074,
            0.593,
            0.561,
            wood=SILL,
            glass="2d3940",
            cols=2,
            rows=1,
            trim=False,
        )
    w = Face(m)
    for i in range(23):
        y = 16.46 - 0.672 * i
        w.block(19.86, -5.626, y, 2.818, 0.034, 0.024, "827c73")
        if i >= 5:
            w.block(
                20.18 if i % 2 else 19.22, -5.626, y - 0.333, 0.016, 0.03, 0.666, SILL
            )


def inscription(m):
    # Hand-traced stroke centrelines of the three raised characters. Photo
    # 084, 向史公哲曰, CC BY-SA 4.0. The same wall-plane correction is applied
    # to ALL strokes, preserving the narrow 自 and wide terminal strokes.
    m.section = "Ziqin lettering"
    wall = Face(m, 19.86, -5.653)
    strokes = [
        [(190, 124), (185, 133), (179, 138), (168, 144)],
        [(180, 144), (190, 136), (194, 135)],
        [(177, 147), (175, 156), (174, 180), (173, 188)],
        [
            (178, 148),
            (192, 144),
            (196, 147),
            (194, 154),
            (197, 183),
            (196, 188),
            (188, 184),
        ],
        [(178, 158), (185, 156), (190, 157)],
        [(177, 169), (187, 166), (190, 167)],
        [(174, 183), (182, 180), (194, 180)],
        [(181, 220), (175, 228), (165, 238), (153, 248)],
        [(177, 228), (182, 233), (187, 234)],
        [(169, 243), (179, 239), (184, 240)],
        [(162, 255), (171, 251), (183, 248)],
        [(174, 245), (173, 269)],
        [(164, 261), (170, 266)],
        [(181, 257), (178, 263)],
        [(162, 276), (177, 269), (187, 261)],
        [(198, 222), (194, 225), (189, 237), (185, 246)],
        [(189, 246), (203, 239), (209, 239), (201, 248)],
        [(197, 246), (194, 256), (189, 267), (174, 278)],
        [(196, 254), (205, 263), (215, 270), (233, 276), (222, 277)],
        [(178, 325), (183, 319), (185, 325), (182, 333), (184, 357), (185, 378)],
        [(172, 341), (180, 338), (192, 333)],
        [(183, 338), (175, 351), (162, 366)],
        [(186, 340), (195, 347)],
        [(195, 332), (203, 335)],
        [(210, 319), (208, 333), (208, 344)],
        [(220, 327), (211, 334)],
        [(195, 331), (213, 325), (220, 327)],
        [(191, 340), (205, 335), (219, 333)],
        [(205, 335), (198, 344), (189, 349)],
        [(210, 337), (219, 341), (224, 341)],
        [
            (214, 345),
            (206, 349),
            (201, 359),
            (203, 362),
            (214, 366),
            (226, 372),
            (235, 375),
        ],
        [(193, 357), (206, 354), (227, 352)],
        [(220, 352), (217, 360), (210, 367), (202, 371), (192, 371)],
    ]

    def project(x, y):
        v = (y - 113 - 0.088 * (x - 85)) / 95
        return ((x - (88 + v * 7)) / 322 - 0.5) * 2.28, 16.18 - 0.838 * v

    for stroke in strokes:
        pts = [project(*p) for p in stroke]
        for i, (a, b) in enumerate(pairwise(pts)):
            width = (
                0.036
                if len(pts) < 4 or i == 0
                else (0.026 if i == len(pts) - 2 else 0.047)
            )
            for v, col, f in [(-0.016, "39342e", 1.43), (-0.063, "ece8da", 1.12)]:
                wall.strip((a[0], v, a[1]), (b[0], v, b[1]), width * f, col, 6)


def wings(m):
    m.section = "Street ribbons"
    w = Face(m)
    for row, h in enumerate((2.07, 6.331, 10.543)):
        for i, x in enumerate((-17.311, -13, -8.76, -4.67, -0.667)):
            w.window(
                x,
                h,
                2.82,
                3.056,
                d=-12.24,
                wood=MULLION,
                glass=REFLECT[(row + 2 * i) % 5],
                cols=3,
                rows=2,
                trim=False,
            )
            w.block(x, -12.352, h - 1.569, 2.875, 0.294, 0.091, "ab927f")
        # The curtain on the shorter wing turns the other way.
        right = Face(m, 20.061, 0, pi / 2)
        for i in range(4):
            right.window(
                3.193 + i * 2.829,
                h,
                2.139,
                3.038,
                wood=MULLION,
                glass=REFLECT[(i + row) % 5],
                cols=2,
                rows=2,
                trim=False,
            )
            right.block(3.193 + i * 2.829, -0.24, h - 1.59, 2.149, 0.526, 0.091, SILL)
    for i in range(20):
        y = 0.832 + 0.673 * i
        w.block(-9.093, -12.243, y, 22.374, 0.015, 0.027, MORTAR)
        for x in (-19.48, -15.17, -10.9, -6.71, -2.63):
            w.block(x, -13.103, y, 1.416, 0.041, 0.023, "a59b8b")
        for d in (1.77, 4.65, 7.53, 10.4, 13.1):
            w.block(20.696, d, y, 0.023, 0.78, 0.022, SILL)
    for i in range(5):
        w.window(
            -17.221 + 4.113 * i,
            13.576,
            2.911,
            0.794,
            d=-12.24,
            wood=MULLION,
            cols=9,
            rows=1,
            trim=False,
        )
    m.section = "Service windows"
    rear = Face(m, 0, 13.42, pi)
    west = Face(m, -20.391, 0, -pi / 2)
    for i in range(3):
        for j in range(4):
            rear.window(
                -7.337 - 3.501 * j,
                2.18 + 4.117 * i,
                2.401,
                2.427,
                wood=MULLION,
                glass=REFLECT[(i + j) % 5],
                trim=False,
            )
        for j in range(2):
            west.window(
                4.801 + 4.023 * j,
                2.18 + 4.117 * i,
                2.553,
                2.427,
                wood=MULLION,
                trim=False,
            )
    m.section = "Theatre ribs"
    for i in range(16):
        a = pi - 1.166 * i / 15
        w.strip(
            (1.8 + 5.271 * cos(a), -4.2 + 5.271 * sin(a), 8.788),
            (1.8 + 20.68 * cos(a), -4.2 + 20.68 * sin(a), 8.985),
            0.109,
            "c3c7c5",
            6,
        )
        w.strip(
            (1.8 + 20.687 * cos(a), -4.2 + 20.687 * sin(a), 7.136),
            (1.8 + 20.687 * cos(a), -4.2 + 20.687 * sin(a), 8.987),
            0.1,
            STEEL,
            6,
        )


def finish(m):
    corner(m)
    curves(m)
    inscription(m)
    wings(m)
    gold_title(m)


def gold_title(m):
    # The hand-lettered gold inscription on the low plinth is separate
    # from the vertical 自钦楼 above it. Trace 084, CC BY-SA 4.0, 向史公哲曰.
    # Preserve stroke-width variation and its spacing on the cylindrical wall.
    m.section = "Plaza dedication"
    glyphs = [
        "95,67 110,64 116,60|97,71 112,67 116,69 113,85|97,73 92,90 78,108|103,79 112,75|102,84 108,81|102,90 111,87|95,97 107,93 104,100 101,107|103,96 117,100 129,106 136,105",
        "154,68 156,78 156,105|165,65 163,83|171,64 182,61 184,70 187,104 181,103|173,72 176,72|174,78 176,81",
        "226,91 240,86 250,82 257,83|242,62 242,85 234,99 221,114 217,116|242,95 251,104 267,120 274,121 277,128",
        "297,61 299,75|302,59 309,70|314,56 307,74|286,87 299,81 321,77 330,80|291,95 308,90 313,93 306,98|293,105 305,101 319,99|308,98 311,116 308,121 302,117",
        "383,61 386,69|379,72 387,77 399,73|385,67 388,111 384,115 377,111|360,89 370,86 392,84 406,86|367,92 373,99 378,99",
        "446,66 440,80 430,89|441,81 458,76 463,77|451,63 453,103|439,94 456,90|432,108 450,104 471,107",
        "503,75 506,79|497,86 504,88|500,103 509,92|531,67 519,73 505,76|509,84 524,82 544,81|523,78 518,91 505,103 499,106|521,93 523,103 532,105 537,93 530,91 520,95",
        "585,63 592,67|577,77 590,71 596,74 587,86 595,83 588,95|583,107 594,103 609,84 612,76|600,72 605,78|591,96 603,103 611,97 618,89",
        "652,77 661,91 678,87|656,79 670,73 686,74 686,80 679,91|667,62 672,66 667,102 664,123",
        "713,88 722,100|728,80 738,84 745,82|722,88 734,104 748,113 755,107 750,96|753,78 760,84 764,95",
    ]
    wall = Face(m)

    def point(p):
        x, y = map(float, p.split(","))
        a = 0.496 + (x - 419) / 1250
        return (
            15.46 + 4.399 * sin(a),
            -2.79 - 4.399 * cos(a),
            2.285 - (y - 87) * 0.00372,
        )

    for glyph in glyphs:
        for stroke in glyph.split("|"):
            pts = [point(p) for p in stroke.split()]
            for i, (a, b) in enumerate(pairwise(pts)):
                wall.strip(
                    a,
                    b,
                    0.0185 if i == 0 else 0.024,
                    "eac47b" if i % 2 == 0 else "d7a353",
                    6,
                )
