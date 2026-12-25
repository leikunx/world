"""130/131. J23-28: the two legible enamel signs on the end walls.
Local front faces -Y, Z up, lower edge at 0. Width, stroke and relief
are estimated from the wall courses. Retain separate editable strokes.
"""

from math import atan2, hypot
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import exterior_blocks as eb

# Centrelines in a 100 x 100 local character square, top left origin.
glyphs = {
    "丰": [
        (12, 13, 19, 87, 19),
        (11, 17, 44, 83, 44),
        (13, 6, 70, 94, 70),
        (14, 50, 4, 50, 96),
    ],
    "庭": [
        (10, 48, 3, 54, 13),
        (10, 94, 16, 15, 16, 15, 52, 13, 76, 6, 92),
        (8, 24, 30, 40, 30, 26, 55, 42, 55, 37, 74, 31, 84, 20, 94),
        (8, 24, 65, 37, 80, 53, 89, 95, 89),
        (8, 50, 33, 69, 30, 88, 25),
        (8, 48, 52, 92, 52),
        (9, 54, 75, 88, 75),
        (9, 70, 31, 70, 73),
    ],
    "5": [
        (
            17,
            89,
            12,
            25,
            12,
            20,
            46,
            40,
            39,
            64,
            40,
            79,
            49,
            84,
            64,
            78,
            80,
            62,
            90,
            37,
            90,
            18,
            78,
        )
    ],
    "7": [(18, 8, 12, 87, 12, 70, 34, 57, 57, 50, 78, 48, 96)],
}


def create(site, number):
    eb.reset(site)
    eb.box("蓝釉底", 0, -0.028, 0.401, 2.02, 0.056, 0.802, "plaque")
    for s in (-1, 1):
        eb.box("细边", 0, -0.062, 0.401 + s * 0.344, 1.901, 0.014, 0.021, "enamel", 1)
        eb.box("细边", s * 0.94, -0.062, 0.401, 0.021, 0.014, 0.687, "enamel", 1)
    # Source letters are slightly wider than tall. Keep the numeral narrow.
    for ch, cx, width in [
        ("丰", -0.60, 0.56),
        ("庭", 0.043, 0.57),
        (number, 0.625, 0.393),
    ]:
        for path in glyphs[ch]:
            stroke = path[0] * 0.0052
            for i in range(1, len(path) - 2, 2):
                x, y, a, b = path[i : i + 4]
                u, v = (a - x) * width / 100, (y - b) * 0.0051
                eb.box(
                    ch,
                    cx + ((x + a) / 2 - 50) * width / 100,
                    -0.065,
                    0.401 + (50 - (b + y) / 2) * 0.0051,
                    hypot(u, v) + stroke * 0.39,
                    0.021,
                    stroke,
                    "enamel",
                    1,
                    slope=atan2(v, u),
                )
    parts = eb.export(site)
    # Reopen the saved assembly. The coating and fixings stay separate
    # from the dimensional white master used to align the two projections.
    bpy.ops.wm.open_mainfile(
        filepath=str(eb.folder / "white.blend"), load_ui=False, use_scripts=False
    )
    frame = eb.bounds()
    for mat in bpy.data.materials:
        if mat.name in ("plaque", "enamel"):
            mat.diffuse_color = (
                (0.004, 0.028, 0.147, 1) if mat.name == "plaque" else (0.91, 0.96, 1, 1)
            )
            mat.roughness = 0.34
    out = eb.folder / "fine.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(out), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(out), load_ui=False, use_scripts=False)
    assert eb.bounds() == frame
    glb = eb.folder / "fine.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(glb),
        export_format="GLB",
        export_yup=True,
        export_lights=False,
        export_cameras=False,
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb))
    assert max(abs(x - y) for x, y in zip(eb.bounds(), frame)) < 0.001
    assert sum(o.type == "MESH" for o in bpy.context.scene.objects) == sum(
        map(len, parts.values())
    )
    print("FENGTING_ROUNDTRIP", site, frame)
    return parts


eb.write(
    "fengting-plates.json",
    {key: create(key, n) for key, n in [("130", "5"), ("131", "7")]},
)
