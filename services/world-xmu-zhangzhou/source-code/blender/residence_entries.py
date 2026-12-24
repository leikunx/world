"""Residential entrances and Lingyun roof. Local X right, -Y outside, Z up.

The end wall is y=0. Pitch, tread sizes and side-return lengths are estimates.
Use the same saved solids for the Three.js instances and the contact schedule.
"""

from pathlib import Path
import sys
from math import pi, sin, cos, atan2, hypot

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write


def arch(x, y, z, r, depth, width, field="stucco", count=12):
    for i in range(count):
        a, b = pi * i / count, pi * (i + 1) / count
        u, v = r * (cos(b) - cos(a)), r * (sin(b) - sin(a))
        box(
            "拱线",
            x + r * cos(a) + u / 2,
            y,
            z + r * sin(a) + v / 2,
            hypot(u, v) + width * 0.18,
            depth,
            width,
            field,
            0,
            slope=atan2(v, u),
        )


def header(code, stairs, width, face, edge):
    """A set-back glass screen and a projecting, open-sided canopy."""
    reset(code)
    red = code == "037"
    pale = code == "040"
    glass_sign = pale or code == "046"
    floor = stairs * 0.145
    w = width
    # The last riser meets the landing. Closed doors are the boundary of play.
    box("平台", 0, -1.32, floor / 2, w, 2.64, floor, "paver")
    for i in range(1, stairs):
        z = floor - 0.145 * i
        box("踏步", 0, -2.64 - (i - 0.5) * 0.342, z / 2, w - 0.72, 0.342, z, "paver")
    box("横额", 0, -0.205, floor + 3.177, w, 0.47, 0.896, face)
    box("雨篷底板", 0, -1.318, floor + 3.661, w + 0.48, 2.735, 0.19, "soffit")
    box("檐口", 0, -2.642, floor + 3.795, w + 0.55, 0.195, 0.312, edge)
    box("瓦顶", 0, -1.226, floor + 3.889, w + 0.42, 2.668, 0.097, "tiles" if pale else "roof")
    if pale:
        box("正面檐口", 0, -2.665, floor + 3.875, w + 0.58, 0.235, 0.335, "stucco")
    # Timber/metal frames are distinct solids so oblique views keep the reveal.
    for s in [-1, 1]:
        box("门侧墙", s * (w / 2 - 0.301), -0.248, floor + 1.445, 0.602, 0.496, 2.89, face)
        box("主玻璃", s * 1.06, -0.18, floor + 1.411, 2.122, 0.251, 2.811, "glass")
        box("竖框", s * 1.086, -0.334, floor + 1.435, 0.079, 0.119, 2.861, "shadow", 1)
        box("横档", s * 1.06, -0.336, floor + 2.137, 2.126, 0.098, 0.095, "steel", 1)
        box("玻璃门把手", s * 0.162, -0.429, floor + 1.121, 0.048, 0.081, 0.665, "trim", 2)
        span = w / 2 - 0.604 - 2.102
        box("侧透窗", s * (2.102 + span / 2), -0.181, floor + 1.372, span, 0.269, 2.716, "glass")
        box("侧窗腰档", s * (2.102 + span / 2), -0.336, floor + 1.092, span, 0.114, 0.116, "shadow")
        box(
            "窗槛",
            s * (2.102 + span / 2),
            -0.335,
            floor + 0.225,
            span,
            0.19,
            0.422,
            "shadow" if glass_sign else face,
        )
        box("承檐方柱", s * 2.434, -2.079, floor + 1.788, 0.43, 0.43, 3.576, "pilaster")
        box("浅色柱脚", s * 2.434, -2.079, floor + 0.123, 0.465, 0.465, 0.246, "stone")
        if code in ("039", "040", "041", "042", "046"):
            box("柱前红联", s * 2.434, -2.31, floor + 1.775, 0.32, 0.035, 2.77, "couplet", 1)
        box("筒灯", s * 1.75, -1.19, floor + 3.541, 0.306, 0.306, 0.055, "bulb", 1)
        # Low brick plinth and white screens flank each entry.
        end = w / 2 + 2.255
        box("翼墙下槛", s * end, -0.381, (floor + 0.774) / 2, 4.51, 0.627, floor + 0.774, "brick")
        box("翼墙窗框", s * end, -0.239, floor + 1.756, 4.51, 0.312, 2.01, "glass")
        for n in range(7):
            box("格栅", s * end, -0.591, floor + 0.856 + n * 0.296, 4.51, 0.195, 0.088, "stucco", 1)
        for n in range(4):
            box("窗梃", s * (w / 2 + n * 1.503), -0.53, floor + 1.775, 0.13, 0.321, 2.154, "stucco")
        box("翼墙平檐", s * end, -0.406, floor + 2.971, 4.57, 1.173, 0.233, "stucco")
        box(
            "踏步侧墙",
            s * (w / 2 - 0.182),
            -2.64 - (stairs - 1) * 0.171,
            (floor + 0.212) * 0.5,
            0.365,
            0.342 * (stairs - 1) + 0.28,
            floor + 0.212,
            "brick",
        )
        box(
            "压顶",
            s * (w / 2 - 0.182),
            -2.64 - (stairs - 1) * 0.171,
            floor + 0.236,
            0.392,
            0.342 * (stairs - 1) + 0.281,
            0.077,
            "stone",
        )
    box("门中缝", 0, -0.34, floor + 1.42, 0.069, 0.122, 2.834, "steel")
    if glass_sign:
        box("上亮窗", 0, -0.465, floor + 2.83, 4.273, 0.117, 1.302, "glass")
        box("上亮窗框", 0, -0.559, floor + 2.167, 4.37, 0.105, 0.086, "shadow")
    if red:
        # The front risers read as brick on J23-16, with a lighter edge.
        for i in range(stairs):
            box(
                "红色踢面",
                0,
                -2.644 - i * 0.342,
                floor - (i + 0.545) * 0.145,
                w - 0.747,
                0.007,
                0.114,
                "brick",
                1,
            )
    return export(code)


