"""Tailor Linling's egret armor around the existing Sculta airframe."""

from math import cos, exp, pi, sin

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import Part, mesh_part
from palette import TINT
from skinning import smooth


ROOT = "linling"


def blade(section, name, stations, facing, role, side=1, soften=False):
    """Loft a thin, closed blade with a raised rib and two beveled edges.

    Stations give the center, half width, and rib height in Blender meters.
    The width follows the tangent, so it turns through swept tips.
    """
    samples = [(Vector(point), width, height) for point, width, height in stations]
    vertices, faces = [], []
    for index, (point, width, height) in enumerate(samples):
        before = samples[max(index - 1, 0)][0]
        after = samples[min(index + 1, len(samples) - 1)][0]
        tangent = (after - before).normalized()
        across = tangent.cross(Vector(facing)).normalized()
        outward = across.cross(tangent)
        ring = (
            point - across * width,
            point - across * width * .68 + outward * height * .50,
            point + outward * height,
            point + across * width * .68 + outward * height * .50,
            point + across * width,
            point - outward * height * .42,
        )
        vertices.extend((side * v.x, v.y, v.z) for v in ring)
        if index:
            start = (index - 1) * len(ring)
            for column in range(len(ring)):
                left, right = start + column, start + (column + 1) % len(ring)
                faces.append((left, right, right + len(ring), left + len(ring)))
    count = len(vertices) // len(samples)
    faces.extend((tuple(reversed(range(count))), tuple(range(len(vertices) - count, len(vertices)))))
    part = mesh_part((ROOT, *section), name, vertices, faces, role)
    if soften:
        for polygon in part.object.data.polygons:
            polygon.use_smooth = len(polygon.vertices) == 4
    return part


def shoulders(side, suffix):
    group = ("Shoulder armor",)
    # The crest wraps over the shell. The lower plumes overlap its bases
    # and splay along the shoulder rather than extending across the elbow.
    yield blade(group, f"Shoulder_Egret_Crest_{suffix}", (
        ((.129, -.023, 1.385), .018, .009),
        ((.164, -.045, 1.416), .033, .016),
        ((.204, -.050, 1.424), .041, .015),
        ((.252, -.042, 1.431), .035, .012),
        ((.291, -.022, 1.453), .019, .007),
        ((.315, -.007, 1.479), .0015, .0010),
    ), (0, -.62, .78), "Main", side)
    yield blade(group, f"Shoulder_Crest_Powerline_{suffix}", (
        ((.155, -.062, 1.430), .0016, .0013),
        ((.192, -.065, 1.437), .0024, .0016),
        ((.229, -.057, 1.443), .0020, .0014),
        ((.272, -.040, 1.451), .0010, .0011),
    ), (0, -.62, .78), "Power", side)

    for index in range(4):
        offset = index * .015
        tip_offset = index * .010
        yield blade(group, f"Shoulder_Crest_Feather_{index}_{suffix}", (
            ((.151 + offset, -.055 + offset * .52, 1.414), .013, .007),
            ((.218 + offset, -.065 + offset * .66, 1.421 + offset * .48), .015, .008),
            ((.245 + tip_offset, -.056 + offset * .85, 1.434 + offset * .52), .011, .005),
            ((.278 + tip_offset, -.038 + offset * .95, 1.453 + offset * .51), .0012, .0010),
        ), (0, -.63, .78), "Main", side)

    for index in range(5):
        spread = index * .026
        yield blade(group, f"Shoulder_Lower_Plume_{index}_{suffix}", (
            ((.180 + spread * .40, -.065 + spread * .79, 1.400 - .02 * index), .012, .009),
            ((.227 + spread * .13, -.077 + spread * .95, 1.357 - .014 * index), .019, .010),
            ((.260 + spread * .16, -.074 + spread * 1.02, 1.321 - .012 * index), .015, .008),
            ((.287 - spread * .025, -.063 + spread * 1.15, 1.297 - .014 * index), .0012, .001),
        ), (.59, -.78 + spread * 14, .24), "Main" if index < 4 else "Hardware", side)


