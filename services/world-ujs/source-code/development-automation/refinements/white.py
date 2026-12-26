from pathlib import Path
import json, sys
import bpy
import numpy as np
from mathutils import Vector
from math import radians
from mathutils import Matrix
args=sys.argv[sys.argv.index('--')+1:]
root=Path(args[0]).resolve()
source=Path('services/world-ujs/not-code/resources/江苏大学_轻量浏览.blend').resolve()
plan=json.loads((root/'geometry/plan.json').read_text(encoding='utf8'))
bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
bpy.context.preferences.filepaths.save_version=0
# Extract exact geometry in model space from the original Blender engineering file.
scene=bpy.context.scene
selected={}
for entry in plan:
    id=str(entry['id']).zfill(3)
    if id not in args[1:]:continue
    parts=[]
    names = [item['name'] for item in entry['objects']]
    if id == '011':
        # The site plan groups trees separately. These six original meshes
        # contain only the plum garden. Keep their trunks as planting anchors.
        names.extend('简模 · 梅树' + str(i) for i in range(6))
    if id == '017':
        # Keep the complete two source groups to check the offsets of the
        # seven library willows. Hide trees on the other waterways.
        names.extend('简模 · 垂柳' + str(i) for i in range(2))
    for name in names:
        o=scene.objects[name]
        m=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        m.transform(o.matrix_world)
        parts.append((name,m))
    selected[id]=parts
bpy.ops.object.select_all(action='SELECT')
for obj in list(bpy.data.objects):bpy.data.objects.remove(obj,do_unlink=True)
for c in list(bpy.data.collections):bpy.data.collections.remove(c)
for id, parts in selected.items():
    s=bpy.data.scenes.new(id+'-白模')
    s.unit_settings.system='NONE'
    s.render.engine='BLENDER_WORKBENCH'
    s.render.resolution_x=1100
    s.render.resolution_y=900
    s.render.resolution_percentage=100
    s.render.film_transparent=True
    s.render.image_settings.file_format='PNG'
    s.display.render_aa='8'
    s.display.shading.light='STUDIO'
    s.display.shading.color_type='SINGLE'
    s.display.shading.single_color=(0.91,0.91,0.91)
    s.display.shading.show_cavity=True
    s.display.shading.cavity_type='BOTH'
    s.display.shading.show_specular_highlight=False
    s.view_settings.view_transform='Standard'
    bounds=[]
    for name, mesh in parts:
        mesh.materials.clear()
        o=bpy.data.objects.new(name,mesh)
        s.collection.objects.link(o)
        if id == '017' and name.startswith('简模 · 垂柳'):
            o.hide_render = True
            o.hide_set(True, view_layer=s.view_layers[0])
            continue
        points=np.empty(len(mesh.vertices)*3,dtype='f')
        mesh.vertices.foreach_get('co',points)
        points=points.reshape(-1,3)
        bounds.append(points.min(axis=0))
        bounds.append(points.max(axis=0))
    lo=np.min(bounds,axis=0)
    hi=np.max(bounds,axis=0)
    center=Vector((lo+hi)*.5)
    extent=max(hi-lo)
    cams=[]
    for title,direction in (('front',(0,-1,0)),('rear',(0,1,0)),('left',(-1,0,0)),('right',(1,0,0)),('top',(0,0,1))):
        data=bpy.data.cameras.new(id+'-'+title)
        data.type='ORTHO'
        data.ortho_scale=float(extent)*1.32
        # At three times the span, the west river (029) is already
        # beyond 2,000 units. Include the far edge for all five views.
        data.clip_end=max(2000.,float(extent)*4)
        cam=bpy.data.objects.new(data.name,data)
        s.collection.objects.link(cam)
        cam.location=center+Vector(direction)*float(extent)*3
        if title!='top':cam.rotation_euler=(-Vector(direction)).to_track_quat('-Z','Y').to_euler()
        cams.append(cam)
    s.camera=cams[0]
    folder=root/'white'/id
    folder.mkdir(parents=True,exist_ok=True)
    bpy.data.libraries.write(str(folder/(id+'.blend')),{s},fake_user=True,compress=True)
    print('SAVED',id,lo,hi,flush=True)
    for cam in cams:
        # Long, shallow water surfaces need enough rows to show their
        # thickness in elevation. Maintain the same aspect and framing.
        factor=3 if cam!=cams[-1] and hi[2]-lo[2]<float(extent)*.001 else 1
        s.render.resolution_x=1100*factor
        s.render.resolution_y=900*factor
        s.camera=cam
        s.render.filepath=str(folder/(cam.name+'.png'))
        bpy.ops.render.render(write_still=True,scene=s.name)
        # A transparent PNG is syntactically valid but provides no evidence.
        image=bpy.data.images.load(s.render.filepath,check_existing=False)
        try:
            pixels=np.empty(len(image.pixels),dtype='f')
            image.pixels.foreach_get(pixels)
            if not np.any(pixels[3::4]>0):
                raise ValueError('Empty orthographic view '+cam.name)
            del pixels
        finally:
            bpy.data.images.remove(image)
