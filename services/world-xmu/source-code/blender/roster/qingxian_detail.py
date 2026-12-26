"""Tailor Qingxian's orange flight jacket and silver compressor."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from linyu_detail import Surface, curve_paths, surface_piece
from refinement import colour_panel


def collar():
    """An open, softly rolled collar with its lower edge seated in the jacket."""
    count = 49
    outline = (
        (0, .061, .057, .064), (.24, .059, .055, .062),
        (.78, .055, .051, .057), (.94, .054, .050, .056),
        (1, .052, .048, .054), (.97, .050, .046, .052),
        (.79, .050, .046, .052), (.24, .054, .050, .056),
        (0, .057, .052, .059),
    )
    vertices = []
    for height, width, front_depth, rear_depth in outline:
        for index in range(count):
            t = index / (count - 1)
            end_rounding = max(0, 1 - min(t, 1-t) / .095)
            direction = 1 if t < .5 else -1
            angle = .29 + (tau - .63) * t + .11*direction*end_rounding**2*height**1.4
            frontal = cos(angle)
            base = 1.395 + .006 * (1 - frontal)
            rim = 1.429 + .012 * (1 - frontal) + .014 * sin(pi*t)**.62 - .0045*end_rounding**2
            depth = front_depth if frontal >= 0 else rear_depth
            vertices.append((width*sin(angle), .0115-depth*frontal, base+height*(rim-base)))
    faces = []
    for row in range(len(outline)):
        following = (row + 1) % len(outline)
        for j in range(count-1):
            a, b = row*count+j, following*count+j
            faces.append((a, a+1, b+1, b))
    faces.extend((tuple(i*count for i in reversed(range(len(outline)))),
                  tuple((i+1)*count-1 for i in range(len(outline)))))
    part = surface_piece(("qingxian", "Flight", "Collar"),
                         "qingxian_jacket_rolled_collar", vertices, faces, "Main")
    # The base remains seated in the jacket. The rim follows the same gradual
    # head rotation as the neck so the curved opening stays clear in flight.
    part.object["roster_weight"] = "neck"
    return part


def hair_lock(name, guide, scalp=None):
    """Sweep a tapered, flattened lock in the scalp's tangent plane."""
    center = Vector((0, .020, 1.614))
    route = list(curve_paths([row[:3] for row in guide], 4))
    profile = list(curve_paths([row[3:] for row in guide], 4))
    if scalp is not None:
        for i, point in enumerate(route):
            ray = (point-center).normalized()
            hit = scalp.point(center+.30*ray, -ray, -.0008)
            if hit is None:
                raise ValueError(f"Could not attach Qingxian's {name} to the crown")
            route[i] = hit
    sides = 10
    vertices = []
    for i, (point, (width, depth)) in enumerate(zip(route, profile)):
        tangent = (route[min(i+1, len(route)-1)]-route[max(0, i-1)]).normalized()
        across = tangent.cross(point-center).normalized()
        normal = across.cross(tangent)
        for j in range(sides):
            angle = tau*j/sides
            vertices.append(point + across*max(.0003, width)*cos(angle)
                            + normal*max(.0003, depth)*sin(angle))
    faces = [tuple(range(sides-1, -1, -1))]
    for i in range(len(route)-1):
        for j in range(sides):
            a, b = i*sides+j, i*sides+(j+1)%sides
            faces.append((a, b, b+sides, a+sides))
    faces.append(tuple(range(len(vertices)-sides, len(vertices))))
    return surface_piece(("qingxian", "Head", "Flight hairstyle"),
                         "qingxian_hair_" + name, vertices, faces, "Hair")


