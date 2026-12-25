"""043, 121–123. Two recessed windows and apron on a Qinye street bay.

VA1-0497, EW86-01. Metres, Z up and -Y out. Dimensions are estimates.
The long return and the inner façades are not additional observations.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("043")
# A single floor of the darker bays on each side of the pale stair head.
# Fit to the surveyed length on placement, not to a uniform façade width.
lift = 19.4 / 6
box("砖色窗间墙", 0, -0.203, lift / 2, 3.22, 0.475, lift, "oxide")
box("窗顶过梁", 0, -0.476, 2.721, 2.418, 0.165, 0.099, "trim", 1)
box("窗框浅边", 0, -0.454, 1.879, 2.253, 0.105, 1.628, "stucco")
box("窗内阴影", 0, -0.516, 1.876, 2.123, 0.041, 1.511, "shadow")
for side in (-1, 1):
    box("窗扇", 0.535 * side, -0.546, 1.885, 0.982, 0.031, 1.443, "darkpane")
    box("窗外侧框", 1.049 * side, -0.593, 1.865, 0.064, 0.093, 1.53, "trim", 2)
box("中梃", 0, -0.588, 1.883, 0.066, 0.091, 1.516, "stucco", 1)
box("横梃", 0, -0.574, 2.241, 2.116, 0.032, 0.061, "trim", 2)
box("挑出窗台", 0, -0.549, 1.044, 2.401, 0.354, 0.126, "stucco")
box("层间腰线", 0, -0.418, 0.082, 3.222, 0.372, 0.164, "trim")
box("砖墙转角", -1.548, -0.465, lift / 2, 0.122, 0.115, lift, "brick", 1)
write("qinye-bay.json", export("043"))
