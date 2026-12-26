"""Build an editable Sculta-derived avatar and export a skinned Three.js GLB.

Blender --background --factory-startup --python-exit-code 1 -P build.py -- lanyu
Use --preview /path/to/review to keep pre-approval builds outside game assets.
"""

import argparse
from hashlib import sha256
import json
from importlib import import_module
from math import pi
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Quaternion

DIRECTORY = Path(__file__).resolve().parent
SERVICE = DIRECTORY.parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(DIRECTORY))

import brocade
import fibre
import mantle
import tresses
import uniform
from contact_light import bake_contacts
from geometry import import_parts, optimize_parts
from landmarks import SERIES, measurements
from motion import create_actions, create_rig
from palette import apply_palette
from pilot_detail import finish_tailoring, prepare as prepare_pilot
from refinement import bending_topology, refine_lanyu
from skinning import Skin
from sword_detail import finish_lingchuan, prepare_lingchuan


def initialize():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    scene.world = bpy.data.worlds.new("Avatar study")
    scene.world.color = (.145, .153, .173)
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 0, 30
    bpy.context.preferences.filepaths.save_version = 0
    return scene


def export_avatar(target, parts, rig):
    # Join at export time so the editable version retains its individual pieces.
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.object.select_set(True)
    bpy.context.view_layer.objects.active = parts[0].object
    bpy.ops.object.join()
    body = bpy.context.object
    body.name = body.data.name = "Avatar"
    rig.select_set(True)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        use_selection=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_force_sampling=True,
        export_frame_range=False,
        export_skins=True,
        export_yup=True,
        export_materials="EXPORT",
        export_vertex_color="MATERIAL",
        export_all_vertex_colors=False,
        export_texcoords=True,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
    )


def configure_editor(rig, parts):
    bpy.ops.object.select_all(action="DESELECT")
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    rig.show_in_front = True
    spans = [part.maximum.z for part in parts]
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            view = area.spaces.active
            view.shading.color_type = "MATERIAL"
            view.overlay.show_floor = False
            view.overlay.show_axis_x = False
            view.overlay.show_axis_y = False
            view.region_3d.view_location = (0, 0, max(spans) * .52)
            view.region_3d.view_distance = 3.27
            view.region_3d.view_perspective = "ORTHO"
            view.region_3d.view_rotation = Quaternion((1, 0, 0), pi / 2)


def build(character, source, project, asset, budget, reference):
    scene = initialize()
    parts = import_parts(source)
    if not parts:
        raise ValueError(f"No avatar pieces found in {source}")
    input_triangles = sum(part.triangles for part in parts)
    inputs = measurements(character, parts)
    detail_path = DIRECTORY / f"{character}_detail.py"
    detail = import_module(detail_path.stem) if detail_path.exists() else None
    portrait_path = DIRECTORY / "portrait_refine.py"
    if portrait_path.exists():
        import_module(portrait_path.stem).refine_portrait(character, parts)
    if character == "lanyu":
        prepare_pilot(parts)
        refine_lanyu(parts, inputs)
    elif character == "lingchuan":
        prepare_lingchuan(parts)
    elif detail is not None:
        detail.prepare(parts)
    optimize_parts(parts, budget - 2500)
    bpy.context.view_layer.update()
    palette = apply_palette(character, [part.object for part in parts])
    if character == "lanyu":
        finish_tailoring(parts, palette)
    elif character == "lingchuan":
        finish_lingchuan(parts, inputs, palette)
    elif detail is not None and hasattr(detail, "finish"):
        detail.finish(parts, inputs, palette)
    for layer in (brocade, mantle, uniform, tresses):
        layer.embellish(character, parts, inputs, palette)
    bending_topology(parts, inputs)
    for part in parts:
        mesh = part.object.data
        if mesh.validate(clean_customdata=False):
            print(f"Repaired mesh topology on {part.object.name}", flush=True)
        mesh.calc_loop_triangles()
    triangles = sum(len(part.object.data.loop_triangles) for part in parts)
    if triangles > budget + 1500:
        raise ValueError(f"Joint topology raised the geometry count to {triangles}, above {budget + 1500}")
    rig = create_rig(character, inputs)
    skin = Skin(inputs)
    for part in parts:
        skin.bind(part, rig)
    if character == "tingxue":
        # Correct the lower folds while retaining their existing articulation.
        detail.fit_stride(parts)

    brocade.inherit_stitch_weights([part.object for part in parts])
    bake_contacts(parts)
    with TemporaryDirectory(prefix="hair-") as tiles:
        fibre.embellish(character, parts, inputs, palette, Path(tiles) / "hair-fibre.png")
    create_actions(rig, SERIES[character])
    # Importers must see the neutral bind matrix; the editor opens at rest too.
    rig.animation_data.action = None
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    scene.frame_set(0)
    scene["character"] = character
    scene["sculta_sha256"] = sha256(source.read_bytes()).hexdigest()
    if reference is not None:
        scene["design_reference_sha256"] = sha256(reference.read_bytes()).hexdigest()
    configure_editor(rig, parts)
    before = {
        "character": character,
        "parts": len(parts),
        "sourceTriangles": input_triangles,
        "triangles": triangles,
        "measurementMeters": {key: list(value) for key, value in inputs.items()},
        "weightRegions": {part.object.name: part.object["weight_region"] for part in parts},
    }
    for target in (project, asset):
        target.parent.mkdir(parents=True, exist_ok=True)

    with TemporaryDirectory(prefix=".roster-", dir=project.parent) as tmp:
        staged_project = Path(tmp) / project.name
        bpy.ops.wm.save_as_mainfile(filepath=str(staged_project), compress=True)
        with TemporaryDirectory(prefix=".roster-", dir=asset.parent) as export_dir:
            staged_asset = Path(export_dir) / asset.name
            export_avatar(staged_asset, parts, rig)
            before["assetBytes"] = staged_asset.stat().st_size
            staged_asset.replace(asset)
            staged_project.replace(project)
    return before


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("character", choices=SERIES)
    parser.add_argument("--preview", type=Path, help="Build into a review folder.")
    parser.add_argument("--source", type=Path, help="Use a different Sculta GLB input.")
    parser.add_argument("--reference", type=Path, help="Verified design board to record in the source project.")
    parser.add_argument("--report", type=Path, help="Write the geometry and skinning summary.")
    parser.add_argument("--triangles", type=int, default=44000)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    character = args.character
    source = args.source or SERVICE / "models" / "skyblade" / f"{character}.glb"
    project_dir = args.preview or SERVICE / "models" / "roster"
    asset_dir = args.preview or SERVICE / "source-code/frontend-web-ux/public/assets"
    report = build(
        character, source.resolve(), project_dir.resolve() / f"{character}.blend",
        asset_dir.resolve() / f"{character}.glb", args.triangles, args.reference,
    )
    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(f"{character} {report['parts']} pieces, {report['sourceTriangles']} → {report['triangles']} tris, {report['assetBytes']} bytes", flush=True)


if __name__ == "__main__":
    main()
