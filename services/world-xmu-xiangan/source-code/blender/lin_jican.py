"""XA 383106. Map-local metres, +z south, converted to Blender Z-up."""
import bpy, math, sys, bmesh
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system="METRIC"
stone="eeeae1"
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
        ob=bpy.data.objects.new("Lin "+name,me)
        bpy.context.collection.objects.link(ob)
        mat=bpy.data.materials.get(col) or bpy.data.materials.new(col)
        mat.diffuse_color=tuple((x/255)**2.2 for x in bytes.fromhex(col))+(1,)
        me.materials.append(mat)
        ob.select_set(True)
    groups.clear()
from math import sin,cos,pi
tile="a84731"
def wall(name,c,x,z,w,d,y,h):
    beam(name,c,(x-w/2,z,y+h/2),(x+w/2,z,y+h/2),d,h)
def sector(name,c,a,b,r,R,y,Y,h):
    vs,fs=groups.setdefault((name,c),([],[]))
    k=len(vs)
    for t in [a,b]:
        for rad,lift in [(r,y),(R,Y),(R,Y+h),(r,y+h)]:
            vs.append((17-rad*cos(t),-(15+rad*sin(t)),lift))
    for f in [(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]:
        fs.append(tuple(k+i for i in f))
wall("Terrace",stone,0,-13,18,74,.38,9.9)
for x in [-14,14]:
    for z in [-36,0]:
        wall("Wing",stone,x,z,11,29,.38,11.8)
        for side in [-1,1]:
            beam("Roof",tile,(x,z,17.5),(x+side*6.6,z,12.25),31,.38)
        for end in [-1,1]:
            wall("Gable",stone,x,z+end*14.45,1.5,.65,12,6.9)
    wall("Bridge",glass,x,-18,9,7,5.1,4.2)
for i in range(36):
    a,b=i*pi/72,(i+1)*pi/72
    sector("Fan",glass,a,b,.08,33,.38,.38,9.35)
    sector("Fan roof",tile,a,b,6,35,15,9.8,.48)
wall("Stage",stone,14,18,7,7,.38,14.3)
for i in range(40):
    t=2*pi*i/40
    x,z=-17+5*cos(t),21.5+6*sin(t)
    beam("Drum",brick,(x,z,.38),(x,z,17-2*sin(t)),1.1,1.1)
assemble()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))
bpy.ops.object.select_all(action='DESELECT')
# White gable fins, tile ribs, strip skylights and window frames.
for x in [-14,14]:
    for z in [-36,0]:
        for s in [-1,1]:
            for t in [-1,1]:
                v=z+14.76*t
                beam("Rakes",stone,(x,v,17.6),(x+s*6.75,v,12.2),.55,.54)
                wall("Fin",stone,x+s*.57,v,.34,.95,.38,18.62)
                for k in range(4):
                    u=x+s*(1.25+k*1.16)
                    beam("Gable glass",glass,(u,v,12.12),(u,v,17.5-abs(u-x)*.8),1.12,.22)
                for k in range(1,7):
                    wall("Louvres",silver,x,v+t*.51,1,.08,12+k*.63,.16)
            for j in range(-14,15):
                beam("Tile ribs","bc6047",(x,z+j,17.71),(x+s*6.6,z+j,12.46),.05,.07)
            for j in [-10,-6,-2,2,6,10]:
                for offset,col,w,lift in [(0,stone,1.82,.32),(.06,glass,1.46,.42)]:
                    beam("Roof lights",col,(x+s*(1+offset),z+j,16.7+lift),(x+s*(4.2-offset),z+j,14.16+lift),w,.11)
            if x*s>0:
                u=x+s*5.7
                for dz in [-11,-8,-5]:
                    v=z+dz
                    wall("Arched lights",glass,u,v,.18,1.96,4.1,5)
                    wall("Spandrels",brick,u+s*.12,v,.13,1.96,4.1,1.15)
                    wall("Arch bars",steel,u+s*.16,v,.1,.07,5.25,4.76)
                    for k in range(12):
                        a,b=k*pi/12,(k+1)*pi/12
                        beam("Archivolts",stone,(u,v+cos(a),9.1+sin(a)),(u,v+cos(b),9.1+sin(b)),.22)
                        wall("Arch glass",glass,u,v+.96*cos((a+b)/2),.13,.26,9.07,.94*sin((a+b)/2))
                wall("Ribbon",glass,u,z+5,.2,14,4.8,5.6)
                wall("Ribbon trim",stone,u+s*.32,z+5,.9,14.6,6.25,.48)
                for k in range(-1,12,2):
                    wall("Ribbon bars",steel,u+.16*s,z+k,.13,.09,4.8,5.6)
                for k in [-14,-2,12,14]:
                    wall("Pier",stone,u,z+k,.6,.5,.38,11.9)
                continue
            for j in range(-3,4):
                u=x+s*5.68
                v=z+j*4
                wall("Pier",stone,u,v-1.92,.62,.46,.38,11.9)
                for y in [2.5,6.4,10.3]:
                    wall("Windows",glass,u,v,.18,3.28,y-1.42,2.82)
                    for dz in [-.52,.52]:
                        wall("Mullions",steel,u+s*.12,v+dz,.1,.08,y-1.42,2.82)
                    wall("Sills",silver,u+s*.1,v,.33,3.42,y-1.49,.13)
        for t in [-1,1]:
            for j in [-3.55,3.55]:
                wall("End glass",glass,x+j,z+t*14.56,4,.15,.7,11.4)
                for i in [-1,0,1]:
                    wall("End bars",steel,x+j+i,z+t*14.68,.07,.08,.7,11.4)
                for y in [4.5,8.5,12.1]:
                    wall("End bands",stone,x+j,z+t*14.72,4,.3,y,.28)
    for v in range(-21,-14):
        for side in [-1,1]:
            wall("Bridge bars",steel,x+4.56*side,v,.13,.1,5.1,4.2)
    for y in [4.78,9.3]:
        wall("Bridge cornice",stone,x,-18,9.6,7.2,y,.32)
