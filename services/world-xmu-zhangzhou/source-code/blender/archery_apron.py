"""029 north boundary on the old volleyball apron, Blender 4.5, Z up.

The frames VA1-0437 and VA2-0428 locate the two green canopies and
a row of pale squares. Count, column spacing and height are estimates.
Use the south face for the local front, not the side towards the road.
"""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, export, reset, write


def build():
    reset("029")
    box("保留场坪", 0, 0, .011, 42.94, 16.97, .022, "oxide")
    for u in (-13.6, 0, 13.6):
        box("场坪色块", u, .7, .029, 10.6, 12, .014, "mat")
    box("截箭背板", 0, 8.1, 1.69, 41.3, .26, 3.38, "iron")
    box("背板压檐", 0, 7.7, 3.42, 41.44, 1.41, .145, "pine")
    for x in [-19.2 + 3.2 * i for i in range(13)]:
        box("背板竖肋", x, 8.29, 1.65, .12, .11, 3.3, "steel", 1)
    # Distinct groups, not a claim of a surveyed target count.
    for x in [-16, -11, -9.2, -6.9, -4.6, -2.3, 0, 2.3, 4.6, 9.2, 11.5, 16]:
        box("白底靶位", x, 7.93, 1.4, 1.24, .081, 1.24, "stucco")
        box("靶位中心", x, 7.879, 1.4, .46, .025, .46, "shadow", 1)
    for side in [-1, 1]:
        box("棚边梁", 0, -6.45 + side * 1.38, 3.03, 38.21, .14, .23, "pine")
    for i in range(11):
        x = (i - 5) * 3.8
        box("立柱", x, -7.65, 1.52, .14, .14, 3.04, "steel")
        box("棚架", x, -6.45, 2.98, .13, 2.91, .19, "steel", 1)
    box("绿色雨棚", 0, -6.45, 3.21, 38.5, 3.18, .119, "screen")
    return export("029")


if __name__ == "__main__":
    write("archery-apron.json", build())
