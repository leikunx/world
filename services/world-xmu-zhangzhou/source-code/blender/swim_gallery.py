"""028. Outdoor pool stand between the pools and Zhishan Avenue.
Retain the anchor of swimming-1. The competition side faces -Y.
EW49-23: ochre blind base, ten bright tiers, a curved back wall and
a central canopy. EW89-24 confirms the high windows and railing.
The adjacent service room, rear and heights are estimates from M.
"""

import sys
from pathlib import Path
from math import hypot, sin, pi, atan2

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import reset, export, box, write

reset("028")
half = hypot(37.5, 1.5)
breakpoint = -12.9
span = half - breakpoint
center = (half + breakpoint) * 0.5
base = 4.23
rise = 0.31
tread = 0.88
front = 5.31
rows = 10
high = base + (rows - 1) * rise
box("黄砖基座", 0, 0, base / 2, 2 * half, 12.8, base, "sandbrick")
box("水泥压顶", 0, 0, base - 0.085, 2 * half + 0.09, 12.87, 0.17, "stone")
box("勒脚", 0, 0, 0.17, 2 * half + 0.08, 12.91, 0.34, "border")
for i in range(1, rows):
    level = rise * i
    y = -front + (i - 0.5) * tread
    box("看台踏面", center, y, base + level / 2, span, tread, level, "stone")
    box(
        "踏面前缘",
        center,
        y - tread / 2,
        base + level - 0.048,
        span + 0.02,
        0.054,
        0.096,
        "stucco",
    )
    if i % 2:
        box("中轴过道", center, y, base + level + 0.013, 2.99, tread, 0.026, "trim", 1)
last = (rows - 1) * tread - front
box(
    "后排步道",
    center,
    (6.4 + last) / 2,
    (base + high) / 2,
    span,
    6.4 - last,
    high - base,
    "stone",
)


# The upper edge is lower at each end. It is not a pitched tiled roof.
def coping(x):
    return high + 0.49 + 1.24 * sin(pi * (x - breakpoint) / span)


for i in range(18):
    x = breakpoint + span * i / 18
    w = span / 18
    a, b = coping(x), coping(x + w)
    box(
        "看台背墙",
        x + w / 2,
        5.97,
        (high + min(a, b)) / 2,
        w,
        0.41,
        min(a, b) - high,
        "sandbrick",
    )
    box(
        "背墙灰边",
        x + w / 2,
        5.97,
        (a + b) / 2,
        hypot(w, b - a) + 0.015,
        0.57,
        0.24,
        "trim",
        angle=0,
        slope=atan2(b - a, w),
    )
for sign in [-1, 1]:
    # Three high window strips on each side of the recessed entry.
    for k in range(3):
        x = center + sign * (7.57 + k * 6.8)
        box("高窗", x, -6.421, 2.76, 5.23, 0.063, 0.75, "aqua")
        for m in range(7):
            box("窗格", x + (m - 3) * 0.868, -6.471, 2.76, 0.041, 0.05, 0.81, "trim", 1)
        for y in (2.39, 3.13):
            box("窗缘", x, -6.467, y, 5.27, 0.064, 0.067, "stucco")
    box(
        "看台端墙",
        center + sign * (span / 2 - 0.11),
        0.61,
        high / 2,
        0.21,
        10.53,
        high,
        "sandbrick",
    )
    for i in range(2):
        box(
            "端部补窗",
            center + sign * (span / 2 + 0.011),
            1.29 + i * 2.7,
            2.72,
            0.06,
            2.21,
            0.68,
            "aqua",
        )
for i in range(31):
    box(
        "栏杆立柱",
        breakpoint + 0.15 + (span - 0.3) * i / 30,
        -6.036,
        base + 0.54,
        0.059,
        0.073,
        1.08,
        "steel",
        1,
    )
for h in [0.13, 0.58, 1.05]:
    box("看台横杆", center, -6.036, base + h, span, 0.072, 0.062, "steel")
# Service rooms occupy the remaining width of the wing. The public
# approach is a recessed doorway. Both entrances are closed in game.
width = half + breakpoint
u = breakpoint - width / 2
box("配房", u, 0, base + 1.132, width, 12.8, 2.264, "sandbrick")
box("配房压顶", u, 0, base + 2.36, width + 0.08, 12.84, 0.192, "stone")
for i in range(4):
    box("配房窗", u + (i - 1.5) * 5.31, -6.421, 2.41, 3.9, 0.064, 1.09, "glass")
box("浅色山侧线脚", u, 6.44, 4.28, width, 0.09, 0.22, "stucco")
for x, sign in [(center, -1), (u, 1)]:
    box("玻璃门", x, sign * 6.425, 1.69, 6.26, 0.12, 3.38, "darkpane")
    for k in range(-4, 5):
        box("门梃", x + k * 0.765, sign * 6.51, 1.69, 0.081, 0.093, 3.38, "steel", 1)
    box("上亮", x, sign * 6.51, 2.76, 6.16, 0.075, 0.105, "trim")
    box("入口遮檐", x, sign * 7.39, 3.56, 7.24, 2.18, 0.24, "canopy")
    box("小檐边", x, sign * 8.48, 3.49, 7.28, 0.08, 0.25, "trim")
for i in range(16):
    box(
        "后墙通风口",
        center + (i - 7.5) * 3.01,
        6.42,
        2.89,
        2.1,
        0.066,
        0.54,
        "darkpane",
    )
for sign in [-1, 1]:
    box("外门檐口立面", u + sign * 4.01, 6.44, 1.737, 0.42, 0.17, 3.474, "paver")
parts = export("028")
write(
    "swim-gallery.json",
    dict(
        base=base,
        rise=rise,
        front=front,
        rows=rows,
        tread=tread,
        split=breakpoint,
        center=center,
        annex=u,
        annexTop=base + 2.456,
        parts=parts,
    ),
)
