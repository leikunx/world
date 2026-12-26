"""Tailor the approved five-view Lanyu pilot design over the Sculta silhouette."""

from math import cos, exp, sin, tau

import bpy
from mathutils import Vector

from geometry import mesh_part
from refinement import colour_panel


OBSOLETE = (
    "pilot_stand_collar", "pilot_rolled_collar_edge", "pilot_collar_facing_",
    "pilot_main_zip_", "pilot_zip_tooth_", "pilot_zipper_pull", "pilot_chest_vent_",
    "pilot_tailored_chest_", "pilot_side_gusset_", "pilot_shoulder_shell_",
    "pilot_shoulder_feather_", "pilot_braced_forearm", "pilot_forearm_indicator",
    "pilot_sleeve_welt_", "pilot_pack_rear_vent_recess", "pilot_pack_heat_exchange_fin_",
)


def model(section, name, vertices, faces, finish):
    return mesh_part(("lanyu", "Pilot", section), name, vertices, faces, finish)


def collar():
    """A rolled, open leather collar. The front ends round into the jacket."""
    sections = (
        (.000, .061, .055), (.075, .063, .058), (.24, .065, .060),
        (.75, .064, .060), (.92, .063, .060), (1.000, .061, .058),
    )
    count = 55
    vertices = []
    for inset in (0, .006):
        for height, radius_x, radius_y in sections:
            for index in range(count):
                angle = .41 + (tau - .82) * index / (count - 1)
                front = cos(angle)
                top = 1.549 + .018 * (1 - front)
                bottom = 1.485 + .013 * (1 - front)
                z = bottom + height * (top - bottom)
                y = .013 - (radius_y + .006 * max(0, -front) - inset) * front
                vertices.append(((radius_x - inset) * sin(angle), y, z))
    faces = []
    side = len(sections) * count
    for offset in (0, side):
        for row in range(len(sections) - 1):
            for j in range(count - 1):
                index = offset + row * count + j
                face = (index, index + count, index + count + 1, index + 1)
                faces.append(face if offset == 0 else face[::-1])
    for row in range(len(sections) - 1):
        start = row * count
        end = start + count - 1
        faces.append((start, start + side, start + side + count, start + count))
        faces.append((end, end + count, end + count + side, end + side))
    for j in range(count - 1):
        top = (len(sections) - 1) * count + j
        faces.append((j, j + 1, j + 1 + side, j + side))
        faces.append((top, top + side, top + 1 + side, top + 1))
    part = model("Collar", "pilot_rolled_leather_collar", vertices, faces, "Main")
    for face in part.object.data.polygons:
        face.use_smooth = True
    return part


def clasp(name, x, y, z, width, height, depth, finish):
    """Chamfer a stitched strap or a metal catch around its broad face."""
    radius = min(width, height) * .21
    w, h = width / 2, height / 2
    outline = ((w - radius, -h), (w, -h + radius), (w, h - radius),
               (w - radius, h), (-w + radius, h), (-w, h - radius),
               (-w, -h + radius), (-w + radius, -h))
    vertices = [
        (x + px * scale, y + offset, z + pz * scale)
        for offset, scale in ((-depth / 2, .92), (-depth / 4, 1), (depth / 2, 1))
        for px, pz in outline
    ]
    faces = [tuple(range(8)), tuple(range(23, 15, -1))]
    for row in range(2):
        for j in range(8):
            a, b = row * 8 + j, row * 8 + (j + 1) % 8
            faces.append((a, a + 8, b + 8, b))
    return model("Harness", name, vertices, faces, finish)


def turbine_ring(name, profile, finish):
    segments = 44
    vertices = [
        (radius * cos(tau * j / segments), depth, 1.286 + radius * sin(tau * j / segments))
        for radius, depth in profile
        for j in range(segments)
    ]
    faces = []
    for row in range(len(profile)):
        following = (row + 1) % len(profile)
        for index in range(segments):
            adjacent = (index + 1) % segments
            faces.append((row * segments + index, following * segments + index,
                          following * segments + adjacent, row * segments + adjacent))
    part = model("Jet pack", name, vertices, faces, finish)
    for face in part.object.data.polygons:
        face.use_smooth = True
    return part


def turbine_vanes():
    vertices, faces = [], []
    blade = ((.027, -.008), (.039, -.007), (.062, .008), (.059, .018), (.036, .008))
    for index in range(13):
        angle = tau * index / 13
        c, s = cos(angle), sin(angle)
        start = len(vertices)
        for height in (.289, .297):
            vertices.extend((r * c - tangent * s, height + .1 * tangent,
                             1.286 + r * s + tangent * c) for r, tangent in blade)
        faces.extend((tuple(range(start, start + 5)), tuple(range(start + 9, start + 4, -1))))
        for j in range(5):
            k = (j + 1) % 5
            faces.append((start + j, start + j + 5, start + k + 5, start + k))
    return model("Jet pack", "pilot_turbine_vanes", vertices, faces, "Hardware")


def knee_bands(side, sign, center_y):
    """Load-bearing straps connect the orange pad to the tapered trouser."""
    segments = 38
    bands = []
    for index, height in enumerate((.573, .638)):
        vertices = []
        for dz, inset in ((-.009, 0), (.009, 0), (.009, .019), (-.009, .019)):
            for j in range(segments):
                angle = tau * j / segments
                front = cos(angle)
                depth = .073 if front > 0 else .066
                vertices.append((sign * .105 + (.062 - inset) * sin(angle),
                                 center_y - (depth - inset) * front, height + dz))
        faces = []
        for row in range(4):
            following = (row + 1) % 4
            for j in range(segments):
                k = (j + 1) % segments
                faces.append((row * segments + j, following * segments + j,
                              following * segments + k, row * segments + k))
        band = model("Trousers", f"pilot_trouser_knee_belt_{index}_{side}", vertices, faces, "Underlayer")
        for face in band.object.data.polygons:
            face.use_smooth = True
        bands.append(band)
    return bands


