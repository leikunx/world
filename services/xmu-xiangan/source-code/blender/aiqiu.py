import bpy, math, sys, json
from pathlib import Path
from math import pi, sin, cos
out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system="METRIC"
def finish(name, color):
    ob=bpy.context.object
    ob.name=name
    mat=bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(color))+(1,)
    ob.data.materials.append(mat)
    return ob
stone="aaa8a2"
ivory="faf7eb"
metal="c9c7c1"
glass="354957"
brick="843532"


def box(name,x,z,y,w,d,h,col=ivory):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y+h/2))
    ob=finish(name,col)
    ob.dimensions=(w,d,h)
    return ob
box("Podium",0,0,0,84,88,5.05)
box("Arena",0,0,5.05,68,72,11.6)
for side in [-1,1]:
    for i in range(30):
        h=5.05*(30-i)/30
        box("Axial stair",0,side*(44.5+i*.34),0,21,.35,h)
        for z in [-22,22]:
            box("Side stair",side*(42.5+i*.34),z,0,.35,12,h)
def crown(x,z):
    return 20.35+2.75*math.sin(-z*pi/76)+1.25*(1-(x/36)**2)
def surface(name,rows,col):
    verts=[(x,-z,y) for row in rows for x,z,y in row]
    w=len(rows[0])
    faces=[(k,k+w,k+w+1,k+1) for k in range(len(verts)-w) if k%w!=w-1]
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    ob=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(bpy.data.materials[col])
    return ob
surface("Vault",[[(x,z,crown(x,z)) for x in range(-36,37,2)] for z in range(-38,39,2)],ivory)
surface("Fold",[[(x,z,crown(x,z)+.15+(1-abs(s))*6.4*(z+18)/56) for s in [-1,0,1] for x in [s*(z+18.1)*.46]] for z in range(-18,39,2)],ivory)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))

# Keep the structural shell and independently export the near-field details.
from mathutils import Vector
groups={}
def bar(group,col,p,q,w,h=None):
    a,b=Vector(p),Vector(q)
    v=(b-a).normalized()
    u=v.cross(Vector((0,0,1)))
    if u.length<.01:u=Vector((1,0,0))
    u.normalize()
    n=v.cross(u)*(h or w)/2
    u*=w/2
    vs,fs=groups.setdefault((group,col),([],[]))
    k=len(vs)
    for end in [a,b]:
        for delta in [u+n,-u+n,-u-n,u-n]:
            x,z,y=end+delta
            vs.append((x,-z,y))
    for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        fs.append(tuple(k+i for i in reversed(face)))
def line(g,c,x,z,y,X,Z,Y,w,h=None):
    bar(g,c,(x,z,y),(X,Z,Y),w,h)
for side in [-1,1]:
    for i in range(-6,7):
        z=i*4.35
        x=side*34.57
        line("Brick piers",brick,x,z-2.12,5.05,x,z-2.12,14.85,.86)
        line("Capitals",ivory,x,z-2.12,14.85,x,z-2.12,crown(34,z-2.12),.74)
        for j in range(8):
            y=12.6+j*.32
            line("Shades",glass,x,z-1.65,y,x,z+1.65,y,.48,.14)
        for j in range(1,5):
            y=15.5+j*.32
            line("Upper lights",metal,x,z-1.65,y,x,z+1.65,y,.16,.07)
    for end in [-1,1]:
        for dz in [-1,0,1]:
            z=end*32+dz
            line("Brick reveals",glass,side*34.04,z,6,side*34.04,z,13,.12)
    for k in range(7 if side==1 else 0):
        y=17.7+k*.86
        w=25*(1-k/7)
        line("Gable louvers",glass,-w,38.14,y,w,38.14,y,.22,.34)
    for i in range(-9,10):
        x=i*4.25
        if abs(i)<3:continue
        for k in range(1,6):
            t=x-2+k*.67
            line("Screen",ivory,t,side*44.39,.23,t,side*44.39,4.13,.1)
        for k in range(6):
            y=.45+.68*k
            line("Screen",ivory,x-2,side*44.39,y,x+2,side*44.39,y,.12)
    for i in range(-9,10):
        z=i*4.4
        if 14<abs(z)<30:continue
        for k in range(1,6):
            t=z-2.1+k*.7
            line("Screen",ivory,side*42.39,t,.23,side*42.39,t,4.13,.1)
        for k in range(6):
            y=.45+.68*k
            line("Screen",ivory,side*42.39,z-2.1,y,side*42.39,z+2.1,y,.12)
    for x in [-8,-4.8,-1.6,1.6,4.8,8]:
        for k in range(7):
            t=k/6
            z=side*(44.55+10*t)
            y=5.05*(1-t)
            line("Railing",glass,x,z,y,x,z,y+1,.065)
        for lift in [.55,1]:
            line("Railing",glass,x,side*44.55,5.05+lift,x,side*54.55,lift,.075)
    for x in [-10.9,10.9]:
        line("Cheeks",ivory,x,side*44.4,5.5,x,side*54.65,.48,.75,.94)
    for z in [-22,22]:
        for offset in [-6,6]:
            line("Cheeks",ivory,side*42.45,z+offset,5.5,side*52.7,z+offset,.48,.75,.94)
        for offset in [-2,2]:
            line("Railing",glass,side*42.45,z+offset,6,side*52.7,z+offset,.98,.08)
            for j in range(6):
                line("Railing",glass,side*(42.45+2.05*j),z+offset,5.05-j,side*(42.45+2.05*j),z+offset,6-j,.07)
    line("Portal",ivory,side*9,36.64,5.05,side*9,36.64,9.8,.55)
    line("Gable",ivory,0,38.34,25.42,side*26,38.34,17.66,.62,.62)
    line("Gable",ivory,0,38.36,23.88,side*19,38.36,18.15,.46,.53)
line("Portal",ivory,-9.3,36.65,9.8,9.3,36.65,9.8,.56,.53)
for x in range(-35,36,2):
    for z in range(-38,38,4):
        if z>=-18 and abs(x)<(z+22)*.46:continue
        line("Standing seams",metal,x,z,crown(x,z)+.05,x,z+4,crown(x,z+4)+.05,.065,.1)
for z in [-30,-17,-4,9,22]:
    for x in [-27,-17,-7,7,17,27]:
        if abs(x)>(z+18)*.46:
            y=crown(x,z)
            line("Roof vents",metal,x-.37,z,y+.24,x+.37,z,y+.24,.73,.5)
            line("Vent caps",ivory,x-.47,z,y+.51,x+.47,z,y+.51,.84,.1)
bpy.ops.object.select_all(action='DESELECT')
for (name,col),(verts,faces) in groups.items():
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces)
    ob=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(ob)
    mat=bpy.data.materials.get(col) or bpy.data.materials.new(col)
    mat.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(col))+(1,)
    me.materials.append(mat)
    import bmesh
    mesh=bmesh.new()
    mesh.from_mesh(me)
    mesh.normal_update()
    assert mesh.calc_volume(signed=True)>0, name
    mesh.free()
    ob.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"aiqiu.blend"))
path=str(out/"aiqiu-facade.glb")
bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
assert len(bpy.context.scene.objects)>=10
