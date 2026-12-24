"""Metre-scale joinery. Local u goes right, v goes in, h goes up.

A frame transforms both faces together so that recessed sashes, projecting
sills and grilles stay on the correct side of the wall when it turns.
"""

from math import cos, sin, tau

from mathutils import Vector

STONE = "eadec4"
SHADE = "8d8376"
LIP = "f4efdc"
IRON = "383735"
GLASS = "426074"
CEDAR = "7b3327"


class Face:
    def __init__(self, m, x=0, d=0, angle=0):
        self.m, self.x, self.d, self.angle = m, x, d, angle
        self.c, self.s = cos(angle), sin(angle)

    def at(self, u, v):
        return self.x + self.c * u - self.s * v, self.d + self.s * u + self.c * v

    def point(self, u, v, h):
        return (*self.at(u, v), h)

    def block(self, x, d, h, w, b, t, colour, rot=0, sides=0, tilt=0):
        self.m.part(
            *self.at(x, d),
            h + t / 2,
            w,
            b,
            t,
            colour,
            "",
            self.angle + rot,
            sides,
            tilt,
        )

    def strip(self, a, b, width, colour, sides=5):
        # Polygonal rod with a constant cross section perpendicular to AB.
        a, b = Vector(self.point(*a)), Vector(self.point(*b))
        tangent = (b - a).normalized()
        normal = tangent.orthogonal().normalized()
        half = width / 2
        right = tangent.cross(normal)
        offsets = [
            half * (cos(tau * i / sides) * normal + sin(tau * i / sides) * right)
            for i in range(sides)
        ]
        self.m.layers[self.m.section].loft(
            [[p + r for r in offsets] for p in (a, b)], colour
        )

    def plate(self, outline, d, b, colour):
        self.m.layers[self.m.section].loft(
            [[self.point(x, v, h) for x, h in outline] for v in (d - b / 2, d + b / 2)],
            colour,
        )

    def ring(
        self, u, d, h, rx, rz, width, thick, colour, n=24, begin=0, end=tau, phase=0
    ):
        points = []
        for i in range(n + 1):
            a = begin + (end - begin) * i / n + phase
            points.append(
                [
                    self.point(u + (rx + w) * cos(a), d + t, h + (rz + w) * sin(a))
                    for w, t in [
                        (-width / 2, -thick / 2),
                        (width / 2, -thick / 2),
                        (width / 2, thick / 2),
                        (-width / 2, thick / 2),
                    ]
                ]
            )
        self.m.layers[self.m.section].loft(points, colour)

    def disc(self, x, d, h, r, colour, n=32, ry=None, phase=0):
        self.plate(
            [
                (
                    x + r * cos(tau * i / n + phase),
                    h + (ry or r) * sin(tau * i / n + phase),
                )
                for i in range(n)
            ],
            d,
            0.055,
            colour,
        )

    def window(
        self, x, h, w, t, *, d=0, wood=CEDAR, glass="354348", cols=3, rows=3, trim=True
    ):
        # Trim projects 14 cm farther than the glazing, yielding a real reveal.
        def rect(cx, cz, width, height, depth, material, front):
            self.block(x + cx, d - front, cz + h, width, depth, height, material)

        rect(0, 0, w + 0.095, t + 0.07, 0.075, "50433a", 0.04)
        rect(0, 0, w, t, 0.032, glass, 0.083)
        for i in range(cols + 1):
            edge = i in (0, cols)
            rect(
                w * (i / cols - 0.5),
                0,
                0.082 if edge else 0.047,
                t + 0.04,
                0.067,
                wood,
                0.116,
            )
        for i in range(rows + 1):
            edge = i in (0, rows)
            rect(
                0,
                t * (i / rows - 0.5),
                w + 0.048,
                0.092 if edge else 0.043,
                0.061,
                wood,
                0.124,
            )
        if trim:
            rect(0, -t / 2 - 0.18, w + 0.4, 0.065, 0.17, SHADE, 0.081)
            rect(0, -t / 2 - 0.087, w + 0.445, 0.14, 0.27, STONE, 0.12)
            rect(0, t / 2 + 0.104, w + 0.38, 0.157, 0.237, STONE, 0.1)
            rect(0, t / 2 + 0.222, w + 0.54, 0.085, 0.263, LIP, 0.128)
            for s in [-1, 1]:
                rect(s * (w / 2 + 0.109), 0, 0.127, t + 0.085, 0.165, STONE, 0.095)

    def open_pair(self, x, h, w, t, *, outer=False):
        # Leaves fold against the returns out of the clear width.
        for side in [-1, 1]:
            u = x + side * (w / 2 + 0.025)
            v = (-1 if outer else 1) * w * 0.23
            self.block(u, v, h + t / 2, 0.063, w * 0.48, t, "52241d")
            for a in (0.23, 0.7):
                self.block(
                    u - side * 0.038,
                    v,
                    h + t * a,
                    0.03,
                    w * 0.36,
                    t * (0.32 if a < 0.3 else 0.46),
                    "873e29",
                )
            self.block(
                u - side * 0.074, 1.64 * v, h + t * 0.43, 0.05, 0.063, 0.34, "d5a24c"
            )
        self.block(x, 0, h + 0.014, w, 0.48, 0.03, "aca298")