def base_layer():
    """Knitted undersuit at the throat, recessed a few mm behind the jacket."""
    rows = ((1.470, .079, .068), (1.490, .064, .064), (1.515, .055, .053),
            (1.543, .051, .049), (1.546, .050, .048), (1.542, .041, .039),
            (1.526, .038, .035))
    count = 40
    vertices, faces = [], []
    for r, (height, w, d) in enumerate(rows):
        for j in range(count):
            a = j*tau/count
            vertices.append((w*sin(a), .010-d*cos(a),height-.012*max(0,cos(a))**3))
            n = (r + 1) % len(rows)
            k = (j + 1) % count
            faces.append((r*count+j, r*count+k, n*count+k, n*count+j))
    part = model("Collar", "pilot_neck_lining", vertices, faces, "Underlayer")
    for face in part.object.data.polygons:
        face.use_smooth = True
    return part


def prepare(parts):
    kept = []
    for part in parts:
        if part.name.startswith(OBSOLETE):
            bpy.data.objects.remove(part.object, do_unlink=True)
        else:
            kept.append(part)
    parts[:] = kept

    # The visible parts retain the same palette roles used by the wardrobe.
    finishes = (
        (("pilot_jacket_waistband", "pilot_waistband_welt", "pilot_engine_equator",
          "pilot_articulated_knee", "pilot_pack_mount"), "Main"),
        (("pilot_flight_boot", "pilot_toe_bumper", "pilot_pack_ridge_fairing",
          "pilot_engine_nacelle", "pilot_pack_outer_case"), "Accent"),
        (("pilot_engine_exhaust", "pilot_boot_tongue", "pilot_boot_collar"), "Trim"),
        (("pilot_midsole", "pilot_contoured_tread"), "Grip"),
        (("pilot_engine_exhaust_rim", "pilot_engine_index", "pilot_boot_fastener",
          "pilot_forearm_welt"), "Hardware"),
    )
    for part in parts:
        for prefixes, finish in finishes:
            if part.name.startswith(prefixes):
                part.object["roster_material"] = finish

    parts.append(collar())
    parts.append(base_layer())
    parts.append(clasp("pilot_fastening_neck", 0, -.048, 1.507, .009, .020, .005, "Hardware"))
    parts.extend(knee_bands("L", 1, -.070))
    parts.extend(knee_bands("R", -1, .022))
    for index, (y, z) in enumerate(((-.101, 1.29), (-.106, 1.335), (-.109, 1.38)), 1):
        parts.extend((
            clasp(f"pilot_fastening_web_{index}", 0, y - .009, z, .090, .018, .010, "Underlayer"),
            clasp(f"pilot_fastening_bridge_{index}", .006, y - .015, z, .052, .017, .008, "Hardware"),
            clasp(f"pilot_fastening_catch_{index}", -.021, y - .017, z, .015, .023, .008, "Hardware"),
        ))
    parts.extend((
        turbine_ring("pilot_turbine_rolled_guard",
                     ((.071, .269), (.087, .267), (.088, .288), (.081, .306), (.069, .310), (.065, .303)),
                     "Accent"),
        turbine_ring("pilot_turbine_motor_shadow",
                     ((.010, .278), (.068, .278), (.068, .298), (.063, .300), (.063, .286), (.010, .286)),
                     "Grip"),
        turbine_ring("pilot_turbine_spun_boss",
                     ((.0005, .284), (.027, .284), (.030, .293), (.023, .307), (.008, .312), (.0005, .312)),
                     "Hardware"),
        turbine_vanes(),
    ))

    for part in parts:
        if len(part.section) < 2 or part.section[1] != "Head":
            continue
        for vertex in part.object.data.vertices:
            p = vertex.co
            # A firmer jaw and lifted lip corners on the approved cheek line.
            jaw = exp(-((p.z - 1.608) / .031) ** 2)
            front = min(1., max(0., -p.y / .082))
            p.x *= 1 + .035 * jaw * front
            mouth = exp(-((p.z - 1.624) / .012) ** 2 - ((abs(p.x) - .021) / .009) ** 2)
            p.z += .00155 * mouth * front
            if "Parting" in part.section or "Hair" in part.section:
                p.z -= max(0., p.z - 1.755) * .075
        part.object.data.update()


def finish_tailoring(parts, palette):
    for part in parts:
        if part.name == "pilot_cropped_flight_jacket":
            x_left, x_right, y_front, upper = -.041, .043, -.043, 1.398
            colour_panel(part.object, (
                ((x_left, 0, 0), (1, 0, 0)), ((x_right, 0, 0), (1, 0, 0)),
                ((0, y_front, 0), (0, 1, 0)), ((0, 0, upper), (0, 0, 1)),
            ), lambda p: 2 if x_left < p.x < x_right and p.y < y_front else int(p.z > upper), palette,
                ("Accent", "Main", "Underlayer"))
        elif part.name in ("pilot_sleeve_l", "pilot_sleeve_r"):
            sign = 1 if part.name.endswith("_l") else -1
            shoulder = 1.354
            cuff = 1.096 if sign > 0 else 1.069
            angle = Vector((.25 * sign, 0, .968))
            origin = Vector((.244 * sign, 0, shoulder))
            colour_panel(part.object,
                         ((origin, angle), ((0, 0, cuff), (0, 0, 1))),
                         lambda p: int((p - origin).dot(angle) > 0 or p.z < cuff), palette,
                         ("Accent", "Main"))
