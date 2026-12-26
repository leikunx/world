"""Surface-fitted tailoring for the pilots and the seaside outfits."""

from collections import defaultdict
from math import cos, exp, sin, tau

import bmesh
import bpy
from mathutils import Vector

from geometry import mesh_part
from linyu_detail import Surface, curve_paths
from skinning import kind


class GarmentTrim:
    def __init__(self, source, materials, back=False):
        self.source = source
        self.surface = Surface((source,))
        self.materials = materials
        self.direction = -1 if back else 1
        self.meshes = defaultdict(lambda: ([], []))

    def point(self, point, offset):
        x, z = point
        hit = self.surface.point((x, -.44 * self.direction, z), (0, self.direction, 0), offset)
        if hit is None:
            raise ValueError(f"Trim misses {self.source.object.name} at {(x, z)}")
        return hit

    def patch(self, outline, role, height, bed=-.0011):
        vertices, faces = self.meshes[role]
        start, count = len(vertices), len(outline)
        vertices.extend(self.point(point, lift) for lift in (bed, height) for point in outline)
        rim = range(start, start + count)
        faces.extend((tuple(reversed(rim)), tuple(i + count for i in rim)))
        for i in rim:
            j = start + (i - start + 1) % count
            faces.append((i, j, j + count, i + count))

    def seam(self, guide, role, width, height=.0009, steps=3, taper=.54):
        points = list(curve_paths(guide, steps))
        vertices, faces = self.meshes[role]
        start = len(vertices)
        for i, center in enumerate(points):
            tangent = points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]
            across = Vector((-tangent.y, tangent.x)).normalized()
            feather = taper if i in (0, len(points) - 1) else 1
            half = across * (width * feather / 2)
            vertices.extend((self.point(center - half, -.0012), self.point(center, height * feather),
                             self.point(center + half, -.0012)))
        for i in range(len(points) - 1):
            a = start + i * 3
            for face in ((a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)):
                faces.append(face if self.direction > 0 else tuple(reversed(face)))

    def append(self, parts, name, inputs):
        # Use the underlying component's weight region, including the rigid pack
        # straps and lateral sleeves. The name suffix retains left/right binding.
        region = kind(self.source, inputs)
        for role, (vertices, faces) in self.meshes.items():
            section = (*self.source.section[:2], "Uniform details")
            part = mesh_part(section, f"uniform_{role.lower()}_{name}", vertices, faces, role)
            part.object.data.materials.append(self.materials[role])
            part.object["roster_weight"] = region
            part.object["uniform_support"] = self.source.object.name
            parts.append(part)


def rectangle(x, z, width, height, corner, slant=0):
    w, h = width / 2, height / 2
    return tuple((x + dx + dz * slant, z + dz) for dx, dz in (
        (-w + corner, -h), (w - corner, -h), (w, -h + corner), (w, h - corner),
        (w - corner, h), (-w + corner, h), (-w, h - corner), (-w, -h + corner),
    ))


