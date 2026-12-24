"""Blender sources for 093, 049 and the external gate module of 048.
Z up; the balcony elevation and the public side of the wall face -Y.
The new apartment tower is a prototype, not an assignment of a street number.
"""

from pathlib import Path
from math import pi, cos, sin, atan2, hypot
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write


def tower():
    reset("093")
    floors, pitch = 16, 3.08
    h = floors * pitch
    # Two staircase bays under separate shallow open gables (EW2-03).
    box("主体", 0, 0, h / 2, 46, 11.64, h, "stucco")
    for sign in (-1, 1):
        box("短墙", sign * 22.81, 0, h * 0.5, 0.46, 12.1, h, "stucco")
        box("梯间竖窗", sign * 23.06, -1.46, h * 0.49, 0.055, 0.96, h * 0.942, "glass")
        x = sign * 11.26
        box("屋顶平台", x, 0, h + 0.151, 22.64, 12, 0.302, "stucco")
        for side in (-1, 1):
            box("矮女儿墙", x, side * 5.9, h + 0.69, 22.58, 0.22, 0.88, "stucco")
            for k in range(-2, 3):
                box(
                    "透空屋架",
                    x + k * 4.52,
                    side * 4.6,
                    h + 1.42,
                    0.52,
                    0.68,
                    2.4,
                    "stucco",
                )
            box("檐下拉梁", x, side * 4.6, h + 2.57, 19.19, 0.67, 0.41, "stucco")
            # Ridge runs along the long side of the building.
            roof_w = 5.78
            box(
                "灰色薄屋面",
                x,
                side * roof_w / 2,
                h + 3.485,
                hypot(roof_w, 1.62),
                19.94,
                0.245,
                "roof",
                angle=pi / 2,
                slope=-side * atan2(1.62, roof_w),
            )
            for j in (-1, 1):
                box(
                    "山面斜梁",
                    x + j * 9.58,
                    side * roof_w / 2,
                    h + 3.27,
                    hypot(roof_w, 1.62),
                    0.34,
                    0.4,
                    "stucco",
                    angle=pi / 2,
                    slope=-side * atan2(1.62, roof_w),
                )
        for k in [-1, 1]:
            box("封端竖墙", x + 9.58 * k, 0, h + 2.25, 0.48, 0.48, 4.25, "stucco")
    for s in (-1, 1):
        for k in [-15.5, -8.88, 8.88, 15.5]:
            box("阳台背衬", k, s * 6.29, h / 2, 4.87, 0.98, h, "stone")
            for side in (-1, 1):
                box(
                    "阳台实墙",
                    k + 2.335 * side,
                    s * 6.58,
                    h / 2,
                    0.22,
                    1.57,
                    h,
                    "stucco",
                )
        for k in [-21, -18.62, -5, -2.15, 2.15, 5, 18.62, 21]:
            box("窗下格栅", k, s * 5.984, h / 2, 2.13, 0.37, h, "shadow")
    # Each level of the near model uses precisely the same transformation
    # list. Verify the transform round trip before folding the repeated rows.
    for n in range(floors):
        z = n * pitch
        for s in (-1, 1):
            for k in [-15.5, -8.88, 8.88, 15.5]:
                box("内退阳台", k, s * 6.82, z + 1.84, 4.48, 0.11, 2.16, "glass", 1)
                box("边梁", k, s * 7.077, z + 0.41, 4.79, 0.75, 0.82, "stucco", 1)
                for j in range(1, 6):
                    box(
                        "格网横档",
                        k,
                        s * 7.33,
                        z + 0.75 + 0.377 * j,
                        4.46,
                        0.047,
                        0.031,
                        "steel",
                        2,
                    )
                for j in range(-4, 5):
                    box(
                        "格网立档",
                        k + j * 0.476,
                        s * 7.312,
                        z + 1.95,
                        0.031,
                        0.035,
                        2.248,
                        "steel",
                        2,
                    )
            for k in [-21, -18.62, -5, -2.15, 2.15, 5, 18.62, 21]:
                box("深窗", k, s * 6.22, z + 2.01, 2.08, 0.24, 1.987, "glass", 1)
                box(
                    "白色窗挑板",
                    k,
                    s * 6.193,
                    z + 0.973,
                    2.23,
                    0.61,
                    0.142,
                    "stucco",
                    1,
                )
                box("白色窗框", k, s * 6.39, z + 2.012, 0.069, 0.086, 2.01, "trim", 2)
            box("楼板腰线", 0, s * 5.844, z + 0.059, 46, 0.062, 0.118, "trim", 1)
            box("楼梯转折", 22.98 * s, -1.47, z + 0.32, 0.22, 2.65, 0.63, "stucco", 1)
    data = export("093")
    shell = {}
    level = {}
    for key, values in data.items():
        if key[-1] == "0":
            shell[key] = values
            continue
        assert len(values) % floors == 0
        nn = len(values) // floors
        level[key] = values[:nn]
        for n in range(floors):
            for actual, ref in zip(values[n * nn : n * nn + nn], level[key]):
                assert all(
                    abs(v - a - (pitch * n if i == 1 else 0)) < 0.00011
                    for i, (v, a) in enumerate(zip(actual, ref))
                )
    write("qunxian.json", {"shell": shell})
    write("qunxian-level.json", {"level": level, "floors": floors, "pitch": pitch})


