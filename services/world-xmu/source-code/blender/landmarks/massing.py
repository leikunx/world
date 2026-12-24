"""Construct the two independent, local, metre-scaled Blender collections.

All construction planes use (right, inward, up). The only interchange with
the campus is through the named frame and its Y-up conversion at load time.
The white mesh doubles as a small construction schedule for the always-present
terrain, roof and collision layer. Ornament travels as optional Blender GLBs.
"""

import json
from collections import defaultdict
from math import cos, sin, tau

import bmesh
import bpy


def linear(code):
    def channel(n):
        f = n / 255
        return f / 12.92 if f <= 0.04045 else ((f + 0.055) / 1.055) ** 2.4

    return tuple(channel(n) for n in bytes.fromhex(code)) + (1,)


def snap(f):
    return round(f, 5) if abs(f - round(f)) > 0.000001 else round(f)


class Mesh:
    def __init__(self):
        self.points, self.faces, self.colors = [], [], []
        self.count = 0

    def loft(self, rings, color):
        self.count += 1
        bottom = len(self.points)
        n = len(rings[0])
        assert n >= 3 and len(rings) >= 2
        for k, ring in enumerate(rings):
            assert len(ring) == n
            b = len(self.points)
            self.points.extend(ring)
            self.colors.extend([color] * n)
            if k:
                for i in range(n):
                    j = (i + 1) % n
                    self.faces.append((b - n + i, b - n + j, b + j, b + i))
        self.faces.append(tuple(reversed(range(bottom, bottom + n))))
        self.faces.append(tuple(range(b, b + n)))

    def build(self, group, name, mats, white):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        # Only local shells. Do not weld coincident risers to their neighbours.
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        if mesh.validate():
            raise RuntimeError(f"Invalid faces in {name}")
        if white:
            # Monochrome tonal separation of openings and roofing lets us
            # inspect the entrance against the far interior wall.
            tint = (
                "b6b9bf"
                if name == "Eaves"
                else "edece8"
                if name == "South loggia"
                else "dadada"
            )
            self.colors = [
                "696d76"
                if c in ("3d504e", "573b31", "364251", "43383b", "663d32")
                else tint
                for c in self.colors
            ]
        colors = list(dict.fromkeys(self.colors))
        for color in colors:
            if color not in mats:
                mat = mats[color] = bpy.data.materials.new("XMU_" + color)
                mat.diffuse_color = linear(color)
                mat.roughness = 0.8
            mesh.materials.append(mats[color])
        if colors:
            rgb = {color: linear(color) for color in colors}
            attr = mesh.color_attributes.new(
                name="Pigment", type="BYTE_COLOR", domain="POINT"
            )
            attr.data.foreach_set("color", [v for key in self.colors for v in rgb[key]])
            mesh.color_attributes.active_color = attr
            indices = {v: i for i, v in enumerate(colors)}
            mesh.polygons.foreach_set(
                "material_index",
                [indices[self.colors[p.vertices[0]]] for p in mesh.polygons],
            )
        obj = bpy.data.objects.new(name, mesh)
        group.objects.link(obj)
        obj["pieces"] = self.count
        return obj


def profile(x, d, y, w, b, h, angle, tilt, shape):
    # y denotes the height at the centre of the upper face, not object centre.
    c, s, t, r = cos(angle), sin(angle), cos(tilt), sin(tilt)
    ends = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    if shape:
        ends = [(cos(tau * i / shape), sin(tau * i / shape)) for i in range(shape)]

    def pt(u, v, f):
        a = w * 0.5 * u
        n = b * 0.5 * v * t - f * r
        return (
            x + a * c - n * s,
            d + a * s + n * c,
            y - h * 0.5 + b * 0.5 * v * r + f * t,
        )

    return [[pt(u, v, f) for u, v in ends] for f in [-h * 0.5, h * 0.5]]


def crown(w, d, h, cut):
    # Same corner lift and gallery cutback as the public Jiannan eave kit.
    def point(i, j, k):
        u, v = i / 18, j / 7
        rise = h * max(0, min(1 - abs(v), 3 * (1 - abs(u)))) ** 1.42
        rise += 1.02 * abs(u) ** 6 * (0.23 + 0.77 * abs(v) ** 3)
        if cut and v < 0:
            v *= 1 - 0.53 * min(1, max(0, (7.4 - abs(u) * w / 2) * 2))
        base = (
            (-0.48 + 1.02 * abs(u) ** 6 * (0.23 + 0.77 * abs(v) ** 3))
            if k < 0
            else rise
        )
        return (w * u / 2, d * v / 2, base)

    return [
        [point(i, j, k) for j in range(-7, 8)]
        + [point(i, j, -0.3) for j in range(7, -8, -1)]
        for i in range(-18, 19)
        for k in (0,)
    ]