def south_arch():
    reset("047")
    box("花岗岩地坪", 0, -0.813, 0.079, 10.3, 1.626, 0.158, "paver")
    box("青灰砖门楣", 0, -0.235, 4.864, 9.82, 0.474, 2.13, "ashlar")
    box("青灰砖山花", 0, -0.235, 5.982, 6.94, 0.474, 0.882, "ashlar")
    for i in range(8):
        box("叠级山花", 0, -0.235, 6.46 + i * 0.1, 6.26 - i * 0.772, 0.474, 0.111, "ashlar", 1)
    box("双扇门", 0, -0.361, 1.894, 3.72, 0.412, 3.596, "glass")
    box("门中缝", 0, -0.601, 1.781, 0.085, 0.091, 3.23, "steel")
    box("门楣横梁", 0, -0.599, 2.435, 3.68, 0.104, 0.107, "steel")
    box("门上砖面", 0, -0.305, 3.887, 4.29, 0.45, 1.073, "brick")
    for s in [-1, 1]:
        box("门柱", s * 2.14, -0.318, 2.156, 0.704, 0.636, 4.312, "brick")
        box("侧拱间墙", s * 4.564, -0.268, 2.12, 0.702, 0.536, 4.24, "ashlar")
        box("侧窗", s * 3.36, -0.291, 1.452, 1.754, 0.494, 2.72, "glass")
        box("侧拱上砖墙", s * 3.36, -0.318, 3.411, 1.754, 0.636, 1.483, "brick")
        box("侧窗腰线", s * 3.36, -0.613, 1.982, 1.754, 0.139, 0.095, "steel", 1)
        for i in range(-3, 4):
            box("侧窗格栅", s * 3.36 + i * 0.212, -0.561, 1.159, 0.034, 0.068, 1.952, "trim", 1)
        box("侧窗白拱脚", s * 3.36, -0.706, 2.02, 2.143, 0.175, 0.126, "stucco")
        box("红联", s * 2.14, -0.667, 1.787, 0.38, 0.071, 2.91, "couplet", 1)
        box("山墙压顶", s * 1.644, -0.314, 6.843, 3.426, 0.659, 0.167, "stucco", slope=-s * 0.24)
        box("侧檐", s * 4.186, -0.352, 6.031, 1.84, 0.758, 0.208, "stucco")
        arch(s * 3.36, -0.716, 1.951, 0.934, 0.187, 0.146)
    arch(0, -0.72, 2.396, 1.868, 0.224, 0.161)
    return export("047")


def crown():
    # J23-32. The gable roof is an open truss, with the ridge running
    # along the long axis of the tower. Each bracket stands on the deck.
    reset("038")
    box("屋顶平台", 0, 0, 0.162, 26.72, 17.62, 0.324, "stucco")
    box("中央横梁", 0, 0, 5.593, 27.42, 0.94, 0.692, "stone")
    for s in [-1, 1]:
        box("边梁", 0, s * 8.369, 1.398, 26.63, 0.46, 0.29, "stucco")
        box("纵向拉杆", 0, s * 4.461, 3.557, 26.83, 0.22, 0.269, "trim")
        for i in range(-5, 6):
            x = i * 2.565
            box("短柱", x, s * 8.369, 0.866, 0.348, 0.477, 1.131, "stucco")
            # A sloped beam in the depth plane is a long local X block,
            # turned about Z. Re-import of the GLB checks its extent.
            box(
                "斜格架",
                x,
                s * 4.224,
                3.526,
                9.444,
                0.379,
                0.492,
                "stucco",
                angle=pi / 2,
                slope=-s * 0.461,
            )
            if i % 5 == 0:
                box("脊柱", x, s * 0.242, 2.842, 0.565, 0.456, 5.086, "stone")
    return export("038")


if __name__ == "__main__":
    groups = {
        "037": header("037", 5, 9.32, "ochre", "soffit"),
        "039": header("039", 6, 9.78, "ochre", "stucco"),
        "040": header("040", 7, 7.08, "stucco", "roof"),
        "041": header("041", 4, 9.34, "ochre", "stucco"),
        "042": header("042", 4, 9.52, "ochre", "stucco"),
        "046": header("046", 2, 8.84, "ochre", "pine"),
        "047": south_arch(),
        "038": crown(),
    }
    write("entrances.json", groups)
