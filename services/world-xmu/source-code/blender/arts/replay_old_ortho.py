"""Replay the 66 frozen Arts sandbox orthographic views in an open Arts blend."""

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import sys

import bpy
from mathutils import Matrix, Vector


SERVICE = Path(__file__).resolve().parents[3]
DATASET = SERVICE / "test/dataset"
# Freeze the IDs and expectations independently of any run's pass/fail statuses.
CRITERIA = "6c50911cb7583416dcb53f25a1d78803515c2bc658686c34c97f3a09ea046472"


def read_json(path):
    return json.loads(path.read_bytes())


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def load_views():
    views = {}
    for place in range(411, 431):
        for rule_path in sorted(DATASET.glob(f"{place}-*/02-标准视图/*/验收标准.json")):
            for rule in read_json(rule_path):
                if rule["等级"] != "C" or rule["维度"] != "空间":
                    continue
                id_ = rule["编号"]
                match = re.fullmatch(rf"{place}-投影([1-9][0-9]*)", id_)
                if not match or id_ in views:
                    raise ValueError(f"Unexpected criterion {id_}: {rule_path}")
                stem = f"{place}-{int(match[1]):02d}"
                folder = rule_path.parent
                camera_path = folder / "相机参数.json"
                camera = read_json(camera_path)
                if (
                    camera["机位键"] != f"增补-{stem}"
                    or camera["投影"] != "正交"
                    or camera["坐标版本"] != "SIM-1"
                    or camera["分辨率"] != [1440, 1080]
                    or camera["镜头偏移"] != [0, 0]
                    or camera["畸变校正"] != "无"
                ):
                    raise ValueError(f"Unexpected frozen camera: {camera_path}")
                features = read_json(folder / "特征描述.json")
                refs = [r for r in features["参考图"] if r["来源"] == "沙盘"]
                reference = folder / "模型参考.webp"
                digest = sha256(reference)
                if len(refs) != 1 or digest != refs[0]["摘要"]:
                    raise ValueError(f"Frozen image hash does not match: {reference}")
                views[id_] = {
                    "id": id_,
                    "stem": stem,
                    "criterion": rule["预期"],
                    "feature": features["观察点"][0],
                    "reference": str(reference.relative_to(SERVICE)),
                    "reference_sha256": digest,
                    "camera_file": str(camera_path.relative_to(SERVICE)),
                    "camera_sha256": sha256(camera_path),
                    "frozen_camera": camera,
                }
    criteria = sorted((id_, row["criterion"]) for id_, row in views.items())
    digest = hashlib.sha256(json.dumps(criteria, ensure_ascii=False).encode("utf-8")).hexdigest()
    if len(views) != 66 or digest != CRITERIA:
        raise ValueError(f"Expected all 66 frozen criteria, got {len(views)}")
    return sorted(views.values(), key=lambda row: row["stem"])


def setup_render(scene):
    scene.frame_set(1)
    scene.timeline_markers.clear()
    render = scene.render
    render.engine = "BLENDER_WORKBENCH"
    render.resolution_percentage = 100
    render.pixel_aspect_x = render.pixel_aspect_y = 1
    render.use_border = render.use_compositing = render.use_sequencer = False
    render.film_transparent = True
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA"
    render.image_settings.color_depth = "8"
    scene.display.render_aa = "FXAA"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_shadows = True
    shading.show_backface_culling = False
    shading.show_specular_highlight = False
    scene.view_settings.view_transform = "Standard"
    lens = bpy.data.cameras.new("Frozen Arts orthographic view")
    lens.type = "ORTHO"
    camera = bpy.data.objects.new(lens.name, lens)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return camera


