"""095. Two rear laboratory wings. Registered eave axes from M.
VR3 shows a dark red pitched cover and off-white ridge, not a flat
glass plant room. Storeys and openings remain model estimates.
"""

from math import atan2, cos, hypot, pi, sin
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, export, reset, write

code = "095"
reset(code)
deck, rise, half, thick = 7.49, 1.58, 5.02, 0.164
pitch = atan2(rise, half)
# The model origin is halfway along the first ridge. +X points
# uphill, -Y into the shared court. p2 is offset and rotated.
width = [hypot(44, 30), hypot(29, 22.5)]
delta = atan2(22.5, 29) - atan2(30, 44)
origins = [(0, 0, 0), (-12.64691, 29.19963, delta)]
for index, ((a, b, turn), length) in enumerate(zip(origins, width)):

    def put(label, x, v, z, w, d, h, finish="stucco", angle=0, slope=0):
        box(
            f"附楼{index + 1}·{label}",
            a + x * cos(turn) + v * sin(turn),
            -b - v * cos(turn) + x * sin(turn),
            z,
            w,
            d,
            h,
            finish,
            angle=turn + angle,
            slope=slope,
        )

    put("灰色基脚", 0, 0, 0.215, length + 0.64, 9.58, 0.43, "stone")
    put("墙体", 0, 0, 3.65, length - 0.12, 8.94, 7.3)
    put("屋架下缘", 0, 0, 7.32, length + 0.72, 9.62, 0.232, "trim")
    for side in [-1, 1]:
        put(
            "双坡屋面",
            0,
            side * half / 2,
            deck + rise / 2,
            hypot(half, rise),
            length + 0.82,
            thick,
            "mulberry",
            pi / 2,
            side * pitch,
        )
        put("檐沟", 0, side * half, deck, length + 0.84, 0.171, 0.189, "trim")
        for end in [-1, 1]:
            put(
                "山墙收边",
                end * (length / 2 + 0.321),
                side * half / 2,
                deck + rise / 2 + 0.04,
                hypot(half, rise),
                0.179,
                0.192,
                "canopy",
                pi / 2,
                side * pitch,
            )
        # Infill between eaves and roof seen from either end.
        for j in range(24):
            h = rise * (1 - (j + 0.5) / 24)
            put(
                "山墙",
                side * (length / 2 - 0.094),
                0,
                deck - 0.10 + rise * (j + 0.5) / 24,
                0.227,
                2 * half * h / rise,
                0.071,
            )
        for i in range(2):
            put(
                "层间浅色带",
                0,
                side * 4.473,
                3.44 + 3.65 * i,
                length,
                0.196,
                0.48,
                "canopy",
            )
            n = round(length / 3.55)
            w = length / n
            for k in range(n):
                put(
                    "待核开间",
                    (k + 0.5 - n / 2) * w,
                    side * 4.472,
                    1.934 + i * 3.65,
                    w * 0.65,
                    0.059,
                    2.21,
                    "glass",
                )
    put("浅色正脊", 0, 0, deck + rise + 0.05, length + 0.855, 0.275, 0.213, "canopy")

parts = export(code)
# Recover one small repeatable roof section from the reopened model.
# The ridge length is evaluated for each registered footprint at run time.
run = parts["mulberry0"][0]
assert abs(run[3] - hypot(half, rise)) < 0.001
assert abs(parts["mulberry0"][3][6] - pi / 2 - delta) < 0.001
assert len(parts["mulberry0"]) == 4
write(
    "lab-annex.json",
    dict(
        base=deck,
        rise=rise,
        half=half,
        pitch=abs(run[7]),
        slope=run[3],
        thickness=run[4],
        ridge=next(p[1] for p in parts["canopy0"] if p[1] > 9),
        ridgeDepth=0.275,
        ridgeHeight=0.213,
        overhang=0.41,
    ),
)
