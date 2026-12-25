"""Open a retained fine.blend, compare it with the exported fine.glb, then
isolate only the authored building parts for the five orthographic views.

Use as the first --python argument before five_views.py in a background
Blender command. No changes to the source scene are saved.
"""
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
import bpy

source = Path(bpy.data.filepath)
code = source.parent.name
assert code.isdigit() and source.name == "fine.blend"
assert not any(i.packed_file for i in bpy.data.images), "External reference in master"
model = source.with_suffix(".glb")


def manifest(pieces):
    bpy.context.view_layer.update()
    groups = defaultdict(list)
    for obj in pieces:
        assert obj.type == "MESH" and obj.get("wing"), obj.name
        groups[obj["wing"]].append(obj)
    result = {}
    for name, meshes in groups.items():
        points = [o.matrix_world @ Vector(p) for o in meshes for p in o.bound_box]
        count = sum(len(o.data.loop_triangles) for o in meshes)
        bounds = [f(p[k] for p in points) for f in (min, max) for k in range(3)]
        assert count and len(bounds) == 6
        result[name] = (count, bounds)
    assert result
    return result


def building():
    return [o for o in bpy.context.scene.objects if o.get("wing")]


before = manifest(building())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(model))
after = manifest(bpy.context.scene.objects)
assert before.keys() == after.keys()
for wing, (triangles, bounds) in before.items():
    size, frame = after[wing]
    assert triangles == size, (wing, size, triangles)
    assert max(abs(a-b) for a, b in zip(bounds, frame)) < .001, (wing, bounds, frame)
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
assert manifest(building()) == before
parts = bpy.data.collections.new(code)
for obj in building():
    parts.objects.link(obj)
print("ZZ_FINE_OK", code, len(before), sum(v[0] for v in before.values()), flush=True)
