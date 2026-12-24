"""XA 383143. Map-local metres, +z south, converted to Blender Z-up."""
import bpy, math, sys, bmesh
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system="METRIC"
stone="dfdbd0"
brick="963e35"
steel="36444d"
glass="526875"
silver="c6c8ca"
groups={}
def beam(group,color,p,q,width,depth=None):
    a,b=Vector(p),Vector(q)
    v=(b-a).normalized()
    u=v.cross(Vector((0,0,1)))
    if u.length<.01: u=Vector((1,0,0))
    u.normalize()
    n=v.cross(u)*(depth or width)/2
    u*=width/2
    verts,faces=groups.setdefault((group,color),([],[]))
    k=len(verts)
    for end in [a,b]:
        for delta in [u+n,-u+n,-u-n,u-n]:
            x,z,y=end+delta
            verts.append((x,-z,y))
    for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        faces.append(tuple(k+i for i in reversed(face)))
def assemble():
    for (name,col),(verts,faces) in groups.items():
        me=bpy.data.meshes.new(name)
        me.from_pydata(verts,[],faces)
        mesh=bmesh.new()
        mesh.from_mesh(me)
        mesh.normal_update()
        assert mesh.calc_volume(signed=True)>0,name
        mesh.free()
        ob=bpy.data.objects.new("Pool "+name,me)
        bpy.context.collection.objects.link(ob)
        mat=bpy.data.materials.get(col) or bpy.data.materials.new(col)
        mat.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(col))+(1,)
        me.materials.append(mat)
        ob.select_set(True)
    groups.clear()
def height(x):
    return 19-5*(x/41)**2
for a,b in [(-70,-25),(-20,70)]:
    beam("Hall",brick,(0,a,6.9),(0,b,6.9),78,13.8)
    for x in range(-40,41,2):
        beam("Vault",silver,(x,a-1,height(x)),(x,b+1,height(x)),2.04,.48)
beam("Joint",glass,(-39,-22.5,5.5),(-3,-22.5,5.5),5,11)
beam("Lobby",glass,(-19,70.2,5),(-1,70.2,5),.4,10)
beam("Awning",steel,(-18.55,72,9.1),(-1.45,72,9.1),3.55,.14)
assemble()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))
bpy.ops.object.select_all(action='DESELECT')
# Glass grid, columns and projecting truss. The two photo references
# place the entrance roughly one eighth of the frontage west of centre.
for i in range(-7,8):
    x=-10+i*1.24
    beam("Mullions",steel,(x,70.48,.45),(x,70.48,10),.085)
for i in range(1,9):
    y=.45+i*1.17
    beam("Transoms",steel,(-19,70.48,y),(-1,70.48,y),.085)
for x in [-13.6,-6.4]:
    beam("Piers",stone,(x,70.86,.45),(x,70.86,9.12),1.05,.8)
    for y in [.58,8.48]:
        beam("Pier caps",silver,(x,70.86,y-.13),(x,70.86,y+.13),1.35,1.05)
for z in [71.45,73.55]:
    for y in [8.35,9]:
        beam("Truss",steel,(-18.5,z,y),(-1.5,z,y),.11)
    for i in range(20):
        x=-18.5+i*.85
        beam("Truss",steel,(x,z,8.35+.65*(i%2)),(x+.85,z,9-.65*(i%2)),.08)
for i in range(9):
    x=-18.5+2.125*i
    beam("Joists",steel,(x,70.12,8.9),(x,73.68,8.9),.14)
for x in [9,20,31]:
    for j in range(-2,3):
        beam("Fin mullions",steel,(x+j*.83,70.35,.7),(x+j*.83,70.35,13.6),.09)
    for j in range(16):
        y=.95+j*.8
        beam("Sun shades",steel,(x-1.8,70.46,y),(x+1.8,70.46,y),.24,.095)
for i in range(-3,4):
    x=11*i
    for j in range(-3,4):
        beam("Clerestory",steel,(x+j*1.1,70.32,14),(x+j*1.1,70.32,min(15.8,height(x+j*1.1)-.2)),.08)
for i in range(-40,41):
    y=height(i)
    beam("Eave ribs",silver,(i,71.83,y-.83),(i,71.83,y+.05),.048)
# Narrow glazing bars follow the barrel section over each roof light.
for start,bays in [(-70,3),(-20,6)]:
    for j in range(bays):
        z=start+7.5+15*j
        for side in [-1,1]:
            for k in range(6):
                x=side*(3.125+k*4.6)
                for dx in [-1,0,1]:
                    y=height(x+dx)+.27
                    beam("Skylight ribs",silver,(x+dx,z-4.33,y),(x+dx,z+4.33,y),.07,.085)
                for dz in [-4.35,-1.5,1.5,4.35]:
                    beam("Skylight rails",silver,(x-2.22,z+dz,height(x-2.22)+.26),(x+2.22,z+dz,height(x+2.22)+.26),.12)
assemble()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"natatorium.blend"))
path=str(out/"pool-facade.glb")
bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
points=[o.matrix_world@Vector(c) for o in bpy.context.scene.objects for c in o.bound_box]
assert len(bpy.context.scene.objects)>=10 and max(-p.y for p in points)>73
