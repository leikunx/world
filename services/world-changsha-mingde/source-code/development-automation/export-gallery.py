"""Bake local occlusion and export the static 034 gallery bronze from Blender 4.5.

Use --background --factory-startup --disable-autoexec <034-detail.blend>
--python-exit-code 1 --python export.py -- <new.glb>. The source is never saved.
"""
import math
import sys
from pathlib import Path

import json
import struct
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUTPUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
if OUTPUT.exists() or OUTPUT.suffix != ".glb":
    raise ValueError("Choose a new GLB path")
if bpy.context.scene.unit_settings.scale_length != 1:
    raise ValueError("Expected metres")
collection = bpy.data.collections["034-seated"]
graph = bpy.context.evaluated_depsgraph_get()
points, faces, smooth, tones = [], [], [], []
for source in sorted(collection.objects, key=lambda o:o.name):
    if source.type != "MESH" or source.hide_render:
        raise ValueError(source.name)
    for modifier in source.modifiers:
        if modifier.type == "BEVEL":
            modifier.segments=1
            if source.name.startswith(("seat-brace", "wood-leg", "wood-arm-support", "back-stile")):
                modifier.show_viewport=False
    if source.name.split(".")[0] in ("robe","head","sleeve"):
        modifier = source.modifiers.new("Small-screen export", "DECIMATE")
        modifier.ratio=.66 if source.name=="head" else .48
    graph.update()
    evaluated = source.evaluated_get(graph)
    part = evaluated.to_mesh()
    start = len(points)
    # Millimetre-scale steps keep small highlights on wire rims and collar seams.
    for v in part.vertices:
        points.append(tuple(round(a * 4096) / 4096 for a in evaluated.matrix_world @ v.co))
    for face in part.polygons:
        faces.append([i + start for i in face.vertices])
        smooth.append(face.use_smooth)
    tones.extend([tuple(source.active_material.diffuse_color[:3])]*len(part.vertices))
    evaluated.to_mesh_clear()
mesh = bpy.data.meshes.new("gallery-cast")
mesh.from_pydata(points, [], faces)
mesh.update()
if mesh.validate():
    raise ValueError("Invalid mesh")
for poly, continuous in zip(mesh.polygons, smooth):
    poly.use_smooth = continuous
tree = BVHTree.FromPolygons(points, faces)
# A fixed cosine-weighted hemisphere for the seat, cuffs and deep drapery.
count = 32
hemi = []
for i in range(count):
    t = (i+.5)/count
    angle = i*math.pi*(3-math.sqrt(5))
    hemi.append(Vector((math.cos(angle)*math.sqrt(t), math.sin(angle)*math.sqrt(t),math.sqrt(1-t))))
paint = mesh.color_attributes.new(name="Cast", type="BYTE_COLOR",domain="POINT")
mesh.color_attributes.active_color = paint
for v, tone in zip(mesh.vertices, tones):
    n = v.normal.normalized()
    if n.length_squared < .98:
        raise ValueError("Bad vertex normal " + str(v.index))
    frame = n.to_track_quat('Z', 'Y')
    p = v.co + .00045*n
    hits = 0
    for d in hemi:
        distance = tree.ray_cast(p,frame @ d,.267)[3]
        if distance is not None:
            hits+=1-math.sqrt(distance/.267)
    ao=max(.094,(1-hits/count)**2)
    paint.data[v.index].color = (*(a*ao for a in tone),1.)
mesh.update()
piece = bpy.data.objects.new("gallery-cast",mesh)
bpy.context.scene.collection.objects.link(piece)
bpy.ops.object.select_all(action="DESELECT")
piece.select_set(True)
bpy.context.view_layer.objects.active=piece
bpy.context.view_layer.update()
dims = piece.dimensions.copy()
if len(mesh.vertices)>30000 or not (1.5<dims.x<1.85 and 1.1<dims.y<1.31 and 2.12<dims.z<2.24):
    raise ValueError(f"Unexpected model dimensions {dims}")
print('SOURCE',len(collection.objects),len(points),len(faces),dims)
bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format="GLB",use_selection=True,
     export_yup=True,export_normals=True,export_texcoords=False,
     export_materials="NONE",export_vertex_color="ACTIVE",export_animations=False,
     export_cameras=False,export_lights=False)
# Preserve component types. Rounding to a 1/4096 step changes a unit
# normal by at most 0.000212. Its length remains within glTF tolerance.
data=bytearray(OUTPUT.read_bytes())
length=struct.unpack_from("<I",data,12)[0]
info=json.loads(data[20:20+length])
normal=info["meshes"][0]["primitives"][0]["attributes"]["NORMAL"]
a=info["accessors"][normal]
view=info["bufferViews"][a["bufferView"]]
assert "byteStride" not in view and a["componentType"]==5126 and a["type"]=="VEC3"
start=length+28+view.get("byteOffset",0)+a.get("byteOffset",0)
for at in range(start,start+12*a["count"],12):
    vec=struct.unpack_from("<3f",data,at)
    compressed=[round(v*4096)/4096 for v in vec]
    assert abs(Vector(compressed).length-1)<.00025
    struct.pack_into("<3f",data,at,*compressed)
OUTPUT.write_bytes(data)
# Confirm units and orientation with Blender's own reader.
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(OUTPUT))
result=bpy.context.scene.objects["gallery-cast"]
assert (result.dimensions-dims).length<.001, result.dimensions
assert len(result.data.color_attributes)==1
print("REOPENED",len(result.data.vertices),len(result.data.polygons),result.dimensions,OUTPUT.stat().st_size)
