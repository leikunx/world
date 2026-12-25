"""083. EW77-19 and VR4 replace the small outer paving medallions
with two clusters of circular tree wells. P locates the square.
Band widths, lamp heights and offsets are proportional estimates.
"""

from pathlib import Path
import sys
from math import sin, cos, pi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import reset, box, export, write

reset("083")
# Horizontal calibrated radii; foreshortening is not a second observation.
ratio = 0.894
bands = [
    (6.05, 6.88),
    (8.62, 9.84),
    (11.97, 13.44),
    (16.03, 17.89),
    (21.1, 23.57),
    (27.32, 30.45),
]
beds = [
    (-11.62, -18.92, 1.82, 8.5),
    (-16.41, -10.47, 1.49, 13.24),
    (-6.56, -12.26, 1.46, 14.73),
    (10.48, 12.68, 1.55, 12.63),
    (15.66, 16.84, 2.16, 10.33),
    (6.22, 18.89, 1.51, 11.94),
]
lamps = [
    (-21.1, 16.56, 9.1),
    (-6.26, 26.04, 9.1),
    (20.58, -20.03, 6.93),
    (25.31, -16.12, 6.93),
]
# The ring surfaces are horizontal, no step is implied by the finish.
for i, r in enumerate(reversed([6.05] + [r for band in bands for r in band][1:])):
    h = 0.014 + i * 0.0004
    box(
        "弧带",
        0,
        0,
        h / 2,
        r * 2,
        r * 2 * ratio,
        h,
        "roundstone" if i % 2 == 1 else "rounddark",
    )
for x, z, r, top in beds:
    box("种植池浅色缘石", x, -z, 0.167, 2 * r, 2 * r, 0.334, "roundgranite")
    box("树池地被", x, -z, 0.304, 2 * r - 0.412, 2 * r - 0.412, 0.116, "roundgreen")
    box("主干示意", x, -z, top * 0.5, 0.373, 0.373, top, "roundwood")
for x, z, h in lamps:
    box("浅色高杆", x, -z, h * 0.5, 0.162, 0.162, h, "roundtrim")
    for i in range(3):
        t = i * 2 * pi / 3
        box(
            "灯臂",
            x + 0.764 * cos(t),
            -z + 0.764 * sin(t),
            h - 0.15,
            1.79,
            0.082,
            0.086,
            "trim",
            angle=t,
            slope=0.394,
        )
        box(
            "灯具",
            x + 1.593 * cos(t),
            -z + 1.593 * sin(t),
            h + 0.16,
            0.58,
            0.351,
            0.132,
            "canopy",
            angle=t,
        )

pieces = export("083")
assert len(pieces["roundgranite0"]) == 6 and len(pieces["canopy0"]) == 12
write(
    "nanqiang-square.json",
    dict(origin=[844.2, -129.8], ratio=ratio, beds=beds, bands=bands, lamps=lamps),
)
