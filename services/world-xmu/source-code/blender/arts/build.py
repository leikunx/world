"""Rebuild the SIM-1 Arts collections in Blender without editing siming.blend.

Run with --background --factory-startup --disable-autoexec. For detail,
open the corresponding white file and pass --detail. The same local assembly
is shared by all orthographic cameras and the single whole-building export.
"""

import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
BASE = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(BASE / "haiyun"), str(BASE / "landmarks")]
from build import template
from massing import Mesh, profile
from refine import write_glb

# The A–F diagonal bridge carries the historic inscription on its southwest
# face. Keep both views of this structure in the same numbered collection.
SECTIONS = {
    "西院与艺术广场": (412, 413, 414, 415),
    "教学楼群与天台": (417, 418, 419, 420, 421, 422, 423, 424, 425, 428, 429, 430),
    "临海音乐厅与咖啡厅": (416, 426, 427),
}
OPENINGS = {"547688", "2c465e", "3b545f", "324651"}
CUTOUT = "364251"


def layers(data, detail):
    result = defaultdict(Mesh)
    shapes = [template(s) for s in data["shapes"]]
    for owner, kind, major, color, matrix in data["parts"]:
        if not detail and not major:
            continue
        glazing = color in OPENINGS
        section = "门窗" if glazing else "结构" if major else "构件"
        if not detail and glazing:
            color = CUTOUT
        M = np.array(matrix).reshape(4, 4).T
        assert np.linalg.det(M[:3, :3]) > 0

        def transformed(points):
            result = np.einsum("...i,ji->...j", points, M[:3, :3]) + M[:3, 3]
            if not np.isfinite(result).all():
                raise ValueError(f"Nonfinite vertex in {owner} / {kind}")
            return result.tolist()
        layer = result[owner + " · " + section]
        if data["shapes"][kind]["kind"] == "box":
            rings = np.array(profile(0, 0, 0.5, 1, 1, 1, 0, 0, 0))
            layer.loft(transformed(rings), color)
        else:
            pts, faces = shapes[kind]
            layer.count += 1
            layer.faces.extend((faces + len(layer.points)).tolist())
            layer.points.extend(transformed(pts))
            layer.colors.extend([color] * len(pts))
    return result


def collection(parent, name):
    child = bpy.data.collections.get(name)
    if child is None:
        child = bpy.data.collections.new(name)
        parent.children.link(child)
    return child


def build(args):
    data = json.loads(args.schedule.read_bytes())
    major = [e for e in data["parts"] if e[2]]
    shapes = {i: data["shapes"][i] for i in sorted({part[1] for part in major})}
    signature = hashlib.sha256(json.dumps(
        [data["frame"], shapes, major], separators=(",", ":")
    ).encode()).hexdigest()
    if not args.detail:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    if args.detail:
        if scene.get("stage") != "white" or scene["loadBearing"] != signature:
            raise ValueError("White reference no longer matches the structure")
        scene["whiteSHA256"] = hashlib.sha256(
            Path(bpy.data.filepath).read_bytes()).hexdigest()
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene["frameSIM1"] = data["frame"]
    scene["loadBearing"] = signature
    scene["basis"] = "Local +X east, +Y north, +Z up. Entrance front yaw -92.979 degrees."
    scene["stage"] = "detail" if args.detail else "white"
    root = collection(scene.collection, data["name"])
    materials = {}
    for label, layer in layers(data, args.detail).items():
        owner, category = label.split(" · ")
        sector = next(k for k, ids in SECTIONS.items() if int(owner[:3]) in ids)
        batch = collection(collection(root, sector), owner)
        old = batch.objects.get(label)
        mesh = layer.build(batch, label, materials, not args.detail)
        if old is not None:
            old.data = mesh.data
            old["pieces"] = layer.count
            bpy.data.objects.remove(mesh, do_unlink=True)
    for i, (owner, text, bg, ink, matrix) in enumerate(data["titles"]):
        obj = bpy.data.objects.get("牌位%03d" % i)
        if obj is None:
            obj = bpy.data.objects.new("牌位%03d" % i, None)
            bpy.data.collections[owner].objects.link(obj)
            obj.empty_display_type = "CUBE"
            obj.empty_display_size = 0.5
        obj.matrix_world = np.asarray(matrix).reshape(4, 4).T.tolist()
        obj["label"] = text
        obj["color"] = ink
        obj["ground"] = bg
    scene.display.shading.color_type = "MATERIAL"
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = "BOTH"
    bpy.context.view_layer.update()
    directory = args.output.resolve()
    directory.mkdir(exist_ok=True, parents=True)
    output = directory / ("arts-" + scene["stage"] + ".blend")
    if output.exists():
        raise FileExistsError(output)
    objects = [o for o in root.all_objects if o.type == "MESH"]
    bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)
    print("Arts", scene["stage"], len(objects), signature)
    if args.detail:
        item = write_glb(objects, directory / "arts.glb")
        (directory / "exports.json").write_text(
            json.dumps({"arts": item}, indent=2, ensure_ascii=False) + "\n"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("schedule", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--detail", action="store_true")
    build(parser.parse_args(sys.argv[sys.argv.index("--") + 1:]))
