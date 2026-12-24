"""020. Portico datum at the last tread. +Y inward towards the stage.

Entrance, lateral doorway ratios and fixed interior checks are in
test/dataset/020-建南大会堂/03-建筑结构/会堂门位.json.
"""

from math import atan, cos, pi, sin

from massing import Site

CREAM, LIGHT, ASH = "d8c9b1", "eee4cd", "afa598"
PINE, OCHRE, RED = "316554", "bd633a", "8a3e32"
PANEL, WOOD, floor = "f3ecd9", "663d32", "9f8571"
LEFT, RIGHT = -20.45, 20.45
DOORS = (21.55, 33.25, 44.95)
ARCHES = ((-7.96, 1.86, 2.34), (0, 2.55, 2.86), (7.96, 1.86, 2.34))
COLUMNS = (-6.4, -2.56, 2.56, 6.4)
FRONT = 1.84
BALCONY = 4.35
# Rear bank floorboards visible in the 2016 renovation photo jn10-0/001.
# The count follows the row diagram. Pitch and riser height are estimates.
UPPER = (14.16, 0.77, 0.125, 14)
RAMP = (7.25, 50.75, 1.4)
STAGE = -0.25


def grade(d):
    a, b, drop = RAMP
    return -max(0, min(1, (d - a) / (b - a))) * drop


def wall(m, x0, x1, d0, d1, top, base=-9.04, color=CREAM, mode="wall"):
    assert x0 < x1 and d0 < d1 and top > base
    m.part((x0 + x1) / 2, (d0 + d1) / 2, top, x1 - x0, d1 - d0, top - base, color, mode)


