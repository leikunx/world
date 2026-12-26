"""Editable campus refinements. Run from a factory Blender with scripts disabled.

Keep the registered white model as a read-only input. Export only the detailed
parts, in campus coordinates. Verify a new Blender load of both the .blend and
the .glb and build a compact, signed-by-digest triangle stream from the GLB.
"""
import gzip
from hashlib import sha256
import json
from math import atan2, cos, sin, pi
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector, Matrix

SERVICE = Path(__file__).resolve().parents[3]
ROOT = SERVICE / "models/refinements"
META = json.loads((SERVICE / "models/campus-geometry.json").read_bytes())


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False)+"\n", encoding="utf8", newline="\n")


def hashed(path):
    return sha256(path.read_bytes()).hexdigest()


def create_material(rgb):
    name = "sRGB-" + rgb
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    color = [v/255 for v in bytes.fromhex(rgb)]
    rgba = [(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4) for v in color]+[1.]
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = .72
    return mat


class Part:
    def __init__(self, place, name, slot, collision="none"):
        self.name = name
        self.place = place
        self.slot = slot
        self.collision = collision
        self.vertices, self.faces, self.colors = [], [], []

    def mesh(self, verts, faces, rgb):
        start = len(self.vertices)
        self.vertices.extend(verts)
        self.faces.extend([[v+start for v in face] for face in faces])
        self.colors.extend([rgb]*len(faces) if isinstance(rgb, str) else rgb)

    def block(self, x, y, z, w, d, h, rgb, yaw=0):
        a, b = cos(yaw), sin(yaw)
        corners = [(x+a*u-b*v, y+b*u+a*v) for u, v in (
            (-w*.5,-d*.5),(w*.5,-d*.5),(w*.5,d*.5),(-w*.5,d*.5))]
        self.prism(corners, z, z+h, rgb)

    def prism(self, pts, z0, z1, rgb):
        n = len(pts)
        faces = [list(reversed(range(n))), list(range(n,2*n))]
        for i in range(n):
            j = (i+1) % n
            faces.append([i, j, j+n, i+n])
        verts = [(x, y, z) for z in (z0,z1) for x,y in pts]
        self.mesh(verts, faces, rgb)

    def beam(self, a, b, radius, rgb, sides=8, square=False):
        p, q = Vector(a), Vector(b)
        normal = (q-p).normalized()
        u = normal.cross(Vector((0,0,1)) if abs(normal.z)<.98 else Vector((0,1,0))).normalized()
        v = normal.cross(u)
        n = 4 if square else sides
        verts, faces = [], [list(reversed(range(n))), list(range(n,2*n))]
        for o in (p,q):
            for i in range(n):
                angle = 2*pi*(i+(.5 if square else 0))/n
                verts.append(tuple(o+radius*(u*cos(angle)+v*sin(angle))))
        for i in range(n):
            j = (i+1)%n
            faces.append([i,j,j+n,i+n])
        self.mesh(verts,faces,rgb)

    def crown(self, x,y,z, rx,ry,rz, colors, n=12, rings=7, jitter=.04):
        rng = self.place.rng
        verts=[(x,y,z-rz)]
        faces=[]
        for j in range(1,rings):
            beta = pi*(j/rings-.5)
            for i in range(n):
                theta=2*pi*(i+.5*(j%2))/n
                r=1+rng.uniform(-jitter,jitter)
                verts.append((x+rx*r*cos(theta)*cos(beta),y+ry*r*sin(theta)*cos(beta),z+rz*r*sin(beta)))
        top=len(verts)
        verts.append((x,y,z+rz))
        for i in range(n):
            a,b=1+i,1+(i+1)%n
            faces.append([0,b,a])
            for j in range(rings-2):
                faces.extend([[a,b,b+n],[a,b+n,a+n]])
                a+=n
                b+=n
            faces.append([a,b,top])
        self.mesh(verts,faces,[colors[int(rng.integers(len(colors)))] for _ in faces])

    def save(self):
        m = bpy.data.meshes.new(self.name)
        m.from_pydata(self.vertices, [], self.faces)
        colors = list(dict.fromkeys(self.colors))
        for c in colors:
            m.materials.append(create_material(c))
        idx = np.array([colors.index(c) for c in self.colors], dtype="i4")
        m.polygons.foreach_set("material_index",idx)
        m.update()
        if m.validate(verbose=True):
            raise ValueError(self.name+" invalid mesh")
        o = bpy.data.objects.new(self.name, m)
        self.place.scene.collection.objects.link(o)
        o.location = (*self.place.anchor, 0)
        o.rotation_euler.z = self.place.yaw
        o["用途"] = self.collision
        o["编号"] = self.place.pid
        o["绑定母版对象"] = self.slot
        return o


