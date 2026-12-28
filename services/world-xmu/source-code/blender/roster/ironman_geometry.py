"""Millimetre pattern cutting for the two forms of the red and gold suit.

Design coordinates are (anatomical left, forward, height). Construct both
skins directly in the same rest pose. Each editable object has its own
origin-independent changeover time in the first UV channel.
"""
from collections import defaultdict
from math import sin, cos, tau, pi, copysign
import bpy
import bmesh
from mathutils import Vector

from geometry import Part

# The first three and the soft underlayer form the different grades of alloy.
SURFACES = {
    "Main": ("880e20", .76, .218),
    "Accent": ("d7a565", .89, .25),
    "Trim": ("999fab", .89, .27),
    "Carbon": ("241f2a", .56, .36),
    "Ceramic": ("500d1a", .62, .29),
    "Emitter": ("dcfbff", .18, .18, "b7eeff"),
    "Weave": ("202126", .035, .70),
    "Hem": ("353439", .04, .55),
    "Twill": ("333336", .04, .62),
    "Leather": ("16151a", .06, .44),
    "Skin": ("c98964", 0, .62),
    "Lips": ("a35b48", 0, .59),
    "Hair": ("291e1a", 0, .69),
    "Lock": ("3f2c23", .02, .63),
    "Brow": ("261d1c", 0, .61),
    "Lens": ("3a2821", .39, .13),
    "Rim": ("b99469", .76, .24),
    "Frame": ("716c66", .74, .32),
    "Core": ("8eecee", .18, .20, "50e7fa"),
}
MATERIALS = {}


