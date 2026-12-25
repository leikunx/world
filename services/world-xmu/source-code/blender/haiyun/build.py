"""Meter-scale survey, followed by a separate Blender refinement pass."""

import argparse
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "landmarks")]
from massing import Mesh, profile

GLASS = {"28594d", "133931", "385769", "53686b", "404647", "1f252c", "2f4852"}


def template(shape):
    xyz = np.asarray(shape["vertices"]).reshape(-1, 3)
    # Weld only within one prototype. Preserve the joint between adjacent bays.
    verts, remap = np.unique(xyz, axis=0, return_inverse=True)
    faces = remap.reshape(-1)
    if shape["index"]:
        faces = faces[shape["index"]]
    cells = faces.reshape(-1, 3)
    cells = np.array([f for f in cells if len(set(f)) == 3])
    return verts, cells


def groups(data, detail):
    shapes = [template(s) for s in data["shapes"]]
    layers = defaultdict(Mesh)
    for group, kind, major, paint, mat in data["parts"]:
        if not major and not detail:
            continue
        M = np.array(mat).reshape(4, 4).T
        assert np.linalg.det(M[:3, :3]) > 0
        section = "Windows" if paint in GLASS else "Structure" if major else "Joinery"
        if data["shapes"][kind]["kind"] == "BufferGeometry":
            # Repeated metalwork shares mesh data, fitted after the white pass.
            continue
        g = layers[group + " · " + section]
        if not detail and paint in GLASS:
            paint = "364251"
        if data["shapes"][kind]["kind"] == "box":
            rings = profile(0, 0, 0.5, 1, 1, 1, 0, 0, 0)
            coords = np.array(rings) @ M[:3, :3].T + M[:3, 3]
            g.loft(coords.tolist(), paint)
        else:
            verts, faces = shapes[kind]
            g.count += 1
            g.faces.extend((faces + len(g.points)).tolist())
            g.points.extend((verts @ M[:3, :3].T + M[:3, 3]).tolist())
            g.colors.extend([paint] * len(verts))
    if not detail and data["key"] == "portal":
        # Datum of the 6-character inscription, with no font substitution.
        plane = profile(0, -0.1, 22.715, 11.86, 0.046, 2.07, 0, 0, 0)
        layers["Signboard datum"].loft(plane, "b6b9bf")
    return layers


def build(folder, detail):
    source = (folder / "planes.json").read_bytes()
    fingerprint = hashlib.sha256(source).hexdigest()
    data = json.loads(source)
    if not detail:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    key = data["key"]
    name = data["name"]
    if detail:
        if scene.get("survey") != fingerprint or scene.get("stage") != "white":
            raise ValueError("Open the matching unmodified white model first")
        collection = bpy.data.collections[name]
        from refine import finish, validate

        validate(collection, groups(data, False))
        scene["whiteSHA256"] = hashlib.sha256(
            Path(bpy.data.filepath).read_bytes()
        ).hexdigest()
    else:
        collection = bpy.data.collections.new(name)
        scene.collection.children.link(collection)
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene["frame"] = data["frame"]
    scene["siteCode"] = key
    scene["campusBasis"] = "SIM-1 x/z/yaw/baseY, front -Y, right +X"
    scene["survey"] = fingerprint
    scene["stage"] = "detail" if detail else "white"
    mats = {}
    for label, mesh in groups(data, detail).items():
        old = collection.objects.get(label)
        obj = mesh.build(collection, label, mats, not detail)
        if old:
            old.data = obj.data
            old["pieces"] = mesh.count
            bpy.data.objects.remove(obj, do_unlink=True)
            old.data.name = label
    if detail:
        finish(collection, data, mats, folder)
    scene.view_settings.view_transform = "Standard"
    view = scene.display.shading
    view.light = "STUDIO"
    view.color_type = "MATERIAL"
    view.show_cavity = True
    view.cavity_type = "BOTH"
    bpy.context.view_layer.update()
    path = folder / (key + "-" + scene["stage"] + ".blend")
    if path.exists():
        raise FileExistsError(path)
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    print("Survey", key, scene["stage"], len(collection.objects), fingerprint)
    if detail:
        from refine import export

        export(collection, folder, key)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("folder", type=Path)
    ap.add_argument("--detail", action="store_true")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    build(args.folder.resolve(), args.detail)
