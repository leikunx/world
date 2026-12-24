"""Kunluan in metres. Local +Y north. Preserve editable building sections."""
import bpy,sys,math
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system='METRIC'
fine='detail' in sys.argv
materials={}
def part(label,color,verts,faces):
    mesh=bpy.data.meshes.new(label)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new('Kunluan_'+label,mesh)
    bpy.context.collection.objects.link(obj)
    if not fine: color='ebebe9'
    if color not in materials:
        mat=bpy.data.materials.new(color)
        mat.diffuse_color=tuple((int(color[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
        materials[color]=mat
    mesh.materials.append(materials[color])
    return obj
def block(label,x,y,z,w,d,h,color='e7dfcf'):
    pts=[(x+i*w/2,y+j*d/2,z+k*h) for k in (0,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    return part(label,color,pts,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
def wing(x,y,w,d,h=17):
    block('body',x,y,0,w,d,h)
    block('cornice',x,y,h,w+1,d+1,.45,'f5efde')
    a,b=w/2+.8,d/2+.8
    u,v=max(.12,a-b),max(.12,b-a)
    pts=[(x+i*r,y+j*s,h+.45+t) for r,s,t in [(a,b,0),(u,v,4)] for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    part('roof','ab482f',pts,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)])
    block('ridge',x,y,h+4.45,u*2+.35,v*2+.35,.18,'edb28d')
    if fine: facade(x,y,w,d,h)
def facade(x,y,w,d,h):
    for side in (-1,1):
        for k in range(4):
            for axis,span in enumerate([w,d]):
                n=round(span/3.6)
                for j in range(n):
                    offset=(j+.5)*span/n-span/2
                    def trim(label,z,b,t,hue,depth=.1,shift=0):
                        u,v=(x+offset+shift,y+side*(d/2+depth/2)) if axis==0 else (x+side*(w/2+depth/2),y+offset+shift)
                        block(label,u,v,z,b if axis==0 else depth,depth if axis==0 else b,t,hue)
                    sill=.88+k*4.18
                    trim('glass',sill,2.34,2.54,'405866')
                    trim('mullion',sill,.075,2.54,'d5d3c9',.14)
                    trim('transom',sill+1.88,2.35,.085,'e6dfd2',.14)
                    trim('sill',sill-.12,2.67,.12,'fbefe1',.23)
                    if k>0: trim('brick',sill-.78,2.35,.6,'b97258',.085)
                    if not k: trim('pier',0,.34,17,'eee5da',.2,span/n*.5)
    for edge in [-1,1]:
        block('fascia',x,y+edge*(d/2+.55),h+.35,w+1.42,.15,.18,'f8e2c0')
        block('fascia',x+edge*(w/2+.55),y,h+.35,.15,d+1.42,.18,'f8e2c0')
for side in [-1,1]:
    wing(0,side*58,78,15)
    wing(0,side*19,76,13)
    for edge in [-1,1]:
        wing(edge*32,side*50,14,16)
        block('gallery',edge*32,side*34,4,9,17,4,'d6cbbb')
        block('parapet',edge*32,side*34,8,10,17,.38,'f8efd9')
    wing(side*31,0,14,26)
    block('portal',0,side*66,0,13,3,18)
    block('west_entry',side*39,0,0,2,12,17)
    block('canopy',side*41,0,4.2,4,11,.42)
if fine:
    for side in (-1,1):
        y=side*67.55
        block('door',0,y,0,7,.22,12,'3b5262')
        for j in range(-3,4):
            block('pier',j*1.15,y+side*.2,0,.26,.32,12,'eee6dc')
        part('gable','e5dbcf', [(-6.5,y,18),(6.5,y,18),(0,y,22),(-6.5,y-side*5,18),(6.5,y-side*5,18),(0,y-side*5,22)],[(0,1,2),(5,4,3),(0,2,5,3),(2,1,4,5),(1,0,3,4)])
        block('entry_glass',side*40.15,0,0,.34,8,12,'374e5b')
        for j in range(-3,4):block('entry_pier',side*40.35,j*1.2,0,.45,.32,12)
        for edge in (-1,1):
            for j in range(-2,3):block('arcade',edge*32+j*1.85,side*34,0,.39,.39,4)
            for j in range(-3,4):
                block('skylight',j*8,side*19,21.49,2.45,3.8,.23,'526f78')
    # Merge by finish for browser draw calls. Separate meshes remain editable by loose parts.
    for mat in list(materials.values()):
        bpy.ops.object.select_all(action='DESELECT')
        group=[o for o in bpy.context.scene.objects if o.active_material==mat]
        if not group: continue
        for obj in group: obj.select_set(True)
        bpy.context.view_layer.objects.active=group[0]
        if len(group)>1: bpy.ops.object.join()
        group[0].name='Kunluan_'+mat.name
out='Kunluan-'+('detail' if fine else 'white')
bpy.ops.wm.save_as_mainfile(filepath=str(Path('models',out+'.blend').resolve()))
bpy.ops.export_scene.gltf(filepath=str(Path('models',out+'.glb').resolve()),export_format='GLB',export_yup=True)
