"""027. EW78-05, EW49-15, F22 and M. White model, in metres.
The roof curves *across* the playing floor. Eight inclined supports
are visible along the court side. Repeat on the unconfirmed back.
"""

from math import atan2, hypot, pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, export, reset, write

reset("027")
length = hypot(86, 2)
width = 51.6
end = length / 2
half = width / 2
span = end + 3.52
shoe = half + 2.94
crown = shoe + 1.29
stations = [round((k / 7 - 0.5) * (length - 4.18), 5) for k in range(8)]
# Distances are inferred from the illustrated plan and foreshortened
# views, not surveyed. The roof runs down to the end by the pools.
knots = [
    (-31.51, 14.37, 0.34),
    (-9.45, 17.69, 0),
    (11.85, 16.87, 0),
    (31.51, 18.63, 0.141),
]


def section(z):
    for (a, h, u), (b, g, v) in zip(knots, knots[1:]):
        if z <= b + 0.00001:
            t = (z - a) / (b - a)
            return (
                h
                + (g - h) * (3 - 2 * t) * t * t
                + (b - a) * t * (t - 1) * (u * (t - 1) + v * t)
            )
    raise ValueError(z)


deck = [
    (round(i * 31.51 / 16, 5), round(section(i * 31.51 / 16), 5))
    for i in range(-16, 17)
]
for (a, h), (b, k) in zip(deck, deck[1:]):
    z = (a + b) / 2
    slope = atan2(k - h, b - a)
    d = hypot(b - a, k - h)
    box(
        "横向金属屋盖",
        0,
        -z,
        (k + h) / 2,
        d + 0.01,
        2 * span,
        0.61,
        "roof",
        angle=-pi / 2,
        slope=slope,
    )
    for s in [-1, 1]:
        box(
            "波形檐边",
            s * span,
            -z,
            (k + h) / 2 - 0.34,
            d + 0.05,
            0.38,
            1.37,
            angle=-pi / 2,
            slope=slope,
        )
box("内场", 0, 0, 6.94, length - 3.8, width - 5.1, 13.88, "shadow")
for s in [-1, 1]:
    box("直檐", 0, -s * 31.51, section(s * 31.51) - 0.34, 2 * span, 0.38, 1.37)
    box("底层玻璃", 0, -s * (half - 0.12), 2.75, length, 0.5, 5.5, "glass")
    for x in stations:
        high = section(s * crown) - 0.32
        box("柱脚", x, -s * shoe, 0.23, 0.85, 0.85, 0.46, "stone")
        box(
            "外倾圆柱",
            x,
            -s * (shoe + crown) / 2,
            (high + 0.38) / 2,
            0.63,
            0.63,
            hypot(high - 0.38, crown - shoe),
            "roundalloy",
            angle=-s * pi / 2,
            slope=-atan2(crown - shoe, high - 0.38),
        )
        box("内框", x, -s * (half + 0.9), 6.1, 0.59, 0.61, 12.2)
    for level in [5.54, 8.71, 12.01]:
        box("横梁", 0, -s * (half + 0.88), level, length + 0.17, 1.54, 0.39)
    for i in range(9):
        box("百叶", 0, -s * (half + 0.9), 5.94 + i * 0.684, length, 0.72, 0.235, "trim")
    box("短面下部", s * (end - 1.06), 0, 3.1, 2.12, width, 6.2, "brick")
    box("短面上部", s * (end - 0.63), 0, 9.8, 1.26, width - 1.1, 7.2)
    box("入口", s * (end + 0.15), 0, 2.14, 0.34, 13.41, 4.28, "glass")
    box("入口平台", s * (end + 2.44), 0, 5.97, 5.1, 22.58, 0.5)
    box("平台矮墙", s * (end + 4.68), 0, 6.24, 0.43, 22.67, 1.57, "brick")
    for at in [-8.39, 7.85]:
        box("廊柱", s * (end + 3.71), s * at, 2.92, 0.88, 0.69, 5.84, "brick")
    if s == 1:
        for i in range(2):
            for k in range(18):
                h = 6.21 - i * 3.105 - k * 0.1725
                box(
                    "外梯",
                    end + 2.89,
                    12.12 + i * 6.97 + (k + 0.5) * 5.44 / 18,
                    h / 2,
                    3.71,
                    5.44 / 18,
                    h,
                    "stone",
                )
            if i == 0:
                box("转台", end + 2.89, 18.325, 1.5525, 3.7, 1.53, 3.105, "stone")
    else:
        box("短墙中央", -end - 0.36, 0, 11.15, 0.83, 13.6, 9.63)
        for j in [-1, 1]:
            box(
                "外展红墙",
                -end - 1.8,
                j * 18.35,
                3.05,
                0.54,
                14.9,
                6.10,
                "brick",
                angle=j * 0.28,
            )
export("027")
write(
    "sports-hall.json",
    dict(
        length=length,
        width=width,
        span=span,
        shoe=shoe,
        crown=crown,
        stations=stations,
        profile=deck,
        tops=[round(section(s * crown) - 0.32, 4) for s in (-1, 1)],
    ),
)