def hip_feathers(side, suffix):
    group = ("Hip armor",)
    # The rear plume sits on the outer hip. Lower tips follow the thigh
    # and terminate above the shin pivot to preserve the knee bend.
    plumes = (
        (((.125, .055, .969), .015, .007), ((.147, .062, .893), .031, .012),
         ((.162, .059, .775), .034, .011), ((.172, .038, .668), .019, .007),
         ((.171, .013, .593), .0014, .0011)),
        (((.111, -.039, .970), .017, .008), ((.143, -.052, .910), .036, .011),
         ((.160, -.060, .815), .035, .011), ((.154, -.062, .723), .018, .007),
         ((.138, -.068, .660), .0012, .001)),
        (((.103, -.064, .951), .014, .008), ((.126, -.083, .887), .030, .012),
         ((.134, -.090, .816), .029, .011), ((.127, -.089, .748), .014, .006),
         ((.111, -.087, .701), .0014, .001)),
    )
    for index, (stations, facing) in enumerate(zip(plumes, ((.91, .40, 0), (.79, -.63, 0), (.52, -.85, 0)))):
        yield blade(group, f"Thigh_Egret_Plume_{index}_{suffix}", stations, facing,
                    "Hardware" if index == 0 else "Main", side, soften=True)
    yield blade(group, f"Thigh_Rail_{suffix}", (
        ((.159, -.043, .882), .0020, .002),
        ((.171, -.051, .829), .0028, .0014),
        ((.173, -.057, .775), .0018, .0011),
        ((.165, -.063, .736), .0008, .0007),
    ), (.8, -.6, 0), "Power", side)


def waist():
    return blade(("Torso armor",), "Torso_Ceramic_Corselet", (
        ((0, -.082, 1.185), .041, .005),
        ((0, -.074, 1.166), .081, .019),
        ((0, -.069, 1.136), .090, .022),
        ((0, -.065, 1.091), .075, .021),
        ((0, -.066, 1.048), .077, .023),
        ((0, -.072, 1.014), .092, .023),
        ((0, -.079, .987), .053, .019),
        ((0, -.083, .956), .002, .011),
    ), (0, -1, 0), "Main")


def enclosed_shell(section, name, rows, thickness, role):
    # The fitted face sits outside the cloth. The closed underside meets
    # the cloth at the rim, so the shell remains attached at oblique angles.
    height = len(rows)
    width = len(rows[0])
    vertices, faces = [], []
    for offset in (.005, .005 - thickness):
        vertices.extend(point + normal * offset for row in rows for point, normal in row)
    area = height * width
    for row in range(height - 1):
        for column in range(width - 1):
            index = row * width + column
            front = (index, index + 1, index + width + 1, index + width)
            faces.extend((front, tuple(i + area for i in reversed(front))))
    edge = [*range(width), *range(2 * width - 1, area, width),
            *range(area - 2, area - width - 1, -1), *range(area - 2 * width, 0, -width)]
    for start, end in zip(edge, edge[1:] + edge[:1]):
        faces.append((start, end, end + area, start + area))
    part = mesh_part((ROOT, *section), name, vertices, faces, role)
    for polygon in part.object.data.polygons[:2 * (height - 1) * (width - 1)]:
        polygon.use_smooth = True
    return part