def shell(m):
    m.section = "South loggia"
    # The 5+3 treads also belong to the field mesh. In the game one set
    # alone meets its curved landing. The study set is for Blender only.
    for i in range(8):
        depth = 4.25 - 0.35 * i if i < 5 else 1.52 - 0.32 * (i - 5)
        width = 18.8 + 0.7 * (4 - i) if i < 5 else 18.6
        m.part(
            0, -depth / 2, (i - 7) * 0.14, width, depth, (i + 1) * 0.14, ASH, "study"
        )
    for x in COLUMNS:
        # One metre plinth above the outer flight, Ionic shaft and capital.
        m.part(x, -1.96, 0.58, 1.25, 1.25, 1.0, CREAM, "wall")
        m.post(x, -1.96, 8.58, 0.424, 8, LIGHT, "wall", 24)
    m.part(0, -0.15, 8.92, 26, 5.24, 0.36, LIGHT)
    m.part(0, FRONT, -0.27, 19.4, 0.50, 1.29, ASH)
    start = -9.7
    for x, w, h in ARCHES:
        wall(m, start, x - w / 2, FRONT - 0.25, FRONT + 0.25, 8.59)
        wall(
            m,
            x - w / 2,
            x + w / 2,
            FRONT - 0.25,
            FRONT + 0.25,
            8.59,
            h,
            LIGHT,
            "lintel",
        )
        start = x + w / 2
    wall(m, start, 9.7, FRONT - 0.25, FRONT + 0.25, 8.59)
    # Five independent high windows and two intermediate rectangular sashes.
    for x in (-7.96, -4.61, 0, 4.61, 7.96):
        m.part(x, FRONT - 0.286, 7.57, 1.09, 0.09, 1.12, "3d504e", n=0)
    for x in (-4.61, 4.61):
        m.part(x, FRONT - 0.32, 3.52, 1.46, 0.17, 2.29, "573b31")
    m.part(0, 0.88, 13.21, 25.42, 3.2, 4.32, CREAM)
    m.part(0, -1.725, 14.34, 4.12, 0.22, 0.92, "766e5e", "study")
    m.part(0, 8.75, 13.27, 41.2, 14.05, 4.81, CREAM)
    m.part(0, 8.25, 17.34, 24.94, 14.75, 4.2, CREAM)
    m.part(0, 7.4, 19.09, 12.64, 14.42, 2.1, CREAM)
    for side in [-1, 1]:
        # The front wings are hollow at the internal stair access.
        m.part(side * 15.12, 0.31, 13.3, 10.85, 0.62, 22.34, CREAM, "wall")
        m.part(side * 11.18, -1.05, 8.57, 2.93, 2.72, 17.61, CREAM, "wall")
        m.part(side * 20.22, 8.04, 13.3, 0.46, 16.08, 22.34, CREAM, "wall")
        m.part(side * 23.08, 10.16, 9.86, 5.26, 11.86, 18.90, CREAM, "wall")
        m.part(side * 23.08, 10.16, 10.09, 5.68, 12.14, 0.32, LIGHT, "roof")
        m.part(side * 9.49, 0.19, 17.42, 6.09, 3.39, 4.2, CREAM)
    m.part(0, 0.38, 13.61, 12.9, 4.36, 0.34, LIGHT)
    for x in (-6.06, -2.2, 2.2, 6.06):
        m.post(x, -1.32, 19.1, 0.245, 5.62, LIGHT)
    m.section = "Eaves"
    m.roof(0, 7.67, 13.66, 45.25, 19.35, 3.61, PINE, True)
    m.roof(0, 7.05, 17.51, 28.96, 19.29, 3.31, PINE, True)
    m.roof(0, 6.73, 19.28, 15.2, 19.62, 3.87, PINE)
    # The large assembly roof has a north-south ridge (longitudinal
    # section and aerial view), not another transverse curved hip.
    for side in (-1, 1):
        from math import hypot

        pitch = side * atan(5.73 / 22)
        m.part(
            11 * side,
            36.9,
            15.515,
            45.3,
            hypot(22, 5.73),
            0.275,
            OCHRE,
            "roof",
            rot=pi / 2,
            tilt=pitch,
        )
    m.part(0, 36.9, 12.64, 41.18, 42.5, 1.2, "c9b69b", "roof")
    m.section = "Side doors"
    for s in [-1, 1]:
        last = 16
        for d in DOORS:
            back = d - 1.12
            m.part(
                s * 20.22,
                (last + back) / 2,
                12.64,
                0.46,
                back - last,
                21.68,
                CREAM,
                "wall",
            )
            m.part(
                s * 20.22,
                d,
                12.64,
                0.46,
                2.24,
                12.64 - grade(d) - 3.16,
                CREAM,
                "lintel",
            )
            # Rake continues under each door. The 1.24 m landing and
            # descending runs absorb the crossfall towards the side paths.
            top = grade(d)
            m.part(s * 20.22, d, top - 0.12, 0.46, 2.24, 1.62, ASH)
            m.part(s * 21.05, d, top, 1.24, 3.42, 1.58, ASH, "floor0")
            ground = ((13.75, 13.34, 12.86) if s < 0 else (13.73, 13.38, 13.31))[
                DOORS.index(d)
            ] - 15.04
            count = (5, 5, 6 if s < 0 else 4)[DOORS.index(d)]
            for k in range(1, count + 1):
                m.part(
                    s * (21.67 + (k - 0.5) * 0.32),
                    d,
                    top - (top - ground) * k / (count + 1),
                    0.32,
                    3.42,
                    1.2,
                    ASH,
                    "floor0",
                )
            last = d + 1.12
        m.part(
            s * 20.22, (last + 53.6) / 2, 12.64, 0.46, 53.6 - last, 21.68, CREAM, "wall"
        )
        # Raised rear wings and back-of-house. No assumed door in the rear arch.
        m.part(s * 22.24, 57.39, 10.86, 4.5, 7.92, 19.90, CREAM, "wall")
        m.part(s * 22.24, 57.39, 11.17, 4.92, 8.15, 0.36, LIGHT, "roof")
    m.part(0, 61.28, 10.85, 40.25, 0.52, 19.89, CREAM, "wall")
    m.part(0.35, 64.43, 8.42, 13, 6.4, 17.46, ASH, "wall")
    m.part(0, 59.41, 11.58, 40.5, 4.54, 0.88, CREAM, "roof")
    m.part(0.35, 64.43, 8.78, 13.6, 6.7, 0.36, LIGHT, "roof")


