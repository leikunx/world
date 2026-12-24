"""Repeated gable fronts at Fengting, Ruogu and Nanguang and a Nan'an roof bay.

X horizontal, -Y street side, Z up. Dimensions are proportional estimates.
The front outline and the white model transforms also drive the LOD mesh.
"""

from pathlib import Path
import sys
import math
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write


def prism(name, outline, depth, shade):
    # A paired polygon, with outward normals on front, rear and returns.
    lo, hi = [f(x for x, z in outline) for f in (min, max)]
    bottom, top = [f(z for x, z in outline) for f in (min, max)]
    assert bottom >= 0
    w, h = hi - lo, top - bottom
    pts = [(round((x - lo) / w - 0.5, 6), round((z - bottom) / h - 0.5, 6)) for x, z in outline]
    assert sum(a[0] * b[1] - a[1] * b[0] for a, b in zip(pts, pts[1:] + pts[:1])) > 0
    n = len(pts)
    faces = [list(range(n)), list(reversed(range(n, 2 * n)))]
    for a in range(n):
        b = (a + 1) % n
        faces.append([a, a + n, b + n, b])
    m = bpy.data.meshes.new(name)
    m.from_pydata([(x, y, z) for y in (-0.5, 0.5) for x, z in pts], [], faces)
    m.update()
    assert not m.validate()
    obj = box(name, (lo + hi) / 2, 0, (bottom + top) / 2, w, depth, h, shade)
    m.materials.append(obj.data.materials[0])
    obj.data = m
    obj["face"] = name
    return pts


def cap(code, name, half, surface, wide=False):
    reset(code)
    # J23-03, 14, 20, 28. The short horizontal returns are visible on
    # both sides of the raised triangle. F43 has a lower, rounded apex.
    edge = [
        (0, 2.73),
        (1.56, 1.735),
        (2.36, 1.735),
        (2.36, 1.256),
        (3.12, 1.256),
        (3.12, 0.737),
        (half, 0.737),
    ]
    if name == "garden":
        edge = [
            (0, 2.31),
            (0.58, 2.24),
            (1.14, 2.051),
            (1.86, 1.64),
            (2.92, 1.64),
            (2.92, 0.883),
            (half, 0.883),
        ]
    elif name == "pearl":
        edge = [(0, 2.826), (2.61, 1.205), (2.61, 0.868), (half, 0.868)]
    rim = edge[::-1] + [(-x, z) for x, z in edge[1:]]
    shape = prism(name, [(-half, 0), (half, 0)] + rim, 0.36, surface)
    for (x, a), (u, b) in zip(rim, rim[1:]):
        box(
            "压顶",
            (u + x) / 2,
            0,
            (a + b) / 2 + 0.049,
            math.hypot(u - x, b - a) + 0.071,
            0.554,
            0.164,
            "stucco",
            slope=math.atan2(a - b, x - u),
        )
    # Semicircular stair vent and raised arch surround.
    rad = 0.625 if wide else 0.794
    center = 0.776
    arc = [
        (rad * math.cos(i * math.pi / 14), center + rad * math.sin(i * math.pi / 14))
        for i in range(15)
    ]
    opening = prism("fan", arc, 0.473, "glass")
    for (x, a), (u, b) in zip(arc, arc[1:]):
        box(
            "半圆窗套",
            (u + x) / 2,
            -0.241,
            (a + b) / 2,
            math.hypot(u - x, b - a) + 0.024,
            0.19,
            0.119,
            "stucco",
            1,
            slope=math.atan2(a - b, x - u),
        )
    for i in (-1, 0, 1):
        height = rad * math.sqrt(1 - (i * 0.465) ** 2)
        box("窗棂", i * rad * 0.465, -0.25, center + height / 2, 0.055, 0.08, height, "steel", 2)
    box("窗槛", 0, -0.241, center - 0.048, rad * 2 + 0.195, 0.251, 0.107, "stone")
    return dict(outline=shape, fan=opening, parts=export(code))


def court():
    # J23-10. Small raised service blocks, the white parapet around the
    # recessed longitudinal channel, and a warm tile on the outer slope.
    reset("137")
    box("平屋面", 0, 0, 0.141, 4.93, 11.92, 0.282, "stone")
    for sign in (-1, 1):
        box(
            "山侧坡面",
            0,
            sign * 4.388,
            0.833,
            3.65,
            4.93,
            0.185,
            "clay",
            angle=math.pi / 2,
            slope=-sign * 0.286,
        )
        box("内檐", 0, sign * 2.618, 0.821, 4.93, 0.181, 1.237, "stucco")
        box("滴水", 0, sign * 6.114, 0.253, 4.93, 0.197, 0.263, "stucco")
        box("隔墙", 2.381, sign * 3.159, 0.541, 0.168, 1.076, 0.786, "stucco")
    box("出屋面间", 0, 0, 0.98, 2.441, 3.952, 1.643, "stucco")
    box("盖板", 0, 0, 1.85, 2.762, 4.218, 0.193, "stone")
    box("百叶", 0, -1.993, 1.175, 1.718, 0.095, 0.712, "steel", 1)
    return export("137")


if __name__ == "__main__":
    data = {
        "023": cap("023", "ochrefront", 5.11, "brick"),
        "024": cap("024", "garden", 3.591, "stucco", True),
        "133": cap("133", "pearl", 3.619, "stucco", True),
        "137": court(),
    }
    write("residence-profiles.json", data)
