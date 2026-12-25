"""White models and instanced three.js parts. Blender Z up, front -Y."""
from pathlib import Path
from math import cos, sin, pi, sqrt
import json
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.use_file_compression = True

def reset(code):
    global col, mesh, output, folder
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1
    col = bpy.data.collections.new(code)
    bpy.context.scene.collection.children.link(col)
    folder = root / 'models' / 'exterior' / code
    folder.mkdir(exist_ok=True, parents=True)
    mesh = bpy.data.meshes.new('unit')
    mesh.from_pydata([(x*.5,y*.5,z*.5) for z in (-1,1) for y in (-1,1) for x in (-1,1)], [],
                     [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)])
    mesh.update()
    assert all(pol.normal.dot(pol.center)>0 for pol in mesh.polygons)
    output = {}
    global shapes
    shapes = {}
    # Separate neutral values make overlapping members legible in the
    # orthographic workbench exports. These are not final materials.

def box(label, x,y,z, w,d,h, surface='stucco', tier=0, angle=0, slope=0):
    assert min(w,d,h)>0 and z>=h*.5-.001, label
    key = surface
    if key not in shapes:
        part = mesh.copy()
        part.name = surface
        if surface.startswith("round") or surface in ("hexbase","hexroof"):
            import bmesh
            bm = bmesh.new()
            hexagonal = surface.startswith("hex")
            bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,
                                  segments=6 if hexagonal else 20,
                                  radius1=.5, radius2=.024 if surface=="hexroof" else .5, depth=1)
            # The runtime instance uses the full axis-aligned size.
            if hexagonal:
                for i in (0,1):
                    extent=max(abs(v.co[i]) for v in bm.verts)
                    for v in bm.verts:v.co[i]*=.5/extent
            bm.to_mesh(part)
            bm.free()
        slot = bpy.data.materials.new(surface)
        gray = {'oxide':.47,'sandbrick':.74,'darkpane':.21,'iron':.32,'glass':.26,'steel':.38,'roof':.59,'shadow':.18,'tiles':.55,
                'hexbase':.61, 'hexroof':.45, 'roundstone':.69, 'stone':.61,'brick':.45,'bench':.35,'deck':.56,'mat':.32,
                'bankCore':.15,'bankCap':.39,'granite':.54,'blueStone':.42,
                'warmStone':.69,'railTube':.72,'screen':.38,'roundwood':.34,'frame':.53,'plaque':.22,
                'timber':.33,'trim':.63,'capping':.62}.get(surface,.84)
        slot.diffuse_color = (gray,gray,gray,1)
        part.materials.append(slot)
        shapes[key] = part
    obj = bpy.data.objects.new(label, shapes[key])
    col.objects.link(obj)
    obj.location = (x,y,z)
    obj.rotation_euler = (0,-slope,angle)
    obj.scale = (w,d,h)
    obj['face'] = surface
    obj['tier'] = tier
    return obj

def bounds():
    bpy.context.view_layer.update()
    v = [a.matrix_world @ Vector(t) for a in bpy.context.scene.objects
         if a.type=='MESH' for t in a.bound_box]
    return [round(f(c[i] for c in v),4) for f in (min,max) for i in range(3)]

def export(code):
    master = str(folder/'white.blend')
    bpy.context.view_layer.update()
    names = [a.name for a in col.objects]
    frame = bounds()
    assert frame[2] > -.01
    bpy.ops.wm.save_as_mainfile(filepath=master, compress=True)
    bpy.ops.wm.open_mainfile(filepath=master, load_ui=False, use_scripts=False)
    assert bounds() == frame
    objects = bpy.data.collections[code].objects
    # Read transforms back after re-opening. Unit cube -> three.js kit instance.
    for name in names:
        obj = objects[name]
        x,y,z = obj.location
        w,d,h = obj.scale
        rx,ry,rz = obj.rotation_euler
        assert abs(rx)<.001
        slot = obj["face"] + str(obj["tier"])
        group = output.setdefault(slot,[])
        group.append([round(value,4) for value in [x,z,-y,w,h,d,rz,-ry]])
    model = folder/'white.glb'
    bpy.ops.export_scene.gltf(filepath=str(model), export_format='GLB',
                              export_yup=True, export_cameras=False, export_lights=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(model))
    readback = bounds()
    count = sum(a.type=='MESH' for a in bpy.context.scene.objects)
    assert len(names)==count and max(abs(a-b) for a,b in zip(frame,readback))<.001
    print("ZZ_EXTERIOR_OK", code, frame, count, flush=True)
    return output

survey = root/'data'/'survey'
def write(name, content):
    (survey/name).write_text(json.dumps(content,sort_keys=True,separators=(',',':'))+'\n')