def trim(parts_by_name, side, suffix):
    shin = parts_by_name[f"shin_inner_suit_{suffix.lower()}"]
    offset = 0 if side == 1 else .026208
    mesh = shin.object.data
    surface = BVHTree.FromPolygons([v.co for v in mesh.vertices], [tuple(f.vertices) for f in mesh.polygons])
    rows = []
    for z, arc, dip in ((.448, 1.74, .030), (.421, 1.98, .023), (.366, 2.12, .012),
                        (.295, 2.10, .000), (.235, 1.94, -.011), (.170, 1.74, -.019)):
        row = []
        for column in range(15):
            section = (column - 7) / 7
            angle = pi / 2 + section * arc
            direction = Vector((side * cos(angle), sin(angle), 0))
            center = Vector((.098 * side, offset + .012, z - dip * (1 - section ** 2)))
            point, normal, *_ = surface.ray_cast(center + direction * .12, -direction, .16)
            if point is None:
                raise ValueError(f"Calf shell misses {shin.object.name} at {center.z:.3f} m")
            row.append((point, normal))
        rows.append(row)
    yield enclosed_shell(("Leg armor",), f"Shin_Rear_Ceramic_{suffix}", rows, .007, "Main")
    yield blade(("Arm armor",), f"Forearm_Wrist_Rail_{suffix}", (
        ((.228, -.043, 1.101), .0011, .0010),
        ((.235, -.056, 1.069), .0022, .0016),
        ((.235, -.057, 1.018), .0020, .0014),
        ((.242, -.047, .969), .0009, .0010),
    ), (0, -1, 0), "Power", side)
    yield blade(("Leg armor",), f"Shin_Ceramic_Keel_{suffix}", (
        ((.114, -.057 + offset, .459), .015, .011),
        ((.111, -.063 + offset, .407), .021, .010),
        ((.109, -.062 + offset, .302), .018, .007),
        ((.109, -.050 + offset, .228), .010, .006),
        ((.110, -.041 + offset, .177), .002, .002),
    ), (0, -1, 0), "Main", side)
    yield blade(("Leg armor",), f"Shin_Ceramic_Rail_{suffix}", (
        ((.107, -.069 + offset, .431), .0036, .0025),
        ((.108, -.073 + offset, .407), .0035, .0022),
        ((.108, -.074 + offset, .379), .0015, .0016),
    ), (0, -1, 0), "Power", side)
    yield blade(("Leg armor",), f"Boot_Instep_Plate_{suffix}", (
        ((.105, -.051 + offset, .124), .027, .009),
        ((.106, -.069 + offset, .104), .037, .010),
        ((.107, -.093 + offset, .084), .040, .007),
        ((.107, -.120 + offset, .061), .026, .006),
    ), (0, -.68, .73), "Main", side, soften=True)


def collar():
    rows = []
    for height, radius in ((0, 1), (.26, 1.02), (.80, .92), (1, .93)):
        row = []
        for column in range(25):
            angle = -1.19 + column / 24 * (pi + 2 * 1.19)
            normal = Vector((cos(angle), sin(angle), 0))
            top = .023 + .034 * (.5 + .5 * normal.y)
            point = Vector((.052 * radius * normal.x, .009 + .052 * radius * normal.y, 1.421 + top * height))
            row.append((point, normal))
        rows.append(row)
    return enclosed_shell(("Torso armor",), "Neck_Porcelain_Collar", rows, .005, "Main")


def boot_arch(part):
    # Raise the waist of the outsole and preserve the original forefoot
    # and heel contact patches and the articulated ankle above them.
    offset = 0 if part.name.endswith("_l") else .026208
    for vertex in part.object.data.vertices:
        point = vertex.co
        travel = (point.y - offset + .132) / .154
        arch = smooth(.36, .64, travel) * smooth(.88, .64, travel)
        point.z += .023 * arch * smooth(.105, .009, point.z)
    part.object.data.update()


WINGS = {
    "primary": (1.348, .887, .305),
    "secondary": (1.326, .929, .246),
    "covert": (1.300, .977, .173),
}


def fold_wing(part, layer):
    anchor, tip, extension = WINGS[layer]
    for vertex in part.object.data.vertices:
        point = vertex.co
        progress = max(0, min(1, (anchor - point.z) / (anchor - tip)))
        flex = progress ** 1.44
        point.x *= 1 - .088 * flex
        point.y += .066 * flex
        point.z -= extension * flex
    part.object.data.update()


