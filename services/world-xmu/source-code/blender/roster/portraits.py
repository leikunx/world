"""Render transparent game-avatar portraits from the coloured runtime GLBs.

Run with Blender --background -t 3 --factory-startup --python-exit-code 1
-P source-code/blender/roster/portraits.py -- --out /path/to/art/portraits.
Use portraits_atlas.py to pack the menu texture from these PNGs.
"""

import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from portraits_roster import ASSETS, character_ids

SIZE = (640, 800)
YAW = {
    'lanyu': -20, 'qingxian': 17, 'changfeng': -15, 'linling': 23,
    'lingchuan': -23, 'tingxue': 19, 'yanfei': -17, 'qitang': 17,
    'chenzhou': -19, 'yelan': 18, 'linyu': -16, 'zhiqing': 16,
}


def import_avatar(source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    scene = bpy.context.scene
    rigs = [obj for obj in scene.objects if obj.type == 'ARMATURE' and 'Head' in obj.data.bones]
    if len(rigs) != 1:
        raise ValueError(f'Expected one rig with a Head bone in {source}')
    rig = rigs[0]
    for obj in scene.objects:
        obj.animation_data_clear()
    rig.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    return scene, rig


def frame(scene, rig, name):
    head = rig.matrix_world @ rig.data.bones['Head'].head_local
    vertices = []
    for obj in scene.objects:
        if obj.type != 'MESH':
            continue
        group = obj.vertex_groups.get('Head')
        if name == 'changfeng' and group is not None:
            points = (obj.matrix_world @ vertex.co for vertex in obj.data.vertices
                      if any(g.group == group.index and g.weight > .45 for g in vertex.groups))
            vertices.extend(point for point in points if point.z > head.z)
        else:
            points = (obj.matrix_world @ vertex.co for vertex in obj.data.vertices)
            vertices.extend(point for point in points if abs(point.x - head.x) < .16 and point.z > head.z)
    if not vertices:
        raise ValueError(f'No geometry around the Head bone of {name}')
    top = max(p.z for p in vertices)
    if name == 'changfeng':
        span = max(.70, (top - head.z) * 1.14 + .19)
    else:
        span = max(.50, (top - head.z) * 1.03 + .245)
    target = Vector((head.x, head.y - .034, top - span * .456))
    return target, span, top


def area(scene, name, target, offset, power, size, color, yaw):
    data = bpy.data.lights.new(name, 'AREA')
    lamp = bpy.data.objects.new(name, data)
    scene.collection.objects.link(lamp)
    data.shape = 'DISK'
    data.energy, data.size, data.color = power, size, color
    x, y, z = offset
    c, s = math.cos(yaw), math.sin(yaw)
    lamp.location = target + Vector((c*x - s*y, s*x + c*y, z))
    lamp.rotation_euler = (target - lamp.location).to_track_quat('-Z', 'Y').to_euler()


def studio(scene, target, span, name, samples):
    scene.world = bpy.data.worlds.new('Portrait lighting')
    scene.world.use_nodes = True
    world = scene.world.node_tree.nodes.get('Background')
    world.inputs[0].default_value = (.83, .90, 1, 1)
    world.inputs[1].default_value = .27
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = -.23
    camera = bpy.data.cameras.new('Portrait camera')
    scene.camera = bpy.data.objects.new('Portrait camera', camera)
    scene.collection.objects.link(scene.camera)
    camera.type = 'ORTHO'
    camera.ortho_scale = span
    camera.clip_start = .01
    camera.clip_end = 18
    yaw = math.radians(YAW.get(name, 0))
    pitch = math.radians(1.5)
    direction = Vector((math.sin(yaw)*math.cos(pitch), -math.cos(yaw)*math.cos(pitch), math.sin(pitch)))
    scene.camera.location = target + direction * 4
    scene.camera.rotation_euler = (target - scene.camera.location).to_track_quat('-Z', 'Y').to_euler()
    light_target = target + Vector((0, 0, span * .12))
    area(scene, 'Softbox', light_target, (-.74, -1.15, .94), 73, 1.25, (1, .91, .82), yaw)
    area(scene, 'Fill', light_target, (.89, -1.11, .22), 24, 1.46, (.80, .90, 1), yaw)
    area(scene, 'Rim', light_target, (.75, .68, .75), 92, .82, (.72, .86, 1), yaw)
    area(scene, 'Bounce', light_target, (-.59, -.26, -.48), 9, .91, (1, .84, .73), yaw)


def render(source, target_file, name, samples):
    scene, rig = import_avatar(source)
    target, span, top = frame(scene, rig, name)
    studio(scene, target, span, name, samples)
    scene.render.filepath = str(target_file)
    bpy.ops.render.render(write_still=True)
    print(f'{name}: crown {top:.3f} m, portrait span {span:.3f} m', flush=True)
    return {'span': span, 'yaw': YAW.get(name, 0)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--assets', type=Path, default=ASSETS)
    parser.add_argument('--samples', type=int, default=20)
    parser.add_argument('--only', nargs='+', choices=character_ids())
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if args.samples < 1:
        parser.error('--samples must be positive')
    order = character_ids()
    names = args.only or order
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    report = out / 'sources.json'
    previous = json.loads(report.read_text(encoding='utf-8')) if args.only and report.exists() else {}
    details = previous.get('models', {})
    with TemporaryDirectory(prefix='.portraits-', dir=out) as tmp:
        staging = Path(tmp)
        # Snapshot the assets once when a second process is exporting updated GLBs.
        copies = {}
        for name in names:
            source = args.assets / f'{name}.glb'
            content = source.read_bytes()
            copy = staging / source.name
            copy.write_bytes(content)
            copies[name] = (copy, sha256(content).hexdigest())
        for name in names:
            copy, digest = copies[name]
            image = staging / f'{name}.png'
            framing = render(copy, image, name, args.samples)
            details[name] = {'sha256': digest, 'pngSha256': sha256(image.read_bytes()).hexdigest(), **framing}
        manifest = staging / report.name
        manifest.write_text(json.dumps({'order': order, 'size': SIZE, 'models': details}, indent=2) + '\n',
                            encoding='utf-8')
        for name in names:
            png = f'{name}.png'
            (staging / png).replace(out / png)
        manifest.replace(report)


if __name__ == '__main__':
    main()
