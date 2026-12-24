import bpy, math, sys
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True,exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.unit_settings.system="METRIC"
def block(name,x,z,y,w,d,h):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y+h/2))
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=(w,d,h)
    return obj
block("TrackBase",0,0,-.35,104,182,.35)
for side in [-1,1]:
    block("Straight",side*41.38,0,0,9.76,84.39,.035)
    for j in range(48):
        a=(j+.5)*math.pi/48
        obj=block("Bend",41.38*math.cos(a),side*(42.195+41.38*math.sin(a)),0,9.76,3,.035)
        obj.rotation_euler.z=-side*a
block("Football",0,0,.01,68,105,.04)
for i,(x,z,d) in enumerate([(15,-108,32),(32,-116,48),(49,-124,64)]):
    block("CourtBase",x,z,-.4,17,d,5.4)
    for j in range(d//32):
        block("Court",x,-108-j*32,5,15,28,.04)
block("Half court",32,-131,5,15,14,.04)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))
import json
parts=[]
def detail(name,x,z,y,w,d,h,color):
    obj=block(name,x,z,y,w,d,h)
    mat=bpy.data.materials.get(color) or bpy.data.materials.new(color)
    mat.diffuse_color=tuple((c/255)**2.2 for c in bytes.fromhex(color))+(1,)
    obj.data.materials.append(mat)
    parts.append([x,z,w,d,y,h,color])
detail("Landing",-10.75,-94.5,-.4,34.5,5,5.4,"c2bcae")
detail("Wall",16.75,-91.6,-.2,81.5,.8,5.2,"988f80")
for i in range(32):
    detail("Step",-26,-80.975-i*.35,0,4,.35,5*(i+1)/32,"d1caba")
for row in range(10):
    for j in range(41):
        detail("Stone",-23+j*2+row%2*.6,-91.16,row*.5,1.96,.11,.47,["b8ad9d","ada190","c4bbab"][(row+j*j)%3])
detail("Coping",16.75,-91.55,4.95,81.5,1,.16,"e6dfcc")
for j in range(18):
    detail("Post",6.5+3*j,-92,5,.1,.1,4,"405962")
for j in range(13):
    detail("Wire",32,-92,5+j*.33,51,.035,.035,"647779")
# Follow the stepped footprint and leave gates onto the stairs and dorm lane.
for x,a,b in [(6.5,-124,-100),(23.5,-140,-124),(40.5,-156,-140),(57.5,-156,-125),(57.5,-119,-92)]:
    for k in range(math.ceil((b-a)/3)+1):
        detail("Side post",x,min(b,a+k*3),5,.085,.085,4,"405962")
    for j in range(1,13):
        detail("Side wire",x,(a+b)/2,5+j*.33,.032,b-a,.032,"647779")
for x,z in [(15,-124),(32,-140),(49,-156)]:
    for k in range(1,6):
        detail("End post",x-8.5+k*17/6,z,5,.085,.085,4,"405962")
    for j in range(1,13):
        detail("End wire",x,z,5+j*.33,17,.032,.032,"647779")
for x in [7,57]:
    detail("Light",x,-93,5,.18,.18,12,"ecebe5")
    detail("Lamp",x,-93,17,1.8,.35,.72,"fff9db")
for x,z in [(23.5,-122),(40.5,-122),(41,-155),(57,-155)]:
    detail("Pole",x,z,5,.15,.15,11,"ecebe5")
    for dx in [-.36,.36]:
        detail("Floodlight",x+dx,z,16,.63,.3,.49,"fff9db")
for side in [-1,1]:
    for i in range(9):
        detail("Handrail post",-26+side*1.94,-81-i*1.35,.15+i*.6,.08,.08,1,"536266")
    rail=block("Handrail",-26+side*1.94,-86.4,3.5,.1,12,.1)
    rail.rotation_euler.x=math.atan2(4.8,10.8)
(out/"phase-two.json").write_text(json.dumps(parts,separators=(",",":")))
bpy.ops.wm.save_as_mainfile(filepath=str(out/"stadium.blend"))