for i in range(36):
    a,b=i*pi/72,(i+1)*pi/72
    sector("Fan eave",stone,a,b,33,35.1,9.56,9.56,.42)
    sector("Fan sill",stone,a,b,32.8,33.4,.38,.38,.6)
    sector("Fan transom",steel,a,b,32.92,33.08,5.1,5.1,.13)
    if 5<=i<=30:
        sector("Fan lights",glass,a+.003,b-.003,26,30,11.98,11.27,.1)
    x,z=17-33.1*cos(a),15+33.1*sin(a)
    beam("Radial glazing",stone if i%4==0 else steel,(x,z,.38),(x,z,9.75),.38 if i%4==0 else .105)
    beam("Fan seams","c26a50",(17-6*cos(a),15+6*sin(a),15.51),(17-35*cos(a),15+35*sin(a),10.31),.068)
for i in range(40):
    a,b=i*pi/20,(i+1)*pi/20
    def rim(t,dy=0,r=1):
        return (-17+5*r*cos(t),21.5+6*r*sin(t),17-2*r*sin(t)+dy)
    beam("Tower rim",stone,rim(a),rim(b),.65,.46)
    beam("Tower ribbon",steel,rim(a,-2,1.12),rim(b,-2,1.12),.16,.83)
    if i%4==0:beam("Tower spokes",silver,(-17,21.5,17.1),rim(a,.12),.1)
for j in range(-4,5):
    dz=6*math.sqrt(1-(j/5)**2)
    beam("Tower glass",glass,(j-17,21.5-dz,17.035+dz/3),(j-17,21.5+dz,17.035-dz/3),1.02,.1)
for i in range(-6,7,2):
    wall("Atrium glazing",steel,i,-18,.09,10,11.68,.08)
for j in range(-22,-13,2):
    wall("Atrium glazing",steel,0,j,13,.09,11.68,.08)
for z in [-42,-30,-6,6]:
    for side in [-1,1]:
        for i in range(24):
            a,b=i*pi/12,(i+1)*pi/12
            beam("Roof wells",stone,(side*5+2*cos(a),z+2*sin(a),10.65),(side*5+2*cos(b),z+2*sin(b),10.65),.24,.7)
assemble()
bpy.ops.wm.save_as_mainfile(filepath=str(out/"lin-jican.blend"))
path=str(out/"lin-facade.glb")
bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
pts=[o.matrix_world@Vector(c) for o in bpy.context.scene.objects for c in o.bound_box]
assert len(bpy.context.scene.objects)>20 and max(-v.y for v in pts)>49 and max(v.z for v in pts)>=19