def linear(text):
    return tuple(((int(text[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1,)


def material(name):
    if name in MATERIALS:
        return MATERIALS[name]
    color, metal, rough, *emission = SURFACES[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    mat.diffuse_color = shader.inputs["Base Color"].default_value = linear(color)
    mat.metallic = shader.inputs["Metallic"].default_value = metal
    mat.roughness = shader.inputs["Roughness"].default_value = rough
    if emission:
        shader.inputs["Emission Color"].default_value = linear(emission[0])
        shader.inputs["Emission Strength"].default_value = 1.7
    if name in ("Main", "Accent", "Ceramic"):
        shader.inputs["Coat Weight"].default_value = .48 if name == "Main" else .22
        shader.inputs["Coat Roughness"].default_value = .155
    MATERIALS[name] = mat
    return mat


def blend(a, b, t):
    return a + (b - a) * t


def saturate(a):
    return max(0, min(1, a))


def edge(a, b, t):
    return saturate((t - a) / (b - a))


def wavefront(bone, pt):
    """Arrival in source frames at 24 Hz. The shell and garment share a field.

    Routing is anatomical rather than radial so a raised hand cannot trigger
    the helmet. UVs stay attached when the character moves or changes pose.
    """
    x, depth, z = pt
    x = abs(x)
    if bone == "Head":
        return 62.29 + 5.94 * edge(-124, 106, depth - .28 * (z - 1670)) + .45 * edge(1640, 1550, z)
    if bone.startswith(("UpperArm", "Forearm", "Hand")):
        return 35.5 + 14.0 * edge(1455, 750, z) + .6 * edge(190, 305, x)
    if bone.startswith(("Thigh", "Shin", "Boot")):
        return 44 + 15.3 * edge(1005, 0, z)
    distance = (x * x + (z - 1358) ** 2 + (max(0, 135 - depth) * .93) ** 2) ** .5
    return 26 + 18.1 * edge(15, 435, distance)


def power(x, n):
    return copysign(abs(x) ** n, x)


def ellipse(x, d, z, width, depth, angle, exponent):
    return Vector((x + width * power(sin(angle), exponent),
                   d + depth * power(cos(angle), exponent), z))


class Pattern:
    """Assemble disconnected hard panels into one editable mesh per joint."""
    def __init__(self, collection, bone, sign=1):
        self.collection = collection
        self.bone = bone
        self.sign = sign
        self.vertices, self.faces, self.surfaces = [], [], []
        self.smooth = []

    def vertex(self, p):
        self.vertices.append((p[0] * self.sign, p[1], p[2]))
        return len(self.vertices) - 1

    def face(self, ids, finish, smooth=False):
        self.faces.append(ids)
        self.surfaces.append(finish)
        self.smooth.append(smooth)

    def stack(self, finish, loops, smooth=True, cap=True, close=True):
        rows = [[self.vertex(v) for v in loop] for loop in loops]
        for i, (a, b) in enumerate(zip(rows, rows[1:])):
            for j in range(len(a) if close else len(a) - 1):
                k = (j + 1) % len(a)
                self.face((a[j], a[k], b[k], b[j]),
                          finish if isinstance(finish, str) else finish[min(i, len(finish)-1)], smooth)
        if cap:
            self.face(rows[0][::-1], finish if isinstance(finish, str) else finish[0])
            self.face(rows[-1], finish if isinstance(finish, str) else finish[-1])

    def form(self, finish, rings, n=24, exponent=1.0, warp=None, smooth=True):
        """A horizontal section is (height, half-width, half-depth, x, forward)."""
        loops = []
        for ring in rings:
            z, w, r, x, d = ring
            row = []
            for i in range(n):
                a = i * tau / n
                v = ellipse(x, d, z, w, r, a, exponent)
                row.append(warp(v, a, z) if warp else v)
            loops.append(row)
        self.stack(finish, loops, smooth)

    def oval(self, finish, p, radii, n=14, m=8, tilt=0, yaw=0):
        w, d, h = radii
        x, y, z = p
        def point(theta, a):
            u, v, t = w*cos(theta)*sin(a), d*cos(theta)*cos(a), h*sin(theta)
            u, t = u*cos(tilt)-t*sin(tilt), t*cos(tilt)+u*sin(tilt)
            return (x+u*cos(yaw)-v*sin(yaw), y+v*cos(yaw)+u*sin(yaw), z+t)
        self.stack(finish, [[point((j/m-.5)*3.04, k*tau/n) for k in range(n)] for j in range(m + 1)])

    def wire(self, finish, path, radius, n=6, flat=1.0, axis=(0, 1, 0)):
        points = list(map(Vector, path))
        radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(path)
        guide = Vector(axis)
        rings = []
        for i, p in enumerate(points):
            tangent = (points[min(i+1, len(points)-1)] - points[max(0, i-1)]).normalized()
            if abs(guide.dot(tangent)) > .999:
                guide = tangent.orthogonal().normalized()
            across = guide.cross(tangent).normalized()
            guide = tangent.cross(across).normalized()
            rings.append([p + radii[i]*(across*cos(k*tau/n) + guide*flat*sin(k*tau/n)) for k in range(n)])
        self.stack(finish, rings)

    def panel(self, finish, grid, back):
        """Loft a curved panel with a closed return and hard outside edges."""
        offset = Vector(back)
        front = [[self.vertex(v) for v in row] for row in grid]
        rear = [[self.vertex(Vector(v) + offset) for v in row] for row in grid]
        for layer in (front, rear):
            for a, b in zip(layer, layer[1:]):
                for i in range(len(a)-1):
                    self.face((a[i],a[i+1],b[i+1],b[i]), finish, True)
        def rim(rows):
            return (rows[0] + [row[-1] for row in rows[1:-1]] + rows[-1][::-1]
                    + [row[0] for row in rows[-2:0:-1]])
        a, b = map(rim, (front, rear))
        for i in range(len(a)):
            self.face((a[i-1],a[i],b[i],b[i-1]), finish)

    def plate(self, finish, contour, rise=3, bevel=2, normal=(0, 1, 0), smooth=False):
        """Bevel and crown an outline with changing depth, including the return lip."""
        pts = [Vector(v) for v in contour]
        center = sum(pts, Vector()) / len(pts)
        direction = Vector(normal).normalized()
        inside = [p.lerp(center, min(.37, bevel / max(1, (center-p).length))) for p in pts]
        loops = [[p-direction*bevel for p in pts], pts, [p+direction*bevel*.65 for p in inside]]
        self.stack(finish, loops, smooth, cap=False)
        start = len(self.vertices) - len(pts) * 3
        self.face(tuple(range(start+len(pts)-1, start-1, -1)), finish)
        tip = self.vertex(center + direction*(rise+bevel*.65))
        start += len(pts) * 2
        for i in range(len(pts)):
            self.face((start+i, start+(i+1)%len(pts), tip), finish, smooth)

    def disc(self, finish, p, axis, radius, depth=3, n=16):
        axis = Vector(axis).normalized()
        u = axis.orthogonal().normalized()
        v = u.cross(axis)
        self.stack(finish, [[Vector(p)+axis*t + (cos(k*tau/n)*u+sin(k*tau/n)*v)*r
                              for k in range(n)] for t, r in
                             ((-depth, radius), (0, radius), (min(1.5, depth*.5), radius*.91))])

    def bind(self, rig):
        name = self.collection + " · " + self.bone
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([(x*.001, -d*.001, z*.001) for x, d, z in self.vertices], [], self.faces)
        names = list(dict.fromkeys(self.surfaces))
        for key in names:
            mesh.materials.append(material(key))
        for i, poly in enumerate(mesh.polygons):
            poly.material_index = names.index(self.surfaces[i])
            poly.use_smooth = self.smooth[i]
        if mesh.validate():
            raise ValueError("Invalid mesh: "+name)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        uv = mesh.uv_layers.new(name="SuitTiming")
        times = [wavefront(self.bone, xyz) / 72 for xyz in self.vertices]
        # Use the second component for a deterministic grain across the edge.
        for i, loop in enumerate(mesh.loops):
            j = loop.vertex_index
            uv.data[i].uv = (times[j], self.vertices[j][2] / 1820)
        obj = bpy.data.objects.new(name, mesh)
        layer = bpy.data.collections.get(self.collection)
        if not layer:
            layer = bpy.data.collections.new(self.collection)
            bpy.context.scene.collection.children.link(layer)
        layer.objects.link(obj)
        obj.parent = rig
        groups = defaultdict(list)
        for i, (x, d, z) in enumerate(self.vertices):
            # Only the soft waist and collar can flex. Plates have rigid weights.
            weight = 1.0
            if self.bone == "Torso" and z < 1160:
                weight = edge(980, 1160, z)
                groups[("Pelvis", round(1-weight, 3))].append(i)
            if self.bone.startswith("Forearm_") and self.collection.startswith("01") and z>1105:
                weight = edge(1226,1105,z)
                groups[("UpperArm_"+self.bone[-1],round(1-weight,3))].append(i)
            groups[(self.bone, round(weight, 3))].append(i)
        for (key, weight), indices in groups.items():
            if weight:
                (obj.vertex_groups.get(key) or obj.vertex_groups.new(name=key)).add(indices, weight, "REPLACE")
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = rig
        return Part.from_object(obj)
