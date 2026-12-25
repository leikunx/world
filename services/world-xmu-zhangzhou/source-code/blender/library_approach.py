"""011. Author and reopen the grey study of the stairs and both ramps."""
import bpy, sys, json
from pathlib import Path
from mathutils import Vector
from collections import defaultdict
sys.path.insert(0, str(Path(__file__).resolve().parent))
from approach_parts import build, layout, source

spec=layout()
code='011'
dst=source.parents[2]/'models/exterior'/code
dst.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
collection=bpy.data.collections.new(code)
bpy.context.scene.collection.children.link(collection)
groups=defaultdict(lambda:([],[]))


def part(color,v,f):
    points,faces=groups[color]
    base=len(points)
    points.extend(v)
    faces.extend(tuple(i+base for i in face) for face in f)


build(spec,part)
for key,(vertices,faces) in groups.items():
    mesh=bpy.data.meshes.new(key)
    mesh.from_pydata(vertices,[],faces)
    assert not mesh.validate()
    mesh.update()
    m=bpy.data.materials.new(key)
    tone=dict(stone=.521,ramp=.34,green=.18,salt=.78,sand=.69)[key]
    m.diffuse_color=(tone,tone,tone,1)
    mesh.materials.append(m)
    collection.objects.link(bpy.data.objects.new(key,mesh))


def read():
    bpy.context.view_layer.update()
    parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
    corners=[o.matrix_world@Vector(p) for o in parts for p in o.bound_box]
    return (sum(len(o.data.loop_triangles) for o in parts),
            [round(f(p[j] for p in corners),4) for f in (min,max) for j in range(3)])


original=read()
bpy.ops.wm.save_as_mainfile(filepath=str(dst/'white.blend'),compress=True)
bpy.ops.wm.open_mainfile(filepath=str(dst/'white.blend'),load_ui=False,use_scripts=False)
assert original==read()
bpy.ops.export_scene.gltf(filepath=str(dst/'white.glb'),export_format='GLB',export_yup=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dst/'white.glb'))
assert read()==original, (read(),original)
source.write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n')
print("ZZ_EXTERIOR_OK",code,original,flush=True)