def groom(part):
    scalp = Surface((part,))
    hair = []
    for side, direction in (("L", 1), ("R", -1)):
        for i in range(3):
            spread = i*.012
            guide = [
                (direction*(.026+spread), -.047+i*.009, 1.666-i*.010, .002, .0011),
                (direction*(.023+spread), -.025+i*.004, 1.697-i*.009, .009, .0026),
                (direction*(.025+spread), .008, 1.709-i*.011, .011, .0030),
                (direction*(.026+spread), .041, 1.702-i*.011, .010, .0027),
                (direction*(.019+spread*.73), .072, 1.688-i*.009, .007, .0019),
                (.013+direction*(.006+spread*.4), .097, 1.675-i*.006, .001, .0007),
            ]
            hair.append(hair_lock(f"crown_sweep_{i}_{side}", guide, scalp))
    hair.extend((
        hair_lock("side_swept_fringe", [
            (.040, -.050, 1.682, .006, .0025), (.025, -.069, 1.684, .013, .0050),
            (.003, -.087, 1.665, .016, .0053), (-.025, -.087, 1.646, .013, .0048),
            (-.049, -.082, 1.635, .010, .0038), (-.066, -.064, 1.626, .006, .0030),
            (-.077, -.039, 1.625, .002, .0010),
        ]),
        hair_lock("fringe_upper_lock", [
            (.045, -.048, 1.682, .005, .0022), (.025, -.064, 1.693, .010, .0037),
            (.005, -.078, 1.680, .010, .0036), (-.018, -.087, 1.661, .009, .0031),
            (-.041, -.085, 1.648, .007, .0030), (-.063, -.074, 1.636, .006, .0028),
            (-.076, -.050, 1.631, .001, .0008),
        ]),
        hair_lock("fringe_lower_lock", [
            (.004, -.085, 1.658, .006, .0020), (-.021, -.088, 1.642, .009, .0033),
            (-.043, -.085, 1.629, .007, .0031), (-.060, -.073, 1.618, .004, .0025),
            (-.070, -.055, 1.619, .0007, .0006),
        ]),
    ))
    return hair


def compressor(parts):
    fairing = next(part for part in parts if part.name == "qingxian_pack_dorsal_fairing")
    center_z = fairing.center.z + .014
    rear = fairing.maximum.y
    segments = 44
    result = []
    for name, finish, profile in (
        ("shroud", "Hardware", ((.060,-.005),(.077,-.012),(.082,.003),(.076,.016),(.061,.019),(.056,.012))),
        ("stator", "Grip", ((.006,-.007),(.061,-.007),(.061,.007),(.050,.012),(.006,.012))),
        ("axle", "Hardware", ((.001,.007),(.024,.007),(.026,.016),(.020,.025),(.001,.026))),
    ):
        vertices = [(radius*cos(tau*j/segments), rear+depth, center_z+radius*sin(tau*j/segments))
                    for radius, depth in profile for j in range(segments)]
        faces = []
        for i in range(len(profile)):
            k = (i + 1) % len(profile)
            for j in range(segments):
                n = (j + 1) % segments
                faces.append((i*segments+j, k*segments+j, k*segments+n, i*segments+n))
        part = mesh_part(("qingxian", "Flight", "Pack"), f"qingxian_pack_compressor_{name}",
                         vertices, faces, finish)
        for face in part.object.data.polygons:
            face.use_smooth = True
        result.append(part)

    vertices, faces = [], []
    profile = ((.026, -.005), (.054, -.012), (.058, -.004), (.044, .008), (.028, .004))
    for j in range(15):
        angle = tau*j/15
        c, s = cos(angle), sin(angle)
        i = len(vertices)
        for depth in (.012, .019):
            vertices.extend((r*c - u*s, rear+depth-.11*u, center_z+r*s+u*c) for r,u in profile)
        faces.extend((tuple(range(i, i+5)), tuple(range(i+9, i+4, -1))))
        for k in range(5):
            n = (k + 1) % 5
            faces.append((i+k, i+n, i+n+5, i+k+5))
    result.append(mesh_part(("qingxian", "Flight", "Pack"), "qingxian_pack_compressor_vanes",
                            vertices, faces, "Hardware"))
    return result