def aim_camera(scene, camera, row, origin):
    x0, z0, _, h0 = origin
    ref = row["frozen_camera"]

    def point(p):
        return Vector((p[0] - x0, z0 - p[2], p[1] - h0))

    def inverse_point(p):
        return [p[0] + x0, p[2] + h0, z0 - p[1]]

    eye = point(ref["位置"])
    target = point(ref["目标"])
    forward = (target - eye).normalized()
    ux, uy, uz = ref["上方向"]
    ref_up = Vector((ux, -uz, uy)).normalized()
    right = forward.cross(ref_up).normalized()
    up = right.cross(forward).normalized()
    rotation = Matrix((right, up, -forward)).transposed().to_4x4()
    rotation.translation = eye
    camera.matrix_world = rotation

    render = scene.render
    width, height = ref["分辨率"]
    render.resolution_x, render.resolution_y = width, height
    lens = camera.data
    lens.ortho_scale = ref["正交高度"] * width / height
    lens.clip_start, lens.clip_end = ref["裁面米"]
    lens.shift_x, lens.shift_y = ref["镜头偏移"]
    bpy.context.view_layer.update()

    actual = camera.matrix_world
    actual_eye = actual.translation
    actual_up = actual.to_3x3().col[1]
    actual_forward = -actual.to_3x3().col[2]
    actual_target = actual_eye + actual_forward * (target - eye).length
    frame = lens.view_frame(scene=scene)
    frame_width = max(p.x for p in frame) - min(p.x for p in frame)
    frame_height = max(p.y for p in frame) - min(p.y for p in frame)
    eye_sim = inverse_point(actual_eye)
    target_sim = inverse_point(actual_target)
    up_sim = [actual_up.x, actual_up.z, -actual_up.y]
    errors = {
        "eye_m": math.dist(eye_sim, ref["位置"]),
        "target_m": math.dist(target_sim, ref["目标"]),
        "up_vector": math.dist(up_sim, ref["上方向"]),
        "width_m": abs(frame_width - ref["正交高度"] * width / height),
        "height_m": abs(frame_height - ref["正交高度"]),
        "clip_m": max(abs(v - r) for v, r in zip((lens.clip_start, lens.clip_end), ref["裁面米"])),
    }
    if max(errors.values()) > 0.001:
        raise ValueError(f"Frozen projection differs for {row['id']}: {errors}")
    return {
        "blender_eye": list(actual_eye),
        "blender_target": list(actual_target),
        "blender_up": list(actual_up),
        "sim1_eye": eye_sim,
        "sim1_target": target_sim,
        "sim1_up": up_sim,
        "orthographic_frame_m": [frame_width, frame_height],
        "resolution_px": [width, height],
        "clip_m": [lens.clip_start, lens.clip_end],
        "lens_shift": [lens.shift_x, lens.shift_y],
        "roundtrip_error": errors,
    }


def render_view(scene, camera, row, origin, output):
    row["replayed_camera"] = aim_camera(scene, camera, row, origin)
    image = output / f"{row['stem']}.png"
    scene.render.filepath = str(image)
    if "FINISHED" not in bpy.ops.render.render(write_still=True, scene=scene.name):
        raise RuntimeError(f"Render failed for {row['id']}")
    with image.open("rb") as stream:
        header = stream.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n" or list(struct.unpack(">II", header[16:24])) != row["frozen_camera"]["分辨率"]:
        raise ValueError(f"Unexpected image format or dimensions: {image}")
    row["image"] = image.name
    row["image_sha256"] = sha256(image)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True,
                        help="A new directory outside the frozen dataset")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])
    output = args.output.resolve()
    if output == DATASET or DATASET in output.parents or output.exists():
        parser.error("Choose an unused directory outside test/dataset")
    if not bpy.app.background or not bpy.data.filepath:
        raise RuntimeError("Open the Arts .blend in Blender background mode")
    source = Path(bpy.data.filepath).resolve()
    source_hash = sha256(source)
    scene = bpy.context.scene
    origin = list(scene.get("frameSIM1", []))
    if len(origin) != 4 or not all(map(math.isfinite, origin)) or origin[2] != 0:
        raise ValueError("Expected the Arts scene's metre-based frameSIM1 [X0, Z0, 0, base]")
    if not math.isclose(scene.unit_settings.scale_length, 1):
        raise ValueError("Expected one Blender unit per metre")

    views = load_views()
    mesh_names = sorted(obj.name for obj in scene.objects if obj.type == "MESH" and not obj.hide_render)
    output.mkdir(parents=True, exist_ok=False)
    camera = setup_render(scene)
    for row in views:
        render_view(scene, camera, row, origin, output)
    if sha256(source) != source_hash:
        raise RuntimeError("Source blend changed during replay")

    report = {
        "status": "估算对照",
        "source": source.name,
        "source_sha256": source_hash,
        "blender": bpy.app.version_string,
        "frame": scene.frame_current,
        "frameSIM1": origin,
        "point_transform": "(X-X0, Z0-Z, Y-base)",
        "direction_transform": "(X, -Z, Y)",
        "extra_registration_translation_m": [0, 0, 0],
        "extra_registration_rotation_deg": 0,
        "registration_limit": "旧楼底零和新版游戏地坪的高程关系未经独立控制点校核。",
        "scene_scope": "仅渲染源工程内对象，透明区域表示源工程无可见几何。",
        "mesh_names": mesh_names,
        "count": len(views),
        "views": views,
    }
    (output / "replay.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Replayed {len(views)} frozen orthographic views in {output}")


if __name__ == "__main__":
    main()
