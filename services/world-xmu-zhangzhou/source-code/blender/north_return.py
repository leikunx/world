"""034. Raised return of the dining hall between the two roof wings.

Origin and heading of north-dining-1. Blender +Y faces the square stair
and the residence court. The P and M plans disagree in the service
yard. Use the two setbacks on M at the level of the flat parapet,
the stacked openings above the arcade on EW77-19 and the corner on P.
Depths, railing lengths and the hidden openings are estimates.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("034")
sections = [
    # abscissae, rear and front ordinates, height, bays
    [-2.04, 18.36, 10.85, 18.62, 15.62, 5],
    [18.36, 25.75, 10.84, 14.47, 15.57, 2],
]

for a, b, y, face, height, bays in sections:
    x, w = (a + b) / 2, b - a
    d, v = face - y, (y + face) / 2
    box("食堂转角", x, v, height / 2, w, d, height, "oxide")
    box("底缘", x, face, .286, w, .29, .572, "aggregate")
    box("平屋面", x, v, height + .127, w + .204, d + .36, .254, "stone")
    box("压顶", x, face + .142, height + .466, w + .255, .35, .554, "stucco")
    box("山面", b + .064, v, height + .423, .25, d, .452, "stucco")
    for j in range(4):
        base = j * 3.867
        box("浅色挑梁", x, face+.133, base+3.64, w+.071, .76, .398, "stucco")
        for n in range(bays):
            u = a + (n + .5) * w / bays
            width = w / bays - .54
            box("凹窗", u, face, base+2.13, width, .097, 2.384, "darkpane")
            box("窗楣", u, face+.067, base+2.692, width, .088, .094, "trim", 1)
            for s in (-1, 1):
                box("窗框", u + s*width/6, face+.069, base+2.132, .065, .09, 2.386, "steel", 1)
        box("角侧横带", b + .072, v, base+3.635, .326, d+.22, .35, "stucco")
    for i in range(bays + 1):
        box("柱", a+i*w/bays, face+.128, 7.79, .416, .478, 15.58, "stone")

write("north-return.json", {"sections": sections, "parts": export("034")})