def thigh_webbing(trousers, side, sign):
    mesh = trousers.object.data
    surface = BVHTree.FromPolygons([vertex.co for vertex in mesh.vertices],
                                  [polygon.vertices for polygon in mesh.polygons])
    vertices, faces = [], []
    for front, direction in ((True, 1), (False, -1)):
        for station in range(25):
            t = station / 24
            x = sign * (.026 + .109 * t)
            z = .773 + .069 * t if front else .820 + .022 * t
            for raised in (-.010, .010):
                start = Vector((x, -.22 * direction, z + raised))
                point, _, _, _ = surface.ray_cast(start, (0, direction, 0), .40)
                if point is None:
                    raise ValueError(f"Could not fit Qingxian's thigh webbing on {side}")
                point.y -= .0035 * direction
                vertices.append(point)
            if station:
                previous = len(vertices) - 4
                faces.append((previous, previous + 1, previous + 3, previous + 2))
    part = mesh_part(("qingxian", "Flight", "Harness"), f"qingxian_thigh_webbing_{side}",
                     vertices, faces, "Accent")
    part.object["roster_weight"] = "suit"
    return part


def prepare(parts):
    retained = []
    for part in parts:
        name = part.name
        if name.startswith(("qingxian_jacket_colour_block_", "qingxian_pack_radiator_slot_",
                            "qingxian_pack_dorsal_inlay", "qingxian_jacket_raised_collar",
                            "qingxian_jacket_collar_stitch_", "qingxian_hair_combed_fan_",
                            "qingxian_hair_off_centre_swept_fringe")):
            bpy.data.objects.remove(part.object, do_unlink=True)
            continue
        if any(token in name for token in ("jacket_banded_hem", "forearm_flight_sleeve",
                                           "forearm_knit_cuff", "boot_leather_upper", "ponytail_band")):
            part.object["roster_material"] = "Main"
        if any(token in name for token in ("boot_toe_insert", "arm_shoulder_insert", "forearm_colour_block")):
            part.object["roster_material"] = "Accent"
        if any(token in name for token in ("goggles_bezel", "shin_knee_wear", "jet_nacelle",
                                           "jet_exhaust", "jet_thermal_jacket")):
            part.object["roster_material"] = "Hardware"
        if name in ("qingxian_pack_dorsal_fairing", "qingxian_pack_compressor_shroud"):
            part.object["roster_material"] = "Hardware"
        if name.startswith("qingxian_hair_ponytail_lock_"):
            for vertex in part.object.data.vertices:
                point = vertex.co
                amount = max(0, min(1, (1.649 - point.z) / .24))
                point.x *= 1 + .22*amount
                point.y += .024*amount
                point.z -= .058*amount**1.4
            part.object.data.update()
        retained.append(part)
    parts[:] = retained
    parts.append(collar())
    parts.extend(groom(next(part for part in parts if part.name == "swept_crown")))
    parts.extend(compressor(parts))
    trousers = next(part for part in parts if part.name == "qingxian_fitted_flight_layer")
    parts.extend(thigh_webbing(trousers, side, sign) for side, sign in (("L", 1), ("R", -1)))


def finish(parts, points, palette):
    for part in parts:
        name = part.name
        if name == "qingxian_cropped_aviator_jacket":
            low, high = (value * .000936 for value in (1355, 1403))
            colour_panel(part.object, (((0,0,low),(0,0,1)), ((0,0,high),(0,0,1))),
                         lambda p: int(low < p.z < high), palette, ("Main", "Accent"))
        elif name.startswith("qingxian_upper_arm_flight_sleeve_"):
            sign = 1 if name.endswith("_l") else -1
            normal = (sign*.43, 0, .9)
            low, high = (value * .000936 for value in (1321, 1377))
            coordinate = lambda p: (p.x - sign*.19)*normal[0] + p.z*normal[2]
            colour_panel(part.object, (((sign*.19,0,low),normal), ((sign*.19,0,high),normal)),
                         lambda p: int(low*.9 < coordinate(p) < high*.9), palette, ("Main", "Accent"))