class Site:
    def __init__(self, key, name, frame):
        self.key, self.name, self.frame = key, name, frame
        self.layers = defaultdict(Mesh)
        self.section = "Shell"
        self.schedule = []
        self.colors = []
        self.ornament = False
        self.extra = {}

    def record(self, mode, color, values):
        if self.ornament or mode == "study":
            return
        if color not in self.colors:
            self.colors.append(color)
        self.schedule.append(
            [mode, self.colors.index(color), *[snap(i) for i in values]]
        )

    def part(self, x, d, y, w, b, h, color, mode="", rot=0, n=0, tilt=0):
        assert min(w, b, h) > 0 and len(color) == 6
        if mode == "wall" and y - h < -5:
            # Sub-grade masonry stops just below the local earth in a stand-
            # alone study. Preserve deeper foundations in the runtime survey.
            bottom = -1.56 - min(1.45, max(0, d + b / 2 - 15) * 0.032)
            self.layers[self.section].loft(
                profile(x, d, y, w, b, y - bottom, rot, tilt, n), color
            )
        else:
            self.layers[self.section].loft(
                profile(x, d, y, w, b, h, rot, tilt, n), color
            )
        values = [x, d, y, w, b, h, rot, n, tilt]
        while len(values) > 6 and not values[-1]:
            values.pop()
        self.record(mode, color, values)

    def post(self, x, d, top, r, h, color, mode="", n=20):
        self.part(x, d, top, r * 2, r * 2, h, color, mode, n=n)

    def span(self, a, b, y, w, h, color, mode=""):
        from math import atan2, hypot

        x, d = a
        dx, dz = b[0] - x, b[1] - d
        self.part(
            x + dx / 2, d + dz / 2, y, hypot(dx, dz), w, h, color, mode, atan2(dz, dx)
        )

    def roof(self, x, d, y, w, b, h, color, cut=False):
        rings = crown(w, b, h, cut)
        self.layers[self.section].loft(
            [[(x + i, d + j, y + k) for i, j, k in ring] for ring in rings], color
        )
        self.record("hip", color, [x, d, y, w, b, h, int(cut)])

    def save(self, path, white):
        scene = bpy.context.scene
        if white:
            col = bpy.data.collections.new(self.name)
            scene.collection.children.link(col)
        else:
            col = bpy.data.collections[self.name]
            for proxy in ("Ground stalls", "Upper stalls"):
                if proxy in col.objects:
                    bpy.data.objects.remove(col.objects[proxy], do_unlink=True)
        scene.unit_settings.system = "METRIC"
        scene.unit_settings.scale_length = 1
        scene["siteCode"] = self.key
        scene["frame"] = self.frame
        scene["facing"] = "-Y" if self.key == "jiannan" else "diagonal +X -Y"
        scene["campusBasis"] = "SIM-1 (x,z,yaw,baseY)"
        scene["stage"] = "white" if white else "detail"
        mats = {}
        for label, mesh in self.layers.items():
            if not mesh.points:
                continue
            original = col.objects.get(label)
            obj = mesh.build(col, label, mats, white)
            if original:
                previous = original.data
                original.data = obj.data
                bpy.data.objects.remove(obj, do_unlink=True)
                if not previous.users:
                    bpy.data.meshes.remove(previous)
                original.data.name = label
            elif not white:
                obj["detail"] = True
        if not white and self.key == "jiannan":
            from house import place_seats

            place_seats(self, col, mats)
            from inscriptions import outline

            # Full Blender asset includes the face. The walking scene
            # streams its four raised inscriptions as an independent GLB.
            title = outline("Hall", 3.52, 0.812, 0.035)
            title.location = (0, -2.077, 14.012)
            title.data.materials.append(
                mats["726e61"] if "726e61" in mats else mats["847863"]
            )
            col.objects.link(title)
            scene.collection.objects.unlink(title)
        bpy.context.view_layer.update()
        view = scene.display.shading
        view.light = "STUDIO"
        view.color_type = "MATERIAL"
        view.show_cavity = True
        view.cavity_type = "BOTH"
        scene.view_settings.view_transform = "Standard"
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)

    def data(self):
        return (
            json.dumps(
                {
                    "frame": self.frame,
                    "colors": self.colors,
                    "parts": self.schedule,
                    **self.extra,
                },
                separators=(",", ":"),
            )
            + "\n"
        )
