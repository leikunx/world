"""088. Local +Y points towards Ziqiang Avenue. Z is the height.

The completion notice gives length and headroom. Widths, tile sizes, the
elliptical perspective fit and the lamp spacing are estimates from Y21-76-4
and Y19-38-4. The archive preserves the uncoloured structural members.
"""

from math import pi, cos, sin, tan, sqrt
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, export, reset, write

length = 150.0
crown = 7.0
radius = 4.65
spring = crown - radius
span = 24
reset("088")


# The apothem is the clear radius. The centre edge of the two highest
# panels meets the crown at exactly seven metres above the wearing course.
def lining(name, inner, thickness, y, depth, finish, n=span):
    pitch = pi / n
    r = inner + thickness / 2
    w = 2 * (inner + thickness) * tan(pitch / 2)
    for i in range(n):
        phi = (i + 0.5) * pitch
        box(
            name,
            r * cos(phi),
            y,
            spring + r * sin(phi),
            w,
            depth,
            thickness,
            finish,
            slope=phi + pi / 2,
        )


# Raise the wearing course slightly above the separate ground mesh.
base = 0.036
spring += base
# Maintain a precisely measured crown at the joint of the two central panels.
lining("拱顶", radius * cos(pi / (2 * span)), 0.25, 0, length, "vault")
box("路面", 0, 0, base / 2, 9.3, length, base, "deck")
box("中线", 0, 0, base + 0.003, 0.1, length, 0.006, "stripe")
for side in (-1, 1):
    box(
        "贴砖矮墙",
        side * (radius + 0.116),
        0,
        spring / 2,
        0.25,
        length,
        spring,
        "tiles",
    )
    box("人行缘带", side * 3.99, 0, 0.098, 1.30, length, 0.196, "stone")
    box("侧石", side * 3.365, 0, 0.102, 0.13, length, 0.204, "edge")
    for z, thick, height, finish in [
        (4.165, 0.177, 0.14, "frame"),
        (4.093, 0.186, 0.057, "lamp"),
    ]:
        x = sqrt(radius**2 - (z - spring) ** 2) - 0.101
        box("灯带", side * x, 0, z, thick, length - 0.78, height, finish)
    for mouth in (-1, 1):
        box(
            "门洞侧壁",
            side * 5.47,
            mouth * 74.58,
            spring / 2,
            1.64,
            1.11,
            spring,
            "stucco",
        )
        box("石砌挡墙", side * 7.35, mouth * 74.77, 3.75, 2.34, 0.64, 7.5, "ashlar")
        box("墙顶压石", side * 7.35, mouth * 74.77, 7.52, 2.45, 0.79, 0.17, "capping")

for mouth in (-1, 1):
    lining("外圈", radius + 0.011, 1.57, mouth * 74.64, 1, "stucco")
    lining("内圈", radius + 0.004, 0.21, mouth * 75.113, 0.11, "trim")
    # Transverse approach markings outside the road tunnel.
    for j in range(9):
        box(
            "减速标线",
            0,
            mouth * (75.85 + j * 0.68),
            0.012,
            6.54,
            0.135,
            0.024,
            "stripe",
        )
parts = export("088")
write(
    "tunnel.json",
    {"length": length, "clear": crown, "radius": radius, "base": base, "parts": parts},
)