class Place:
    def __init__(self, pid, white, destination, frame, anchor, yaw):
        self.pid, self.folder = pid, destination/pid
        self.folder.mkdir(exist_ok=True,parents=True)
        bpy.ops.wm.open_mainfile(filepath=str(white),load_ui=False,use_scripts=False)
        bpy.context.preferences.filepaths.save_version = 0
        self.scene = bpy.context.scene
        self.anchor, self.yaw = anchor, yaw
        self.rng = np.random.default_rng(int(pid))
        self.original = {o.name:o for o in self.scene.objects if o.type=="MESH"}
        self.parts, self.cuts, self.bounds = {}, [], []
        self.frame = frame
        self.white_hash = hashed(white)
        for obj in list(self.scene.objects):
            if obj.type=="CAMERA":
                bpy.data.objects.remove(obj,do_unlink=True)

    def part(self, name, slot, collision="none"):
        if name in self.parts or len(name.encode())>62:
            raise ValueError(name)
        obj = Part(self, name, slot, collision)
        self.parts[name] = obj
        return obj

    def cut(self, slot, start=0, count=None):
        group = META["groups"][slot]
        if count is None:
            count = group["count"]-start
        if start < 0 or start+count>group["count"] or count<1:
            raise ValueError(group)
        self.cuts.append(dict(slot=slot, name=group["name"], start=start, count=count))

    def original_triangles(self, slot):
        o = self.original[META["groups"][slot]["name"]]
        m = o.data
        m.calc_loop_triangles()
        indices = np.empty(len(m.loop_triangles)*3,"i4")
        m.loop_triangles.foreach_get("vertices",indices)
        verts = np.empty(len(m.vertices)*3,"f4")
        m.vertices.foreach_get("co",verts)
        matrix = np.array(o.matrix_world,dtype="f8")
        world = verts.reshape(-1,3)@matrix[:3,:3].T+matrix[:3,3]
        relative = (world-np.array([*self.anchor,0.]))@np.array(Matrix.Rotation(self.yaw,3,'Z'))
        tris = relative[indices].reshape(-1,3,3)
        if len(tris) != META["groups"][slot]["count"]:
            raise ValueError(o.name+" triangle count")
        return tris

    def campus_triangles(self, slot):
        """Read a shared source group without linking the whole world into one place."""
        if self.anchor != (0., 0.) or self.yaw != 0.:
            raise ValueError("Use campus coordinates for shared terrain and plantings")
        if not hasattr(self, "_campus"):
            folder = self.campus_folder
            if not folder:
                raise ValueError("Pass the original Blender extraction after the views directory")
            raw = folder / "campus.bin"
            if hashed(raw) != "45830c1fdbf10fd518acf0a1583719c9694d1ff37cbe165ceabf18ca1fde1277":
                raise ValueError("Check Blender version and source before reusing triangle ranges")
            # The viewer packs lettering and curbs after the tree batches.
            # The raw Blender file has its own order, with offsets in vertices.
            # Only within-object offsets are shared between the two layouts.
            index = json.loads((folder / "campus.json").read_bytes())
            vertices = np.memmap(raw, dtype="<f4", mode="r").reshape(-1, 4)
            if len(index) != len(META["groups"]):
                raise ValueError("Original Blender object inventory changed")
            self._campus = []
            offset = 0
            for src, dst in zip(index, META["groups"]):
                if (src["name"] != dst["name"] or src["count"] != 3*dst["count"]
                        or src["start"] != offset):
                    raise ValueError("Original Blender object sequence changed")
                end = offset + src["count"]
                self._campus.append(vertices[offset:end, :3].reshape(-1, 3, 3))
                offset = end
            if offset != len(vertices):
                raise ValueError("Original Blender vertex count changed")
        return self._campus[slot]

    def omit_faces(self, slot, mask):
        if mask.shape != (META["groups"][slot]["count"],) or mask.dtype != bool:
            raise ValueError("Invalid campus face mask")
        ends = np.flatnonzero(np.diff(np.r_[0, mask, 0]))
        for a, b in ends.reshape(-1, 2):
            self.cut(slot, int(a), int(b-a))

    def retain(self, slot, mask):
        # Keep the unmodified context in the editable file and in the
        # original, byte-preserving runtime range. Only export new parts.
        name = META["groups"][slot]["name"]
        o = self.original[name]
        local = self.original_triangles(slot)[mask].reshape(-1,3)
        m = bpy.data.meshes.new(name+"-保留")
        m.from_pydata(local.tolist(), [], np.arange(len(local)).reshape(-1,3).tolist())
        m.update()
        o.data = m
        o.location = (*self.anchor,0)
        o.rotation_euler.z = self.yaw

    def replace(self, slot):
        name = META["groups"][slot]["name"]
        bpy.data.objects.remove(self.original.pop(name),do_unlink=True)
        self.cut(slot)

    def project(self, folder):
        s = self.scene
        s.render.engine = 'BLENDER_WORKBENCH'
        s.render.resolution_x, s.render.resolution_y = 1440, 960
        s.render.resolution_percentage = 100
        s.render.film_transparent = True
        s.render.image_settings.file_format = "PNG"
        s.render.image_settings.color_mode = "RGBA"
        s.view_settings.view_transform = "Standard"
        s.display.shading.light = 'STUDIO'
        s.display.shading.color_type = 'MATERIAL'
        s.display.shading.show_cavity = True
        s.display.shading.cavity_type = 'BOTH'
        s.display.render_aa = '8'
        x,y,z,width = self.frame
        center = Vector((x,y,z))
        rot = Matrix.Rotation(self.yaw,3,"Z")
        for name, vec in (('front',(0,-1,0)),('rear',(0,1,0)),('left',(-1,0,0)),
                          ('right',(1,0,0)),('top',(0,0,1))):
            cam = bpy.data.cameras.new(self.pid+'-'+name)
            cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", width, 5000
            o = bpy.data.objects.new(cam.name,cam)
            s.collection.objects.link(o)
            ray = rot @ Vector(vec)
            o.location = center+ray*width*2
            if name == "top":
                o.rotation_euler.z = self.yaw
            else:
                o.rotation_euler = (-ray).to_track_quat('-Z','Y').to_euler()
            s.camera = o
            s.render.filepath = str(folder/(self.pid+'-'+name+'.png'))
            bpy.ops.render.render(write_still=True,scene=s.name)
            bpy.data.objects.remove(o,do_unlink=True)

    def finish(self, captures):
        root = self.folder
        sid = self.pid
        source = root/(sid+"-detail.blend")
        glb = root/(sid+".glb")
        s = self.scene
        s.name = sid + "-实景修订"
        s["版本依据"] = "江苏大学公开资料与原始工程，物理尺寸待实测"
        s["正面角度"] = self.yaw
        for name,o in self.original.items():
            o["用途"] = "保留母版"
            o.data.materials.clear()
            letter = name.startswith(("字标", "标识"))
            o.data.materials.append(create_material("d8a451" if letter else "937372"))
        for p in self.parts.values():
            p.save()
        bpy.context.view_layer.update()
        bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
        bpy.ops.wm.open_mainfile(filepath=str(source),load_ui=False,use_scripts=False)
        self.scene = bpy.context.scene
        self.project(captures/sid)
        bpy.ops.object.select_all(action='DESELECT')
        baselines = {}
        for name in self.parts:
            obj = self.scene.objects[name]
            obj.select_set(True)
            baselines[name] = inspect(obj)
        bpy.ops.export_scene.gltf(filepath=str(glb),export_format="GLB",use_selection=True,
                                  export_yup=True,export_normals=True,export_extras=True,
                                  export_materials='EXPORT',export_texcoords=False,
                                  export_animations=False,export_cameras=False,export_lights=False)
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(glb),merge_vertices=False)
        bpy.context.view_layer.update()
        loaded = {o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
        if set(loaded) != set(self.parts):
            raise ValueError(('Node set',set(loaded)^set(self.parts)))
        records, data = [], bytearray()
        for name, part in self.parts.items():
            obj = loaded[name]
            observed = inspect(obj)
            expected = baselines[name]
            for k in ("count","palette","materials"):
                if expected[k] != observed[k]:
                    raise ValueError((name,k,expected[k],observed[k]))
            for k in ("bounds","mean","normals"):
                if not np.allclose(expected[k],observed[k],atol=.001,rtol=0):
                    raise ValueError((name,k,expected[k],observed[k]))
            t, colors = extract(obj)
            start = len(data)//39
            data += t.astype("<f4").tobytes()+colors.tobytes()
            records.append(dict(name=name,start=start,count=len(t),slot=part.slot,
                                collision=part.collision,bounds=np.round(observed["bounds"],5).tolist()))
        blob = root/(sid+".bin.gz")
        blob.write_bytes(gzip.compress(bytes(data),mtime=0))
        meta = dict(version=1,id=sid,white=self.white_hash,source=hashed(source),
                    glb=hashed(glb),stream=hashed(blob),frame=self.frame,anchor=self.anchor,
                    yaw=self.yaw,cut=self.cuts,parts=records)
        write(root/(sid+".json"),meta)
        write(captures/sid/"verification.json",dict(place=sid,reimported=len(loaded),
              triangles=len(data)//39,metadata=meta,checks=baselines))
        print("VERIFIED",sid,len(loaded),len(data)//39,hashed(glb),flush=True)


def points(obj):
    m = obj.data
    matrix = np.array(obj.matrix_world, dtype="f8")
    xyz = np.empty(len(m.vertices)*3,"f4")
    m.vertices.foreach_get("co",xyz)
    xyz = xyz.reshape(-1,3)@matrix[:3,:3].T+matrix[:3,3]
    faces = m.loop_triangles
    index = np.empty(len(faces)*3,"i4")
    faces.foreach_get("vertices",index)
    palette = np.empty(len(faces),"i4")
    faces.foreach_get("material_index",palette)
    tris = xyz[index].reshape(-1,3,3)
    normals = np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0])
    if not np.all(np.isfinite(tris)) or np.any(np.linalg.norm(normals,axis=1)<1.e-9):
        raise ValueError(obj.name+" degenerate")
    return tris,normals,palette


def inspect(obj):
    t, n, idx = points(obj)
    names = [m.name for m in obj.data.materials]
    if any(not m.startswith("sRGB-") for m in names):
        raise ValueError((obj.name,names))
    palette = sorted([(name,int(np.sum(idx==i))) for i,name in enumerate(names)])
    return dict(count=len(t),bounds=[t.min((0,1)).tolist(),t.max((0,1)).tolist()],
                mean=t.mean((0,1),dtype="f8").tolist(),normals=np.abs(n).mean(0,dtype="f8").tolist(),
                palette=palette,materials=len(names))


def extract(obj):
    t,n,idx = points(obj)
    n /= np.linalg.norm(n,axis=1)[:,None]
    # Bake daylight once, keeping actual sRGB on the north-south facade.
    sun = np.array([-.36,-.48,.80])
    shade = .82+.24*np.maximum(0,n@sun)+.035*n[:,2]
    base = np.array([list(bytes.fromhex(m.name[5:11])) for m in obj.data.materials])
    return t,np.clip(np.rint(base[idx]*shade[:,None]),0,255).astype("u1")


def main():
    args = sys.argv[sys.argv.index("--")+1:]
    pid, white, destination, captures, *campus = args
    if len(campus) > 1:
        raise ValueError("Only one original Blender extraction is supported")
    sys.dont_write_bytecode = True
    sys.path.insert(0,str(Path(__file__).parent))
    from importlib import import_module
    mod = import_module("place_"+pid)
    model = Place(pid,Path(white).resolve(),Path(destination).resolve(),mod.FRAME,mod.ANCHOR,mod.YAW)
    model.campus_folder = Path(campus[0]).resolve() if campus else None
    mod.detail(model)
    model.finish(Path(captures).resolve())


if __name__=="__main__":
    main()
