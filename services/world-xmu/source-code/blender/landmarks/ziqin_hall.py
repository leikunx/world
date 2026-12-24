"""048. The two street wings meet on the diagonal facing the plaza.

Local axes follow the longer street, not the camera. The glazed entrance
rotates 45 degrees within this frame. See the independent 084 and 085 views.
"""

from math import cos, pi, sin, sqrt

from massing import Site

STONE, TRIM, BRICK = "d9cab4", "e6dfd2", "b85e47"
GLASS, BASE, SEAM = "364251", "ada59c", "5f5853"
ANGLE = pi / 4
ENTRANCE = (10.1, -7.3)
PIERS = (-4.56, 4.11)
PIER_LINE = -5.23
HEIGHT = 17.78


def at(u, v):
    return ENTRANCE[0] + (u - v) / sqrt(2), ENTRANCE[1] + (u + v) / sqrt(2)


def canopy(i, r=10.2):
    t = (i / 20 - 1) * pi / 2
    return 7.55 + r * cos(t), -4.12 + r * sin(t)


def build():
    m = Site("ziqin", "048-自钦楼", [-490.4, -151.1, 0.252, 11])
    m.extra.update({"door": ENTRANCE, "angle": ANGLE, "piers": PIERS})
    m.section = "Street wings"
    m.part(-8.84, -7.26, 14.46, 23.04, 9.94, 15.34, BRICK, "wall")
    m.part(12.01, 6.54, 13.04, 16.04, 13.72, 13.99, BRICK, "wall")
    # Small theatre roof behind the front rotunda. The old rectangular rear
    # wall crossed the lakeside footpath and left this opening uncovered.
    m.part(1.72, 2.16, 13.84, 7.93, 16.05, 14.7, BRICK, "wall")
    m.part(3.2, 12.75, 13.82, 7.15, 6.05, 14.74, BRICK, "wall", 0.49, 28)
    m.part(-8.84, -7.24, 14.73, 23.33, 10.31, 0.35, BASE, "roof")
    m.part(12.13, 6.49, 13.35, 16.34, 13.92, 0.34, BASE, "roof")
    m.part(1.75, 2.09, 14.12, 8.09, 16.37, 0.36, BASE, "roof")
    focus = (1.8, -4.2)
    for j in range(14):

        def rim(k):
            a = pi - 1.166 * (k / 14)
            return focus[0] + 20.75 * cos(a), focus[1] + 20.75 * sin(a)

        m.span(rim(j), rim(j + 1), 6.94, 0.43, 7.82, BRICK, "wall")
        m.span(rim(j), rim(j + 1), 7.19, 0.52, 0.29, TRIM)
    m.span(rim(14), (-1.12, 9.72), 6.94, 0.43, 7.83, BRICK, "wall")
    m.span(rim(14), (-1.12, 9.72), 7.19, 0.52, 0.29, TRIM)
    # Fan of the steel-supported membrane. The depth follows the rear curve.
    for k in range(15):
        t = pi - 1.166 * (k + 0.5) / 15
        x, d = focus
        m.part(
            x + 12.72 * cos(t),
            d + 12.72 * sin(t),
            8.9,
            15.97,
            1.68,
            0.19,
            "f4f3e8",
            "roof",
            t,
            tilt=0.035,
        )
    for x in (-19.48, -15.17, -10.9, -6.71, -2.63):
        m.part(x, -12.21, 16.54, 1.41, 1.76, 17.52, STONE, "wall")
    for d in (1.77, 4.65, 7.53, 10.4, 13.1):
        m.part(20.06, d, 14.52, 1.26, 0.78, 15.52, STONE, "wall")
    m.section = "Plaza"
    # Six curved nosings grade into the plaza. The top rise is .33 m above
    # the building datum. All rings and the glass lobby share the same centre.
    for k in range(6):
        m.part(
            *at(0, 1.08),
            -0.22 + 0.11 * k,
            19.85 - 0.55 * k,
            11.94 - 0.69 * k,
            0.72,
            BASE,
            "oval",
            ANGLE,
            40,
        )
    m.part(*at(0, 0.32), 4.09, 13.36, 0.7, 4.32, GLASS, "wall", ANGLE)
    m.part(*at(0, 3.11), 4.18, 13.35, 5.36, 4.95, BRICK, "wall", ANGLE)
    m.part(*at(0, 0.48), 4.39, 17.03, 6.22, 0.42, STONE, "", ANGLE, 36)
    m.part(*at(0, 4.41), 13.81, 13.48, 11.88, 9.44, GLASS, "", ANGLE, 48)
    m.part(*at(0, 4.41), 9.16, 13.66, 12.02, 0.56, STONE, "", ANGLE, 48)
    m.part(*at(0, 4.41), 13.99, 13.68, 12.15, 0.21, SEAM, "roof", ANGLE, 48)
    m.post(-1.05, -3.42, 16.03, 5.58, 1.99, GLASS, "roof", 36)
    m.post(-1.05, -3.42, 16.34, 6.21, 0.32, TRIM, "roof", 36)
    m.post(-1.05, -3.42, 16.43, 2.71, 0.105, GLASS, "roof", 32)
    # The masonry sweeps past the circular glazing. Its sill projects
    # beyond the upper drum under the gold inscription in photograph 084.
    m.post(15.46, -2.79, 15.47, 4.15, 16.33, BRICK, "wall", 40)
    m.post(15.46, -2.79, 2.55, 4.296, 3.44, BASE, "wall", 40)
    m.part(19.86, -2.55, 16.68, 2.81, 6.132, 17.61, STONE, "wall")
    m.part(19.44, -5.617, 16.04, 0.91, 0.1, 2.88, STONE, "study")
    m.post(2.66, -10.49, 15.56, 3.03, 16.41, BRICK, "wall", 32)
    m.post(1.02, -12.48, 4.85, 3.18, 5.75, BRICK, "wall", 32)
    m.part(*at(-6.71, -1.52), 16.47, 1.26, 2.23, 17.43, STONE, "wall", ANGLE)
    for x in PIERS:
        from math import hypot

        px, pd = at(x, PIER_LINE)
        assert hypot(px - 15.46, pd + 2.79) > 4.395 + 0.647
        assert 8.78 < hypot(px - 7.55, pd + 4.12) < 11.59
        m.post(
            *at(x, PIER_LINE), HEIGHT - 0.31, 0.566, HEIGHT + 0.42, STONE, "wall", 24
        )
        m.post(*at(x, PIER_LINE), 1.69, 0.647, 2.2, BASE, "wall", 24)
    m.section = "Eaves"
    for x in [-23.05, -6.68]:
        m.post(x, -14.29, HEIGHT - 0.31, 0.465, HEIGHT + 0.45, STONE, "wall")
    m.part(-8.6, -14.32, HEIGHT, 32.34, 4.14, 0.37, TRIM, "roof")
    for k in range(20):
        x, d = canopy(k + 0.5)
        m.part(x, d, HEIGHT, 1.008, 4.14, 0.37, TRIM, "roof", (k + 0.5) / 20 * pi / 2)
    return m