def levels(m):
    m.section = "Foyer and rake"
    a, b, drop = RAMP
    length = b - a
    angle = -atan(drop / length)
    m.part(0, a / 2, 0, 40.2, a, 0.27, "bfae9e", "floor1")
    # The sloped slab is centred normal to its two parallel faces. Its
    # equation, including the thresholds on both sides, is authoritative.
    h = 0.22
    m.part(
        0,
        (a + b) / 2 + sin(angle) * h / 2,
        -drop / 2 + (1 - cos(angle)) * h / 2,
        40.96,
        length / cos(angle),
        h,
        floor,
        "rake",
        tilt=angle,
    )
    m.part(0, (b + 61.1) / 2, -drop, 40.18, 61.1 - b, 0.3, floor, "floor1")
    for s in (-1, 1):
        m.part(s * 15.11, 6.22, 4.4, 0.32, 5.2, 4.4, LIGHT, "barrier")
        for u in [1.45, 7.4]:
            m.part(s * u, 6.8, 4.39, 0.31, 0.42, 4.39, PANEL, "barrier")
        # Rear gallery and side balconies. Leave the front stairwell open.
        m.part(17.07 * s, 30.63, BALCONY, 5.95, 40.64, 0.37, "d9c9af", "floor2")
        m.part(s * 14.16, 34.51, BALCONY + 1.03, 0.21, 32.9, 1.38, PANEL, "barrier")
        m.part(s * 14.16, 16.86, BALCONY + 1.03, 0.21, 2.38, 1.38, PANEL, "barrier")
        m.part(s * 15.47, 50.86, BALCONY + 1.03, 2.68, 0.2, 1.38, PANEL, "barrier")
        m.part(s * 16.17, 6.24, BALCONY, 1.44, 8.15, 0.32, "dcc5a7", "floor2")
        # One run rises from the side of the foyer to the rear gallery.
        for i in range(25):
            d = 2.31 + (i + 0.5) * 0.32
            m.part(
                18.25 * s,
                d,
                (i + 1) * BALCONY / 25,
                2.61,
                0.32,
                0.235,
                "b3a490",
                "stair2",
            )
        for x in (16.98, 19.52):
            m.part(
                x * s,
                6.31,
                2.18 + 0.96,
                0.09,
                9.12,
                1.03,
                PANEL,
                "rail",
                tilt=atan(BALCONY / 8),
            )
    m.part(0, 8.92, BALCONY, 30.9, 13.52, 0.39, "d2b99d", "floor2")
    m.part(0, 15.72, BALCONY + 1.06, 28.6, 0.2, 1.46, PANEL, "barrier")
    m.part(0, 4.95, BALCONY + 3.8, 8.7, 5.42, 3.8, "ab927c", "barrier")
    front, pitch, rise, count = UPPER
    for i in range(1, count):
        y = i * rise
        m.part(0, front - pitch * i, BALCONY + y, 33.59, pitch, y, "976a51", "stair2")
    # Guard the raised edges alongside the two foyer stairways.
    for s in [-1, 1]:
        m.part(
            16.84 * s,
            8.75,
            BALCONY + 1.82,
            0.09,
            10.02,
            0.97,
            "794331",
            "rail",
            tilt=-atan(rise / pitch),
        )
        m.part(10.59 * s, 3.73, BALCONY + 2.53, 12.49, 0.086, 2.53, "825847", "barrier")
    m.section = "Proscenium"
    m.part(0, 57.08, STAGE, 27.9, 8.12, STAGE + drop, "906147", "floor1")
    m.part(0, 60.7, 10.42, 27.85, 0.35, 10.67, "282026", "barrier")
    # The inactive rear risers beneath the screen in jn5-3/001. Keep
    # the performance area and both sets of steps independently usable.
    for step in range(3):
        m.part(
            0,
            58.746 + step * 0.657,
            STAGE + (step + 1) * 0.171,
            20.314,
            0.657,
            (step + 1) * 0.171,
            "4a302a",
            "floor1",
        )
    m.part(0, 53.92, 11.52, 28.1, 0.86, 3.8, "744034", "lintel")
    for s in (-1, 1):
        m.part(s * 12.51, 53.91, 8.1, 2.78, 0.8, 8.35, "74322e", "barrier")
        # Flanking stairs to the stage, then a separate return from each wing
        # to the balcony. Dimensions are estimates, not a modern seating plan.
        for k in range(7):
            m.part(
                10 * s,
                51.06 + (k + 0.5) * 0.28,
                -drop + (k + 1) * (STAGE + drop) / 7,
                2.22,
                0.28,
                0.22,
                "a17c5c",
                "floor1",
            )
        for k in range(33):
            m.part(
                s * 18.14,
                59.83 - (k + 0.5) * 0.27,
                -drop + (k + 1) * (BALCONY + drop) / 33,
                2.5,
                0.27,
                0.25,
                "b6aa99",
                "stair2",
            )
        for x in (16.92, 19.36):
            m.part(
                s * x,
                55.38,
                (BALCONY - drop) / 2 + 0.97,
                0.1,
                10.58,
                1.02,
                PANEL,
                "rail",
                tilt=-atan((BALCONY + drop) / 8.91),
            )


