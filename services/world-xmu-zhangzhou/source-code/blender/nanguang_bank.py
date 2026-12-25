"""134, hillside below Nanguang, typical bay along the curved road.

ZSH-5670 and ZSH-5710. Right handed, metres, Z up, -Y faces the road.
Stone sizes, course stagger, depths and level changes are estimates.
"""
import math
from pathlib import Path
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("134")
rng = random.Random(134)
span = 3.642
rise = 2.18
box("勾缝砂浆", 0, 0.135, rise / 2, span, 0.27, rise, "bankCore")
# Lower, upper and side closers are left flush. Stagger the rough faces.
pitch = span / 6
for j in range(1, 7):
    for i in range(6):
        x = (i - 2.5) * pitch + (j % 2) * pitch / 2
        z = 0.047 + j * pitch / 2
        scale = rng.uniform(0.865, 1.028)
        size = pitch * 0.647 * scale
        if z + size * 0.72 > rise:
            z = rise - size * 0.72
        box("毛石", x + rng.uniform(-0.019, 0.019), -0.009, z, size, rng.uniform(0.032, 0.074), size,
            rng.choice(["granite", "warmStone", "blueStone"]), 1,
            slope=math.pi / 4 + rng.uniform(-0.151, 0.151))
box("灰色压顶", 0, 0.075, rise + 0.090, span, 0.369, 0.18, "bankCap")
box("栏杆立柱", 0, 0.091, rise + 0.621, 0.18, 0.196, 0.952, "bankCap")
box("立柱盖", 0, 0.091, rise + 1.129, 0.238, 0.244, 0.084, "granite", 1)
for j in range(3):
    box("金属横杆", 0, 0.064, rise + 0.375 + 0.302 * j,
        span, 0.043, 0.047, "railTube", 0 if j == 2 else 1)
write("nanguang-bank.json", export("134"))
