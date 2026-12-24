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

parts=[]
def block(name,x,z,y,w,d,h,col=ivory,a=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x-500,-z-480,y+h/2))
    ob=finish(name,col)
    ob.dimensions=(w,d,h)
    ob.rotation_euler.z=a
    parts.append([name,x,z,y,w,d,h,col,a])
    return ob
red="a04a38"
cream="eadac4"
slate="687c84"
# Local vertical datum is the lower entrance. Both upper doors open at 8.4.
block("Hall",480,-448,-.35,50,22,12.95,cream)
block("Wing",453,-441,-.45,21,21,13.05,cream,pi/4)
block("Annex",439,-429,-.5,12,17,8.9,stone,pi/4)
block("North",526,-528,3.7,62,24,13.1,cream)
block("East",544,-496,3.7,26,40,13.1,cream)
block("Dining",514,-496,-.4,34,40,13,cream)
for k in range(6):
    block("PorticoPier",490,-514+k*5,4.2,.58,.58,4.2,ivory)
block("NorthLobby",493,-485,0,8,6,12.6,cream)
block("Joint",502,-467.5,-.25,10,17,8.65,stone)
block("Gallery",493,-467.5,-.2,8,17,8.6,stone)
block("SecondLanding",493,-479,-.2,8,6,8.6,stone)
for i in range(24):
    block("Stair",479.6+i*.4,-466,3.6,.4,5,.6+4.2*(i+1)/24,stone)
block("UpperPlaza",469,-474,-1,21,22,5.2,"d5c7ae")
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))

(out/"jingfeng.json").write_text(json.dumps(parts,separators=(",",":")))
core=set(bpy.context.scene.objects)
def roof(x,z,w,d,y,angle=0):
    # Hipped roof with projecting eaves.
    a,b=w/2,d/2
    h=min(a,b)*.28
    u,v=max(0,a-b),max(0,b-a)
    verts=[(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0),(-u,-v,h),(u,v,h)]
    faces=[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)] if a>=b else [(0,1,4),(1,2,5,4),(2,3,5),(3,0,4,5)]
    me=bpy.data.meshes.new("Tiles")
    me.from_pydata(verts,[],faces)
    ob=bpy.data.objects.new("Red roof",me)
    bpy.context.collection.objects.link(ob)
    ob.location=(x-500,-z-480,y)
    ob.rotation_euler.z=angle
    ob.data.materials.append(bpy.data.materials[red])
    block("Fascia",x,z,y-.32,w,d,.32,ivory,angle)
def wall(x,z,w,y,n,a=0):
    def panel(name,u,v,b,width,depth,h,c):
        block(name,x+u*cos(a)+v*sin(a),z-u*sin(a)+v*cos(a),b,width,depth,h,c,a)
    panel("Curtain",0,0,y+.3,w,.24,n*4.2-.7,"42606b")
    for j in range(n):
        b=y+j*4.2
        panel("Spandrel",0,.19,b+3.5,w,.36,.62,cream)
        panel("Transom",0,.18,b+2.6,w,.08,.07,metal)
    count=round(w/2)
    for i in range(count+1):
        u=w*(i/count-.5)
        panel("Mullion",u,.18,y+.32,.095,.15,n*4.2-.72,metal)
        if i%3==0:
            panel("Pier",u,.35,y,.52,.66,4.2,ivory)
    for side in [-1,1]:
        u=side*(w*.35)
        panel("Brick tower",u,.34,y,w*.16,.65,n*4.2-.76,red)
        panel("Slot",u,.69,y+1,w*.036,.12,n*4.2-3,glass)
        for j in range(n*2-2):
            panel("Trim",u,.78,y+2+j*1.8,w*.036,.07,.09,metal)
wall(526,-540.08,62,4.2,3,pi)
wall(494.94,-528,24,4.2,3,-pi/2)
# West forecourt elevation, upper glazing above a recessed colonnade.
block("Entrance",496.88,-502,4.2,.22,27,4.2,glass)
for j in range(14):
    block("Door jamb",496.71,-515+j*2,4.2,.1,.09,4.2,metal)
block("Veranda",493.2,-501.8,8.12,7.6,28.4,.28,ivory)
block("Fascia",489.5,-502,8,.25,28,.72,cream)
block("Upper glass",489.4,-509,8.48,.24,14,4.1,"547483")
for i in range(8):
    block("Glazing bar",489.24,-516+i*2,8.45,.09,.075,4.14,glass)
for i in range(4):
    block("Cross bar",489.24,-509,8.52+i*1.32,.09,14,.07,glass)
for i in range(36):
    block("Baluster",489.5,-501.8+i*.38,8.68,.11,.1,1,ivory)
block("Cap",489.5,-495,9.62,.25,14,.15,ivory)
block("Upper return",497,-495,8.4,.28,14,3.85,cream)
wall(557.05,-508,64,4.2,3,pi/2)
wall(544,-475.95,26,4.2,3)
wall(514,-475.95,34,4.2,2)
wall(434.7,-424.7,17,0,2,-pi/4)
wall(433,-435,12,0,2,-3*pi/4)
wall(480,-436.95,50,0,3)
wall(472,-459.04,34,0,3,pi)
wall(460.48,-433.52,21,0,3,pi/4)
wall(445.05,-422.95,12,0,2,pi/4)
wall(505.05,-448,22,0,3,pi/2)
roof(526,-528,64,26,17)
roof(544,-497,28,44,17)
roof(480,-448,52,24,12.8)
roof(453,-441,23,22,12.8,pi/4)
for x,z,w,d in [(517,-528,25,9),(544,-494,10,17)]:
    block("Clerestory",x,z,18.7,w,d,2.5,slate)
    for j in range(9):
        block("Skylight bar",x+w*(j/8-.5),z,21.2,.12,d,.1,ivory)
    for j in range(3):
        block("Cross rail",x,z+d*(j/2-.5),21.21,w,.12,.1,ivory)
block("Recess",493,-482.5,8.4,8,1,4.2,cream)
block("Door",493,-482,8.4,5,.28,3.3,glass)
block("Porch",493,-481.6,11.7,6,1.8,.24,ivory)
for x,z,w,d,y in [(493,-459.05,5,.25,8.4)]:
    block("Portal",x,z,y,w,d,3.3,glass)
    block("Lintel",x,z,y+3.25,w+.6,1.7,.25,ivory)
    for side in [-1,0,1]:
        block("Door",x+side*2.35,z,y,.13,.31,3.3,metal)
for x in [489.15,506.85]:
    for i in range(9):
        if x<490 and 3<=i<=6:continue
        block("Baluster",x,-475+i*1.9,8.4,.11,.11,1.12,metal)
    for z,d in ([(-472.5,6),(-460.9,3.6)] if x<490 else [(-467.5,16)]):
        block("Rail",x,z,9.45,.14,d,.12,metal)
for side in [-1,1]:
    rail=block("Stair rail",484.2,-466+side*2.43,7.34,10.46,.1,.11,metal)
    rail.rotation_euler.y=-math.atan(4.2/9.6)
    for j in range(7):
        block("Rail post",479.6+1.52*j,-466+side*2.43,4.36+j*.665,.11,.11,1.04,metal)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"jingfeng.blend"))
bpy.ops.object.select_all(action='DESELECT')
for ob in bpy.context.scene.objects:
    ob.select_set(ob not in core)
bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
bpy.ops.object.join()
path=str(out/"jingfeng-detail.glb")
bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
print(list(bpy.context.selected_objects[0].dimensions))
