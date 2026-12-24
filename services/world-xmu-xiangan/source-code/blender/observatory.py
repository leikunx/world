import bpy, math, sys
from pathlib import Path
from math import pi, sin, cos
out = Path(sys.argv[sys.argv.index("--")+1]).resolve()
out.mkdir(parents=True, exist_ok=False)
bpy.ops.wm.read_factory_settings(use_empty=True)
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
def box(name,x,z,y,w,d,h,color=ivory):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,-z,y+h/2))
    bpy.context.object.dimensions=(w,d,h)
    return finish(name,color)
def drum(name,x,z,y,r,h,color=ivory):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=(x,-z,y+h/2))
    return finish(name,color)
box("Plinth",0,0,0,28,16,1,stone)
box("Hall",0,0,1,27.6,15.6,8)
box("Cornice",0,0,9,28.4,16.4,.4)
for x,z,r,h in [(2,-1,4,11.5),(-8,3,1.5,11.2)]:
    drum("Ring",x,z,9.4,r*.95,h-9.4)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,radius=r,location=(x,-z,h))
    finish("Shell",metal)
ramp=box("Ramp",10,8.88,.45,8.06,1.7,.1,stone)
ramp.rotation_euler.y=math.atan(.118)
box("Canopy",2,8.55,4.8,8.5,1.8,.18,metal)
for i in range(6):
    box("Stair",2,10.875-i*.35,0,8,.35,(i+1)/6,stone)
box("Landing",2,8.45,0,8,.9,1,stone)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"white.blend"))

core=[o for o in bpy.context.scene.objects if not o.name.startswith("Canopy")]
def beam(name,p,q,width,color):
    from mathutils import Vector
    a,b=Vector(p),Vector(q)
    v=b-a
    mid=(a+b)/2
    ob=box(name,mid.x,-mid.y,mid.z-v.length/2,width,width,v.length,color)
    ob.rotation_euler=v.to_track_quat('Z','Y').to_euler()
for x in [-13.25,-7.8,-2.45,6.55,13.25]:
    box("Pier",x,7.91,1,.95,.3,8)
    box("Inlay",x,8.08,1.7,.23,.056,6.6,brick)
    box("Base",x,8.08,1.26,.23,.056,.23,brick)
for z in [-7.85,7.85]:
    box("Frieze",0,z,8.52,27.55,.1,.42,brick)
for x in [-10.5,-5.15,10]:
    box("Spandrel",x,7.87,4.12,2.07,.18,.61,brick)
    for y in [1,5]:
        box("Glass",x,7.88,y,2,.19,3 if y==1 else 1.94,glass)
        box("Mullion",x,8,y,.05,.08,3 if y==1 else 1.94,metal)
        box("Transom",x,8,y+1.95,2,.08,.06,metal)
        box("Sill",x,7.99,y-.07,2.25,.24,.08)
    arch=drum("Arch",x,7.88,6.82,1,.2,glass)
    arch.rotation_euler.x=pi/2
    for j in range(16):
        def point(a):return (x+1.05*cos(a),-8,6.92+1.05*sin(a))
        beam("Arch trim",point(j*pi/16),point((j+1)*pi/16),.126,metal)
    for j in [1,2,3]:
        beam("Fanlight",(x,-8,6.92),point(j*pi/4),.045,metal)
for y,h in [(1,3.68),(5.16,2.85)]:
    box("Glazing",2,7.89,y,7.98,.19,h,glass)
    for i in range(9):
        box("Frame",-2+i,8.015,y,.08,.08,h,metal)
    box("Lintel",2,8.03,y+h-.88,8,.08,.075,metal)
for x in [1.85,2.15]:
    box("Pull",x,8.09,1.9,.04,.08,.54,metal)
for z in [-7.52,7.52]:
    box("Parapet",0,z,10.68,27.1,.48,.36)
    for x in [-13,-8,-2.5,6.6,13]:
        box("Parapet pier",x,z,9.4,.7,.4,1.28)
    for i in range(108):
        box("Rail",-13.375+.25*i,z,9.4,.043,.045,1.28,metal)
for side in [-1,1]:
    box("Side cap",13.35*side,0,10.68,.4,14.6,.36)
    for i in range(59):
        box("Rail",13.35*side,-7.25+i*.25,9.4,.045,.045,1.28,metal)
    for z in [-7.5,0,7.5]:
        box("Return",13.82*side,z,1,.16,.5,8)
        box("Pier",13.35*side,z,9.4,.35,.48,1.28)
for z in [8.1,9.67]:
    for j in range(6):
        box("Stanchion",6+j*1.6,z,1-.188*j,.055,.055,.94,metal)
    for h in [.43,.94]:
        beam("Handrail",(6,-z,1+h),(14,-z,.06+h),.06,metal)
for x,z,r,h in [(2,-1,4,11.5),(-8,3,1.5,11.2)]:
    drum("Skirt",x,z,h-.75,r*.993,.72,metal)
    for i in range(3):
        bpy.ops.mesh.primitive_torus_add(major_radius=r*.994,minor_radius=.042,major_segments=64,minor_segments=6,location=(x,-z,h-i*.34))
        finish("Bearing",stone)
    for j in range(32 if r>2 else 12):
        a=j*2*pi/(32 if r>2 else 12)
        curve=bpy.data.curves.new("Rib","CURVE")
        curve.dimensions="3D"
        curve.bevel_depth=.018
        curve.bevel_resolution=0
        spline=curve.splines.new("POLY")
        spline.points.add(16)
        for k,p in enumerate(spline.points):
            b=k*pi/32
            p.co=(x+r*cos(a)*cos(b),-z+r*sin(a)*cos(b),h+r*sin(b),1)
        obj=bpy.data.objects.new("Seam",curve)
        bpy.context.collection.objects.link(obj)
        obj.data.materials.append(bpy.data.materials[stone])
    for side in [-1,1]:
        for k in range(24):
            def track(a):
                return (x+side*r*.14,-z-r*cos(a),h+r*sin(a))
            beam("Shutter",track(k*pi/24),track((k+1)*pi/24),.083,metal)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"observatory.blend"))
bpy.ops.object.select_all(action='DESELECT')
for obj in bpy.context.scene.objects:
    obj.select_set(obj not in core)
bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
path=str(out/"observatory-detail.glb")
bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_format="GLB")
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
print("Detail dimensions",list(bpy.context.selected_objects[0].dimensions))