def furniture(m):
    m.section = "House columns"
    pillars = (7, 15, 22, 30, 37, 44, 50)
    pitch = 0.78
    for row in pillars:
        d = 33.25 + (20 - row) * pitch
        for sign in (-1, 1):
            # The rear columns carry the underside of the gallery. The
            # upper cross-aisle and seats pass behind the line of columns.
            m.post(sign * 15, d, 4.15, 0.31, 4.15 - grade(d), "f1ebdc", "barrier", 24)
            if d > 16:
                m.post(
                    sign * 14.94,
                    d,
                    11.57,
                    0.265,
                    11.57 - BALCONY,
                    "f1ebdc",
                    "barrier",
                    24,
                )
    m.section = "Ground stalls"
    rows = []

    # 2014 plan. Zero in the spreadsheet means an obstructed view. It is
    # still a seat. Exact column clearances are a reconstruction.
    def bank(start, count, d, top, sign=1, spacing=0.45, upper=False):
        if not count:
            return
        x = sign * (start + (count - 1) * spacing / 2)
        rows.append(
            [round(x, 4), round(d, 4), round(top, 5), count, spacing, int(upper)]
        )
        m.part(
            x, d - 0.21, top + 0.91, spacing * count - 0.022, 0.088, 0.84, WOOD, "study"
        )
        m.part(
            x,
            d + 0.02,
            top + 0.445,
            spacing * count - 0.022,
            0.43,
            0.071,
            WOOD,
            "study",
        )

    for row in range(1, 51):
        d = 33.25 + (20 - row) * pitch
        for sign in (-1, 1):
            bank(1.285, 16, d, grade(d), sign)
            n = min(18, row * 2) if row not in (20, 35) else 0
            if row not in pillars:
                bank(9.88, n, d, grade(d), sign)
            else:
                missing = 3 if row == 7 else 4
                bank(9.88, 10, d, grade(d), sign)
                bank(9.88 + (10 + missing) * 0.45, n - 10 - missing, d, grade(d), sign)
    assert sum(r[3] for r in rows) == 3130
    m.section = "Upper stalls"
    front, upper_pitch, rise, count = UPPER
    for i in range(count):
        # Allow 1.20 m between the seat fronts and the balustrade,
        # including the clearances for the player on both sides.
        d = front - i * upper_pitch
        top = BALCONY + i * rise
        if i < 8:
            bank(-4.46, 21, d, top, 1, 0.446, True)
        for side in (-1, 1):
            bank(5.81, 15, d, top, side, 0.446, True)
            bank(13.36, 8, d, top, side, 0.446, True)
    for i in range(17):
        d = 48.55 - 1.43 * i if i < 13 else 26.4 - (i - 13) * 1.43
        n = 2 if i < 13 else 3 + 2 * (i - 13)
        for side in (-1, 1):
            bank(19.31 - 0.421 * (n - 1), n, d, BALCONY, side, 0.421, True)
    assert sum(r[3] for r in rows) == 4042
    m.extra["banks"] = rows


def build():
    m = Site("jiannan", "020-建南大会堂", [-728.2, 25.93, -0.194, 15.04])
    m.extra.update(
        {
            "arches": ARCHES,
            "side": DOORS,
            "columns": COLUMNS,
            "rake": RAMP,
            "balcony": BALCONY,
            "terraces": UPPER,
        }
    )
    shell(m)
    levels(m)
    furniture(m)
    return m
