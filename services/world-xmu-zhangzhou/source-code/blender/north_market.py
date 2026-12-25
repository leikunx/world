"""035 商场, facing Nanqiang square (-Y). EW77-19, EW53-03 and VR4.
M fixes the eave endpoints. P locates the service side. Openings on that
side, dimensions of the return and back roof are provisional. No tenants
or event installations are part of the fixed facade.
"""

from pathlib import Path
import sys
import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import reset, box, export, write

reset("035")
outlines = {}
roof_drop = 2.42


def part(name, x, z, lo, hi, w, d, surface="stucco", tier=0):
    return box(name, x, -z, (lo + hi) / 2, w, d, hi - lo, surface, tier)


def contour(ob, profile, tilt=0):
    # The same counter-clockwise convex cap is loaded in kit.ts.
    n = len(profile)
    side = [list(range(n)), list(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        side.append([i, i + n, j + n, j])
    vertices = [
        (x, y, z) if not tilt else (x, -z, y - z * tilt)
        for y in (-0.5, 0.5)
        for x, z in profile
    ]
    geom = bpy.data.meshes.new(ob.name)
    geom.from_pydata(vertices, [], side)
    geom.update()
    assert not geom.validate()
    geom.materials.append(ob.data.materials[0])
    ob.data = geom
    outlines[ob["face"]] = profile


def arch(sag, n):
    return [[-0.5, -0.5], [0.5, -0.5]] + [
        [i / 2 / n, round(0.5 - sag * (i / n) ** 2, 6)] for i in range(n, -n - 1, -1)
    ]


# Bipartite curved roof and pale fascia. Both scallops rise towards
# the same central beam; the public side projects further.
part("石材基脚", 0, 0, 0, 0.42, 48.57, 22.52, "aggregate")
part("整体实墙", 0, -0.142, 0.4, 10.35, 47.95, 21.49, "oxide")
part("二层挑边", 0, 0, 4.08, 4.85, 48.21, 22.04, "garden")
part("上部砖墙", 0, 0, 8.74, 10.699, 48.22, 22.08, "garden")
part("女儿墙压顶", 0, 0, 10.699, 10.84, 48.46, 22.29, "soffit")
part("三层内墙", 0, -0.25, 10.81, 13.32, 43.52, 13.91, "darkpane")
part("采光中脊", 0, -0.1, 15.543, 15.88, 51.82, 1.44, "steel")
for side in [-1, 1]:
    depth = 14.16 if side == 1 else 12.64
    for surface, size, h, high, d in [
        ("fascia", 51.12, 15.29, 0.345, depth),
        ("sailtop", 51.07, 15.563, 0.216, depth - 0.082),
    ]:
        cap = part(
            "曲檐" if surface == "fascia" else "坡面",
            0,
            side * (d / 2 + 0.42),
            h - roof_drop / 2 - high / 2,
            h - roof_drop / 2 + high / 2,
            size,
            d,
            surface,
        )
        cap.rotation_euler[2] = 0 if side == 1 else 3.141592653589793
        contour(cap, arch(0.944, 24), roof_drop / high)
    part("梁侧白边", 0, side * 0.79, 15.13, 16.18, 51.87, 0.29, "stucco")
    for i in range(-4, 5):
        f = i / 4
        zv = depth * (0.73 - 0.61 * f * f)
        top = 15.22 - roof_drop * zv / depth
        part("檐柱", i * 5.65, side * zv, 10.62, top, 0.514, 0.514)
        part("柱首横梁", i * 5.65, side * zv, top - 0.3, top, 0.67, 0.7, "soffit", 1)
    for x in [-19.23, -13.68, -8.16, 0, 8.16, 13.68, 19.23]:
        part("上层竖框", x, 6.73, 10.76, 13.4, 0.115, 0.215, "trim", 1)
    for i in range(-1, 2):
        x = side * (16.68 + 1.84 * i)
        part("屋脊拉梁", x, 0, 15.88, 16.07, 0.152, 1.51, "trim", 1)
    # Short elevations. Stacked white stripe returns are visible in EW53.
    part("砖红转角", side * 23.982, 0, 0.34, 9.22, 0.076, 21.74, "oxide")
    for y in [6.85, 7.39, 7.93]:
        part("侧条带", side * 24.061, 0, y, y + 0.067, 0.082, 21.92, "stucco", 1)
        part("水平带", 0, side * 10.9, y, y + 0.067, 48.02, 0.081, "stucco", 1)
    for k in range(3):
        part(
            "侧窗",
            side * 24.063,
            -2.91 + k * 1.79,
            6.73,
            8.28,
            0.14,
            0.98,
            "darkpane",
            1,
        )
    for x in [16.98, 19.45, 21.92]:
        part("高侧窗", side * x, 10.729, 1.12, 2.63, 1.73, 0.36, "darkpane", 1)
    # Units on the public terrace. Count only an estimate.
    for x in [3.67, 5.08, 10.62, 14.31, 15.7]:
        part("平台外机", side * x, 9.668, 10.82, 11.73, 1.234, 0.543, "canopy", 1)
        part("冷凝器格栅", side * x, 9.95, 10.93, 11.61, 0.732, 0.044, "steel", 1)

# Four arched bays share a sill; retain their separate light surrounds.
centres = [-15.6, -5.2, 5.2, 15.6]
for k, x in enumerate(centres):
    for name, finish, w, lo, h, z in [
        ("拱套", "mould", 9.46, 4.77, 4.43, 10.984),
        ("深色金属窗", "marketarch", 9.12, 4.88, 4.123, 11.131),
    ]:
        contour(part(name, x, z, lo, lo + h, w, 0.203, finish), arch(0.257, 12))
    part("横框", x, 11.261, 7.141, 7.241, 9.13, 0.105, "shadow")
    for j in range(-2, 3):
        u = j * 1.823
        top = 8.966 - 1.07 * (2 * u / 9.12) ** 2
        part("分格", x + u, 11.255, 4.87, top, 0.134, 0.132, "steel", 1)
        if k < 3:
            surface = "aqua" if k != 1 else "trim"
            part("上亮", x + u, 11.237, 7.27, top - 0.092, 1.59, 0.023, surface, 1)
    for j in [-1, 1]:
        part("拱边窗框", x + j * 4.5, 11.235, 4.87, 7.98, 0.137, 0.115, "iron")
    part("窗间凸砖", x, 11.104, 9.57, 10.217, 0.677, 0.186, "canopy", 1)
for i in [-1, 0, 1]:
    x = i * 7.29
    part("临街玻璃", x, 10.798, 0.143, 3.971, 7.025, 0.193, "darkpane")
    for u in [-2.1, -1.43, 0, 1.43, 2.1]:
        part("门框", x + u, 10.942, 0.15, 3.52, 0.103, 0.11, "steel", 1)
    part("门横框", x, 10.982, 2.61, 2.734, 6.933, 0.137, "steel", 1)
    part(
        "店门楣",
        x,
        11.0,
        3.023,
        3.984,
        6.816,
        0.15,
        ["shadow", "plaque", "brick"][i + 1],
    )
for i in [-1.5, -0.5, 0.5, 1.5]:
    part("临街实柱", i * 7.29, 10.999, 0, 4.07, 1.069, 0.581, "oxide")
part("雨棚", 0, 11.946, 3.947, 4.223, 23.838, 2.693, "canopy")
part("双语招牌", 0, 13.122, 4.183, 5.062, 23.862, 0.37, "soffit")
# No independent full view of the service elevation.
for k in range(9):
    x = (k - 4) * 5.07
    for y in [1.125, 5.225]:
        part("背侧暂定开间", x, -10.841, y, y + 2.64, 3.621, 0.31, "glass")
        part("竖框", x, -11.021, y, y + 2.64, 0.112, 0.092, "trim", 1)

parts = export("035")
assert len(parts["marketarch0"]) == 4 and len(parts["sailtop0"]) == 2
write("north-market.json", dict(parts=parts, outlines=outlines, fall=roof_drop))