def pavilion():
    reset("049")
    # J25-02. A circular timber apron, a clear central floor and two
    # open bays. Six equally spaced posts sit on a common low platform.
    box("圆台", 0, 0, 0.084, 9.89, 9.89, 0.168, "rounddeck")
    for i in range(6):
        theta = i * pi / 3
        u, v = -sin(theta), cos(theta)
        box("原木柱", 2.57 * u, 2.57 * v, 1.732, 0.265, 0.265, 3.128, "roundwood")
        box("柱脚", 2.57 * u, 2.57 * v, 0.349, 0.397, 0.397, 0.362, "roundstone")
        a = theta + pi / 6

        def edge(label, dist, h, length, depth, height, material, x=0):
            box(
                label,
                x * cos(a) - dist * sin(a),
                x * sin(a) + dist * cos(a),
                h,
                length,
                depth,
                height,
                material,
                angle=a,
            )

        edge("檐下梁", 2.48, 3.077, 2.94, 0.22, 0.378, "timber")
        edge("外沿", 2.97, 3.27, 3.491, 0.12, 0.194, "bench")
        box(
            "坡脊",
            u * 1.72,
            v * 1.72,
            4.105,
            hypot(3.445, 1.658),
            0.087,
            0.109,
            "bench",
            angle=theta + pi / 2,
            slope=-atan2(1.658, 3.445),
        )
        if i not in (1, 4):
            edge("座面", 2.14, 0.68, 2.31, 0.51, 0.155, "bench")
            edge("靠背", 2.363, 0.993, 2.32, 0.124, 0.471, "timber")
            for k in [-0.96, 0.96]:
                edge("凳脚", 2.14, 0.403, 0.15, 0.36, 0.47, "roundwood", k)
    box("橘瓦六角攒尖", 0, 0, 4.078, 5.972, 6.896, 1.704, "hexroof")
    box("宝顶", 0, 0, 4.988, 0.14, 0.14, 0.51, "roundwood")
    write("jingxian-gazebo.json", export("049"))


def gate():
    reset("048")
    # EW17-22/23. Recessed sentry window, rounded pencil posts and
    # narrow bars in the folded steel boundary. No interior or people.
    box("门岗矮墙", -4.52, 0, 1.375, 2.92, 0.56, 2.75, "stucco")
    box("岗亭窗", -4.52, -0.293, 1.37, 1.54, 0.065, 1.39, "glass")
    for side in (-1, 1):
        box("拱脚", -4.52 + 0.79 * side, -0.343, 1.104, 0.133, 0.092, 0.966, "clay")
    for n in range(14):
        a = (n + 0.5) * pi / 14
        box(
            "外窗半圆拱",
            -4.52 + 0.791 * cos(a),
            -0.353,
            1.581 + 0.636 * sin(a),
            0.206,
            0.106,
            0.129,
            "clay",
            slope=a + pi / 2,
        )
    for n in range(4):
        box("女儿墙齿口", -5.69 + 0.78 * n, 0, 2.832, 0.42, 0.56, 0.166, "stucco")
    for x, key in [
        (-6.21, "roundgreen"),
        (-3.01, "roundblue"),
        (3.01, "roundpink"),
        (6.21, "roundyellow"),
    ]:
        box("彩柱", x, 0, 1.203, 0.459, 0.459, 2.406, key)
        box("顶箍", x, 0, 2.38, 0.47, 0.47, 0.138, "roundwhite")
    box("边墙", 4.58, 0, 0.869, 2.98, 0.34, 1.738, "rose")
    for x in [-6.2, -3.02, 3.02, 6.2]:
        box("立柱帽", x, 0, 2.498, 0.355, 0.355, 0.15, "roundwhite")
    for n in range(31):
        box("金属栏", -2.76 + n * 0.184, 0, 0.812, 0.038, 0.092, 1.624, "steel", 1)
    for h in [0.153, 0.859, 1.474]:
        box("门横档", 0, 0, h, 5.66, 0.12, 0.071, "trim")
    write("garden-entrance.json", export("048"))


tower()
pavilion()
gate()