def fringe():
    # Dark blue wisps follow the existing side part and terminate outside
    # the eyes. The crown and temples retain their original armature weights.
    locks = (
        (((.032, -.038, 1.693), .003, .002), ((-.012, -.079, 1.687), .008, .004),
         ((-.049, -.101, 1.660), .012, .005), ((-.074, -.101, 1.625), .012, .004),
         ((-.083, -.076, 1.585), .006, .003), ((-.086, -.048, 1.566), .0008, .0008)),
        (((.035, -.028, 1.704), .004, .002), ((-.013, -.075, 1.697), .007, .003),
         ((-.054, -.094, 1.669), .011, .004), ((-.077, -.088, 1.642), .010, .004),
         ((-.088, -.051, 1.617), .005, .002), ((-.091, -.030, 1.607), .0009, .0009)),
        (((.036, -.021, 1.699), .003, .003), ((.060, -.053, 1.671), .010, .004),
         ((.072, -.058, 1.642), .012, .005), ((.084, -.043, 1.608), .008, .003),
         ((.088, -.011, 1.575), .001, .001)),
        (((.045, -.025, 1.696), .003, .002), ((.068, -.040, 1.666), .008, .003),
         ((.082, -.035, 1.641), .010, .004), ((.092, -.019, 1.613), .006, .003),
         ((.094, .017, 1.589), .001, .001)),
    )
    for index, stations in enumerate(locks):
        facing = (-.56, -.74, .34) if index < 2 else (.73, -.64, .22)
        yield blade(("Head", "Hair"), f"Hair_Side_Part_Lock_{index}", stations,
                    facing, "Hair", soften=True)


def prepare(parts):
    reshaped = []
    wing_sections = ("wing_folded_", "wing_primary_leading_spar", "wing_secondary_leading_spar",
                     "wing_covert_leading_spar")
    for index, part in enumerate(parts):
        name = part.name
        role = None
        if name.startswith(wing_sections):
            layer = next(layer for layer in WINGS if layer in name)
            fold_wing(part, layer)
            reshaped.append(index)
            role = "Main" if "folded_" in name else "Trim"
            if layer == "covert" and "folded_" in name:
                role = "Hardware"
        elif name.startswith(("upperarm_sub_pauldron", "torso_abdominal_plate", "boot_impact_sole", "jet_nacelle")):
            role = "Underlayer"
        elif name.startswith(("upperarm_egret_pauldron", "thigh_tapered_armour", "shin_articulated_knee", "boot_gypsum_chassis")):
            role = "Main"
        elif name.startswith(("thigh_outer_vane", "shin_spar", "forearm_bracer_spline")):
            role = "Trim"
        elif name.startswith(("linling_silver_feather_pin", "collar_porcelain_band")):
            role = "Hardware"
        if role:
            part.object["roster_material"] = role
        if name.startswith(("boot_impact_sole", "boot_gypsum_chassis")):
            boot_arch(part)
            reshaped.append(index)
    bpy.context.view_layer.update()
    for index in reshaped:
        part = parts[index]
        parts[index] = Part.from_object(part.object, part.section)
    parts_by_name = {part.name: part for part in parts}
    parts.extend((waist(), collar()))
    parts.extend(fringe())
    for sign, suffix in ((1, "L"), (-1, "R")):
        parts.extend(shoulders(sign, suffix))
        parts.extend(hip_feathers(sign, suffix))
        parts.extend(trim(parts_by_name, sign, suffix))


def finish(parts, points, palette):
    """Paint the new fringe highlights into the existing hair attribute."""
    for part in parts:
        if not part.name.startswith("hair_side_part_lock_"):
            continue
        mesh = part.object.data
        tint = mesh.color_attributes[TINT]
        span = part.maximum.z - part.minimum.z
        for vertex in mesh.vertices:
            z = (vertex.co.z - part.minimum.z) / span
            highlight = .63 * exp(-((z - .50) / .34) ** 2)
            color = tint.data[vertex.index].color
            sheen = (.018, .055, .143)
            tint.data[vertex.index].color = tuple(
                base + (blue - base) * highlight for base, blue in zip(color[:3], sheen)
            ) + (1.,)
