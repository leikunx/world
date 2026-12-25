"""022. Retail frontage on the ground floor under Fengting, facing 021.

ZCB 113–124 s, ZCC 109–111 s, P 29–31. Reuse the existing ground floor
origin and long axis. Blender front -Y, Z up, units in metres. Nothing
here asserts a current tenant, opening hours or accessible interiors.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("022")
# The return walls and opaque interior stay behind the front collision line.
box("内墙", 0, -6.017, 1.516, 15.42, 1.124, 3.032, "shadow")
box("门下旧石板", 0, -7.537, 0.018, 15.95, 2.303, 0.036, "aggregate")
box("门内暗面", -1.53, -6.591, 1.234, 2.81, 0.058, 2.414, "iron")
box("门楣灰面", -1.53, -6.625, 2.575, 2.93, 0.129, 0.34, "trim")
box("门楣压边", -1.53, -6.69, 2.426, 2.87, 0.042, 0.077, "iron", 1)
box("门侧砖柱", 0, -6.626, 1.412, 0.377, 0.14, 2.824, "oxide")
box("门边挡板", -2.815, -6.643, 1.153, 0.234, 0.109, 2.238, "frame")
box("右卷门", 1.562, -6.618, 1.406, 2.685, 0.095, 2.686, "shutter")
for i in range(28):
    box(
        "卷帘条",
        1.562,
        -6.674,
        0.196 + 0.091 * i,
        2.657,
        0.024,
        0.017,
        "shutterFold",
        1,
    )
for s in (-1, 1):
    box("卷门侧轨", 1.562 + s * 1.328, -6.664, 1.405, 0.074, 0.07, 2.691, "steel", 1)
    box("角部灰砖", s * 3.286, -6.586, 1.575, 0.732, 0.205, 3.15, "cinder")
    box("侧墙灰砖", s * 5.697, -6.454, 1.594, 4.087, 0.329, 3.188, "cinder")
    box("红砖裙脚", s * 5.697, -6.586, 0.511, 4.087, 0.129, 1.022, "oxide")
    box("窗台", s * 5.697, -6.637, 1.046, 4.087, 0.114, 0.11, "trim", 1)
    box("凹窗", s * 5.697, -6.604, 1.818, 3.798, 0.068, 1.404, "darkpane")
    for i in range(24):
        box(
            "浅色护窗",
            s * 5.697 + (i - 11.5) * 0.158,
            -6.664,
            1.821,
            0.026,
            0.051,
            1.439,
            "stucco",
            1,
        )
    for y in (1.162, 2.023, 2.507):
        box("护窗横杆", s * 5.697, -6.662, y, 3.842, 0.057, 0.032, "trim", 1)
    box("侧面旧牌槽", s * 5.697, -6.617, 2.855, 3.897, 0.144, 0.582, "shadow")
    # The photographed narrow posts are outside the door and under the lip.
    box("棚柱", s * 3.139, -8.079, 1.39, 0.087, 0.095, 2.78, "steel")
    box("挑梁", s * 3.139, -7.391, 2.714, 0.094, 1.651, 0.147, "steel")
box("灰棚", 0, -7.343, 2.852, 6.817, 1.888, 0.142, "trim")
box("前缘", 0, -8.211, 2.789, 6.839, 0.14, 0.174, "steel")
for i in range(33):
    box("棚顶棱", 0.204 * (i - 16), -7.343, 2.939, 0.047, 1.882, 0.03, "steel", 1)
# ZCB-1130 only dates the panel colours to 2019. No invented trade name.
box("原牌框", 0, -6.617, 3.377, 6.449, 0.149, 0.909, "trim")
box("浅色牌面", 0, -6.709, 3.376, 6.373, 0.064, 0.841, "stucco")
for s in (-1, 1):
    box("青色边栏", s * 2.805, -6.762, 3.376, 0.746, 0.043, 0.835, "cyanBand")
box("青色下缘", 0, -6.765, 3.003, 5, 0.042, 0.095, "cyanBand")
write("central-arcade.json", export("022"))
