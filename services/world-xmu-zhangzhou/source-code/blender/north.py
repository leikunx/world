"""075. A low island on the east side of the diagonal entrance.

The plan locates a square at the mouth of the approach. Its purpose,
opening arrangement, frame, colour and height are not surveyed.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("075")
box("岛台", 0, 0, .081, 6.26, 5, .162, "stone")
box("下槛", 0, 0, .57, 4.36, 3.82, .84, "trim")
box("窗带", 0, 0, 1.89, 4.21, 3.66, 1.86, "glass")
for s in (-1, 1):
    for i in range(-2, 3):
        box("横向立柱", i*1.062, s*1.843, 1.88, .092, .092, 1.86, "steel", tier=1)
    for i in (-1, 0, 1):
        box("侧向立柱", s*2.119, i*.917, 1.88, .092, .092, 1.86, "steel", tier=1)
    box("边框", 0, s*1.841, 2.48, 4.29, .136, .077, "steel", tier=1)
box("檐下", 0, 0, 2.86, 5.43, 4.42, .16, "steel")
box("顶盖", 0, 0, 3.06, 5.67, 4.64, .27, "trim")
box("顶面", 0, 0, 3.208, 5.27, 4.31, .079, "roof")
write("north-entrance.json", export("075"))