def fitted_ring(source, lining, name, stations, segments, materials, second_color=False):
    center = Vector((0, .010, 0))
    surface = Surface((source,))
    support = Surface((lining,))
    vertices, faces = [], []
    for z, body_z, outer_z, blend, offset in stations:
        for j in range(segments):
            angle = j * tau / segments
            if second_color and j in (1, segments - 1):
                angle = .315 if j == 1 else -.315
            direction = Vector((sin(angle), -cos(angle), 0))
            body = center + Vector((0, 0, body_z))
            outer = center + Vector((0, 0, outer_z))
            foot = support.point(body + direction * .35, -direction, 0)
            edge = surface.point(outer + direction * .35, -direction, 0)
            if foot is None or edge is None:
                raise ValueError(f"{name} cannot fit the ring at {z=} and {angle=}")
            point = foot.lerp(edge, blend)
            point.z = z
            # Cover the original edge where the waistband and the shell overlap.
            if source is not lining and 1.188 < z < 1.219:
                same_height = center + Vector((0, 0, z))
                hit = surface.point(same_height + direction * .35, -direction, 0)
                if hit is not None and hit.dot(direction) > point.dot(direction):
                    point = hit
            vertices.append(point + direction * offset)
    for i in range(len(stations) - 1):
        for j in range(segments):
            a, b = i * segments + j, i * segments + (j + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    finish = "Main" if second_color else "Underlayer"
    part = mesh_part(source.section, name, vertices, faces, finish)
    mesh = part.object.data
    mesh.materials.append(materials[finish])
    if second_color:
        mesh.materials.append(materials["Underlayer"])
    for face in mesh.polygons:
        face.use_smooth = True
        if second_color and face.index % segments in (segments - 1, 0):
            face.material_index = 1
    return part


def fit_lanyu_waist(parts, palette, sources):
    jacket = sources["pilot_cropped_flight_jacket"]
    body = sources["pilot_flight_suit"]
    old_band = sources["pilot_jacket_waistband"]
    old_welt = sources["pilot_waistband_welt"]
    old_name = old_band.object.name
    for part in (old_band, old_welt):
        parts.remove(part)
        bpy.data.objects.remove(part.object, do_unlink=True)
    stations = tuple((z, 1.180, 1.220, blend, offset) for z, blend, offset in (
        (1.224, 1., -.0038), (1.217, .99, .0056), (1.195, .55, .0046),
        (1.187, .36, .0035), (1.182, .00, -.0011),
    ))
    hem = fitted_ring(jacket, body, old_name, stations, 30, palette, second_color=True)
    hem.object["roster_weight"] = "torso"
    parts.append(hem)


def fit_qingxian_collar(parts, palette, sources):
    neck = sources["qingxian_neck"]
    stations = tuple((z, z, z, 0., offset) for z, offset in (
        (1.393, -.0012), (1.403, .0030), (1.423, .0046),
        (1.434, .0045), (1.438, .0024), (1.439, -.0009),
    ))
    facing = fitted_ring(neck, neck, "qingxian_flight_collar_facing", stations, 30, palette)
    facing.object["roster_weight"] = "neck"
    parts.append(facing)


def fit_zhiqing_lapel(sources):
    for name in ("zhiqing_torsocroppedjacket", "zhiqing_torsocrosscollar", "zhiqing_torsocollartopstitch"):
        mesh = sources[name].object.data
        if "croppedjacket" in name:
            bm = bmesh.new()
            bm.from_mesh(mesh)
            edges = [edge for edge in bm.edges if edge.calc_length() > .014 and any(
                abs(vertex.co.x) < .054 and abs(vertex.co.z - 1.3) < .061 and vertex.co.y < -.07
                for vertex in edge.verts)]
            bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
            bm.to_mesh(mesh)
            bm.free()
        for vertex in mesh.vertices:
            p = vertex.co
            if p.y < -.060:
                p.y -= .009 * exp(-(p.x / .026) ** 4 - ((p.z - 1.301) / .028) ** 4)
        mesh.update()


def lanyu(parts, inputs, materials, sources):
    fit_lanyu_waist(parts, materials, sources)
    jacket = GarmentTrim(sources["pilot_cropped_flight_jacket"], materials)
    for side in (-1, 1):
        pocket = [(side * x, z) for x, z in ((.095, 1.234), (.103, 1.257), (.111, 1.281), (.119, 1.308))]
        jacket.seam(pocket, "Main", .014, .0031, steps=3)
        jacket.seam([(side * (abs(x) - .0032), z + .0012) for x, z in pocket[1:]],
                    "Underlayer", .0038, .0030, steps=3)
        for position in (1.232, 1.311):
            x = side * (.094 if position < 1.25 else .120)
            jacket.patch(rectangle(x, position, .010, .0036, .0007, .31 * side), "Main", .0016)
    jacket.append(parts, "flight_pocket_welts", inputs)

    for side, x, slope in (("L", .140, -.25), ("R", -.149, .25)):
        keep = GarmentTrim(sources[f"pilot_harness_shoulder_loop_{side.lower()}"], materials)
        # Two parallel metal bars turn the webbing back onto the shoulder loop.
        for delta in (-.008, .008):
            keep.patch(rectangle(x + slope * delta, 1.447 + delta, .020, .0056, .0012, slope),
                       "Hardware", .0031)
        for delta in (-.0075, .0075):
            keep.patch(rectangle(x + delta, 1.447, .0046, .016, .001, slope), "Hardware", .0025)
        keep.append(parts, f"flight_shoulder_ladderlock_{side}", inputs)


def qingxian(parts, inputs, materials, sources):
    fit_qingxian_collar(parts, materials, sources)
    jacket = GarmentTrim(sources["qingxian_cropped_aviator_jacket"], materials)
    jacket.patch(rectangle(.067, 1.299, .037, .017, .004, .14), "Underlayer", .0021)
    jacket.patch(rectangle(.067, 1.299, .032, .012, .003, .14), "Trim", .0036, bed=.0014)
    jacket.seam(((.054, 1.296), (.063, 1.296), (.070, 1.301), (.079, 1.301)),
                "Accent", .0042, .0051, steps=2)
    for side in (-1, 1):
        for z in (1.274, 1.309):
            for i in range(6):
                x = .034 + i * .011
                jacket.seam(((side * x, z), (side * (x + .0068), z + .0002)),
                            "Trim", .0021, .0010, steps=2)
    jacket.append(parts, "aviator_unit_badge_and_panel_stitching", inputs)

    for side, sign in (("L", 1), ("R", -1)):
        keep = GarmentTrim(sources[f"qingxian_pack_shoulder_harness_{side.lower()}"], materials)
        # Short stamped keepers suit the narrower webbing of the small pack.
        center = .133 * sign
        for z in (1.337, 1.349):
            keep.patch(rectangle(center, z, .014, .006, .0017, -.20 * sign), "Hardware", .0048)
        keep.patch(rectangle(center, 1.343, .013, .008, .0019, -.20 * sign), "Grip", .0022)
        keep.append(parts, f"aviator_shoulder_keeper_{side}", inputs)


def linyu(parts, inputs, materials, sources):
    source = sources["linyu_torsowindbreaker"]
    chest = GarmentTrim(source, materials)
    for side in (-1, 1):
        trace = [(side * x, z) for x, z in ((.128, 1.226), (.107, 1.246), (.070, 1.264), (.016, 1.271))]
        chest.seam(trace, "Accent", .0050, steps=3)
    chest.append(parts, "windbreaker_front_yoke", inputs)

    back = GarmentTrim(source, materials, back=True)
    back.seam(((-.149, 1.323), (-.090, 1.330), (0, 1.335), (.090, 1.330), (.149, 1.323)),
              "Accent", .0058, steps=3)
    back.append(parts, "windbreaker_back_yoke", inputs)


def leaf(trim, root, tip, width):
    a, b = Vector(root), Vector(tip)
    stem = b - a
    cross = Vector((-stem.y, stem.x)).normalized() * width / 2
    knee = a + stem * .47
    trim.patch((a, knee + cross, b, knee - cross), "Accent", .0019)
    trim.seam((a, b), "Petal", .0020, .0025, steps=2)


def zhiqing(parts, inputs, materials, sources):
    fit_zhiqing_lapel(sources)
    jacket = GarmentTrim(sources["zhiqing_torsocroppedjacket"], materials)
    for stem, leaves in (
        (((.042, 1.303), (.060, 1.309), (.074, 1.317), (.083, 1.327)),
         (((.059, 1.309), (.057, 1.327), .007), ((.067, 1.312), (.088, 1.304), .007),
          ((.093, 1.337), (.111, 1.327), .007))),
        (((-.083, 1.309), (-.078, 1.318), (-.070, 1.329)),
         (((-.081, 1.314), (-.098, 1.325), .006), ((-.078, 1.320), (-.063, 1.315), .006))),
        (((.082, 1.167), (.093, 1.176), (.104, 1.189), (.109, 1.198)),
         (((.094, 1.177), (.095, 1.197), .007), ((.099, 1.184), (.118, 1.173), .008))),
    ):
        jacket.seam(stem, "Petal", .0032, .0015, steps=3)
        for a, b, width in leaves:
            leaf(jacket, a, b, width)
    jacket.append(parts, "jasmine_sprig_extensions", inputs)

    for side, sign in (("L", 1), ("R", -1)):
        cuff = GarmentTrim(sources[f"zhiqing_upperarmsleeve_{side.lower()}"], materials)
        cuff.seam(((sign * .206, 1.227), (sign * .212, 1.237), (sign * .218, 1.252)),
                  "Petal", .0028, .0014, steps=3)
        leaf(cuff, (sign * .212, 1.236), (sign * .225, 1.243), .007)
        leaf(cuff, (sign * .215, 1.243), (sign * .207, 1.254), .006)
        cuff.append(parts, f"jasmine_sleeve_sprig_{side}", inputs)


def embellish(character, parts, inputs, palette):
    tailor = {"lanyu": lanyu, "qingxian": qingxian, "linyu": linyu, "zhiqing": zhiqing}.get(character)
    if tailor is None:
        return
    sources = {part.name: part for part in parts}
    materials = palette
    if character == "zhiqing":
        thread = sources["zhiqing_torsojasmineembroidery"].object.data.materials[0]
        materials = {**palette, "Petal": thread}
    tailor(parts, inputs, materials, sources)
