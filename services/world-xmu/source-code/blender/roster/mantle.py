"""Fit the three roster signatures to the finished armor and tailoring."""

from math import cos, pi, radians, sin, tau

import bpy
from mathutils import Vector

from chenzhou_detail import cords, on_front, samples, surface
from geometry import mesh_part


FRONT = Vector((0, -1, 0))


def remove(parts, names):
    for part in tuple(parts):
        if part.name in names:
            parts.remove(part)
            bpy.data.objects.remove(part.object, do_unlink=True)


def support(parts, *prefixes):
    return surface([part for part in parts if part.name.startswith(prefixes)])


def front(tree, x, z, offset):
    point = on_front(tree, x, z, offset)
    if point is None:
        raise ValueError(f"Torso ornament leaves its backing at x={x:.4f}, z={z:.4f}")
    return Vector(point)


def mount(parts, section, name, vertices, faces, palette, material, weight, smooth=0):
    part = mesh_part(section, name, vertices, faces, material)
    for face in part.object.data.polygons[:smooth]:
        face.use_smooth = True
    part.object.data.materials.append(palette[material])
    part.object["roster_weight"] = weight
    parts.append(part)
    return part


def shell(parts, section, name, rows, palette, material, weight, thickness):
    """Close a fitted sheet while keeping the outside smooth and the rim crisp."""
    height, width = len(rows), len(rows[0])
    outer = [point for row in rows for point in row]
    area = len(outer)
    faces = [(i * width + j, i * width + j + 1, (i + 1) * width + j + 1, (i + 1) * width + j)
             for i in range(height - 1) for j in range(width - 1)]
    outside = len(faces)
    faces.extend(tuple(i + area for i in reversed(face)) for face in faces[:])
    rim = [*range(width), *range(2 * width - 1, area, width),
           *range(area - 2, area - width - 1, -1), *range(area - 2 * width, 0, -width)]
    faces.extend((a, b, b + area, a + area) for a, b in zip(rim, rim[1:] + rim[:1]))
    return mount(parts, section, name, outer + [point - FRONT * thickness for point in outer],
                 faces, palette, material, weight, outside)


def wire(parts, section, name, tree, routes, palette, material, weight, radius, offset):
    paths = [([front(tree, x, z, offset) for x, z in samples(route, 3)], radius) for route in routes]
    cords(parts, section, name, paths, material, 5)
    obj = parts[-1].object
    obj.data.materials.append(palette[material])
    obj["roster_weight"] = weight


def vane(vertices, faces, tree, stations, offset):
    """Loft a thin metal blade with a polished ridge and blunt buried roots."""
    start = len(vertices)
    for i, (x, z, width, ridge) in enumerate(stations):
        a, b = stations[max(0, i - 1)], stations[min(len(stations) - 1, i + 1)]
        side = Vector((a[1] - b[1], b[0] - a[0])).normalized()
        for lateral, relief in ((-1, 0), (0, ridge), (1, 0), (0, -.0022)):
            px, pz = x + side.x * width * lateral, z + side.y * width * lateral
            vertices.append(front(tree, px, pz, offset + relief))
        if i:
            base = start + (i - 1) * 4
            faces.extend((base + j, base + (j + 1) % 4, base + (j + 1) % 4 + 4, base + j + 4)
                         for j in range(4))
    end = len(vertices)
    faces.extend(((start + 3, start + 2, start + 1, start), tuple(range(end - 4, end))))


def egret_chest(parts, palette):
    section = ("linling", "Torso armor", "Egret breastplate")
    remove(parts, {"torso_egret_insignia", "torso_ceramic_corselet"})
    chest = support(parts, "torso_compression", "torso_chest_shell", "torso_clavicle")
    outline = ((-.121, 1.324, 1.344), (-.098, 1.318, 1.363), (-.063, 1.310, 1.388),
               (-.021, 1.301, 1.407), (.019, 1.291, 1.411), (.059, 1.304, 1.400),
               (.092, 1.316, 1.386), (.119, 1.333, 1.358))
    rows = []
    for x, low, high in samples(outline, 2):
        row = []
        for step in range(5):
            u = step / 4
            z = low + (high - low) * u
            # Span the twin chest shells with a continuous molded face over their seam.
            hits = (on_front(chest, x + dx, z + dz) for dx, dz in
                    ((0., 0.), (-.011, 0.), (.011, 0.), (0., -.007), (0., .007)))
            y = min(point[1] for point in hits if point is not None)
            row.append(Vector((x, y - .0055 - .0045 * sin(pi * u), z)))
        rows.append(row)
    bib = shell(parts, section, "Torso_Diagonal_Feather_Inset", rows, palette, "Underlayer", "torso", .013)
    crest = surface([bib])
    wire(parts, section, "Torso_Breastplate_Bevels", crest,
         [[(x, high - .0026) for x, low, high in outline],
          [(x, low + .0032) for x, low, high in outline[1:]]],
         palette, "Trim", "torso", .0022, .0010)

    vertices, faces = [], []
    # The bird climbs toward the wearer's left in the design board.
    for stations in (
        ((-.017, 1.322, .001, .0006), (.012, 1.337, .006, .0026),
         (.036, 1.349, .005, .0022), (.051, 1.362, .001, .0006)),
        ((.028, 1.346, .0018, .0007), (.038, 1.366, .0046, .0025),
         (.053, 1.372, .004, .0022), (.067, 1.372, .0006, .0002)),
        ((.038, 1.331, .0008, .0005), (.023, 1.342, .007, .0031),
         (.002, 1.358, .007, .0035), (-.025, 1.381, .001, .0005)),
    ):
        vane(vertices, faces, crest, stations, .0026)
    for i in range(6):
        x, z = .028 - .0063 * i, 1.340 + .0048 * i
        vane(vertices, faces, crest,
             ((x, z, .002, .001), (x - .022, z + .006 + .002 * i, .0036, .0024),
              (x - .047 - .001 * i, z + .002 + .0046 * i, .00065, .00035)), .0034)
    for i in range(4):
        x, z = .022 + .0075 * i, 1.335 + .0042 * i
        vane(vertices, faces, crest,
             ((x, z, .0014, .001), (x + .013, z + .005, .0028, .0016),
              (x + .027, z + .015 + .0021 * i, .0007, .0004)), .0042)
    emblem = mount(parts, section, "Torso_Silver_Egret_Insignia", vertices, faces,
                   palette, "Hardware", "torso")
    emblem.object.data.materials.append(palette["Gem"])
    for face in emblem.object.data.polygons:
        if face.normal.y < -.55:
            face.material_index = 1

    core = support(parts, "torso_compression", "torso_abdominal_plate", "torso_chest_shell")
    keel = ((1.313, .039, -.007), (1.287, .040, .002), (1.250, .034, .002),
            (1.215, .040, -.014), (1.192, .041, -.009))
    rows = [[front(chest, u * width, z + point * (1 - abs(u)), .005 + .006 * (1 - u * u))
             for u in (-1., -.5, 0., .5, 1.)] for z, width, point in keel]
    shell(parts, section, "Torso_Ceramic_Sternum_Keel", rows, palette, "Hardware", "torso", .008)
    outline = ((1.232, .061, -.031), (1.216, .072, -.028), (1.186, .076, -.011),
               (1.158, .066, -.001), (1.126, .062, .002), (1.091, .062, .003),
               (1.060, .070, .001), (1.037, .086, -.008), (1.017, .073, -.013))
    rows = []
    for z, width, point in outline:
        row = []
        for i in range(7):
            u = (i - 3) / 3
            row.append(front(core, width * u, z + point * (1 - abs(u)), .005 + .009 * (1 - u * u)))
        rows.append(row)
    belly = shell(parts, section, "Torso_Fitted_Ceramic_Corselet", rows, palette, "Main", "torso", .010)
    plate = surface([belly])
    wire(parts, section, "Torso_Corselet_Articulation", plate,
         [[(-.053, z + .020), (-.033, z + .009), (0, z), (.033, z + .009), (.053, z + .020)]
          for z in (1.168, 1.132, 1.097, 1.062)], palette, "Hardware", "torso", .0016, .0016)
    wire(parts, section, "Torso_Corselet_Coolant_Rails", plate,
         [[(sign * x, z) for x, z in ((.048, 1.202), (.054, 1.187), (.049, 1.157),
                                     (.040, 1.123), (.042, 1.100))] for sign in (-1, 1)],
         palette, "Power", "torso", .0015, .0017)


def silver_pin(parts, palette):
    section = ("chenzhou", "Clothes", "Silver feather and tailoring")
    remove(parts, {"chenzhou_silver_feather_pin", "chenzhou_silver_feather_rachis"})
    coat = support(parts, "night_chest_coat", "night_chest_overlap")
    vertices, faces = [], []

    def spine(t):
        return -.057 - .091 * t + .013 * sin(pi * t), 1.305 + .164 * t

    rachis = [(*spine(i / 8), .00125 + .00095 * sin(pi * i / 8), .0016) for i in range(9)]
    vane(vertices, faces, coat, rachis, .007)
    for i in range(10):
        t = .14 + .071 * i
        dx, dz = spine(t)
        for sign in (-1, 1):
            length = (.023 + .010 * sin(pi * t)) * (1 - .43 * t)
            tip_x, tip_z = spine(t + .13)
            tip_z += sign * length * .47
            tip_x += sign * length * .88
            mid_x = .45 * dx + .55 * tip_x + sign * .0033
            mid_z = .41 * dz + .59 * tip_z - .005
            vane(vertices, faces, coat,
                 ((dx, dz, .0018, .0006), (mid_x, mid_z, .0046 - .0009 * t, .0026),
                  (tip_x, tip_z, .00055, .00025)), .0063 - .0012 * t)
    mount(parts, section, "Chenzhou_Ridged_Silver_Feather_Pin", vertices, faces, palette, "Hardware", "torso")

    shoulder = [(-.101, 1.452), (-.055, 1.470), (-.012, 1.482), (.043, 1.482), (.095, 1.463)]
    fold = [(.095, 1.463), (.079, 1.414), (.073, 1.360), (.064, 1.294), (.057, 1.221), (.055, 1.143)]
    hem = [(-.125, 1.128), (-.065, 1.120), (.003, 1.116), (.066, 1.120), (.128, 1.131)]
    wire(parts, section, "Chenzhou_Smoke_Blue_Edge_Tape", coat, [shoulder, fold, hem],
         palette, "Accent", "torso", .0031, .0012)
    wire(parts, section, "Chenzhou_Tape_Piping", coat, [shoulder[:], fold, hem],
         palette, "Trim", "torso", .00105, .0035)
    belt = support(parts, "chenzhou_pelvis_belt", "night_chest_coat")
    keepers = [[(x, 1.074), (x + sign * .006, 1.077), (x + sign * .006, 1.100), (x, 1.103)]
               for x, sign in ((-.041, -1), (.041, 1))]
    wire(parts, section, "Chenzhou_Silver_Belt_Keepers", belt, keepers,
         palette, "Hardware", "pelvis", .00165, .0055)


def link(vertices, faces, center, tangent, length, width, radius, twist):
    """A closed oval with alternating link planes and a triangular wire section."""
    tangent = tangent.normalized()
    flat = tangent.cross(FRONT).normalized()
    raised = flat.cross(tangent)
    cross = cos(twist) * flat + sin(twist) * raised
    normal = tangent.cross(cross)
    start = len(vertices)
    for i in range(6):
        angle = tau * i / 6
        radial = tangent * cos(angle) + cross * sin(angle)
        position = center + tangent * (length * cos(angle)) + cross * (width * sin(angle))
        for j in range(3):
            corner = tau * j / 3
            vertices.append(position + radius * (cos(corner) * radial + sin(corner) * normal))
    for i in range(6):
        a = start + i * 3
        b = start + ((i + 1) % 6) * 3
        faces.extend((a + j, b + j, b + (j + 1) % 3, a + (j + 1) % 3) for j in range(3))


def strand(vertices, faces, tree, controls, count):
    points = list(samples(controls, 6))
    lengths = [0.]
    for p, q in zip(points, points[1:]):
        lengths.append(lengths[-1] + (q - p).length)
    pitch = lengths[-1] / (count - 1)
    segment = 0
    for i in range(count):
        distance = i * pitch
        while segment < len(points) - 2 and distance > lengths[segment + 1]:
            segment += 1
        a, b = points[segment:segment + 2]
        point = a.lerp(b, (distance - lengths[segment]) / (lengths[segment + 1] - lengths[segment]))
        before = front(tree, *a, .0060)
        after = front(tree, *b, .0060)
        link(vertices, faces, front(tree, *point, .0060), after - before,
             pitch * .60, .0034, .00112, 1.19 if i % 2 else -.19)


def silver_moon(parts, inputs, palette):
    section = ("yelan", "Clothes", "Crescent and silver chains")
    remove(parts, {"yelan_pelvis_belt_buckle", "yelan_pelvis_silver_waist_chains"})
    belt = support(parts, "yelan_pelvis_belt", "night_chest_coat", "night_pelvis_fronthem")
    center = (0., inputs["Pelvis"].z + .049)
    rows = []
    for i in range(16):
        t = i / 15
        a = radians(50 + 260 * t)
        body = max(.045, sin(pi * t)) ** .76
        x, z = center[0] + .0335 * cos(a), center[1] + .0320 * sin(a)
        rows.append([front(belt, x + u * .018 * body, z - u * .0062 * sin(a) * body,
                           .0054 + .0038 * sin(pi * u) * body)
                     for u in (0., .19, .56, .83, 1.)])
    shell(parts, section, "Yelan_Beveled_Silver_Crescent", rows, palette, "Hardware", "pelvis", .0042)
    retainers = [[(sign * x, center[1] + z) for x, z in ((.031, -.004), (.044, .001), (.061, 0.))]
                 for sign in (-1, 1)]
    wire(parts, section, "Yelan_Silver_Belt_Retainers", belt, retainers,
         palette, "Hardware", "pelvis", .0024, .0052)

    garment = support(parts, "night_pelvis_fronthem", "night_chest_coat")
    vertices, faces = [], []
    for controls, count in (
        (((-.130, .973), (-.105, .951), (-.074, .947), (-.038, .959), (-.012, .981)), 12),
        (((.008, .981), (.039, .961), (.073, .944), (.102, .941), (.127, .955)), 12),
        (((-.105, .955), (-.102, .932), (-.098, .916)), 4),
        (((.073, .948), (.067, .927), (.063, .908)), 4),
    ):
        strand(vertices, faces, garment, controls, count)
    for x, z in ((-.130, .973), (.127, .955), (-.105, .955), (.073, .948)):
        link(vertices, faces, front(garment, x, z, .007), Vector((0, 0, 1)), .0064, .0046, .00135, 0.)
    mount(parts, section, "Yelan_Interleaved_Waist_Chains", vertices, faces, palette, "Hardware", "pelvis")

    vertices, faces = [], []
    for x, z in ((-.098, .916), (.063, .908)):
        vane(vertices, faces, garment,
             ((x, z, .0015, .001), (x, z - .008, .0034, .003), (x, z - .017, .0005, .0003)), .006)
    mount(parts, section, "Yelan_Waist_Charm_Drops", vertices, faces, palette, "Gem", "pelvis")

    collar = support(parts, "night_neck_mandarincollar")
    for sign, suffix in ((-1, "R"), (1, "L")):
        route = [[(sign * x, z) for x, z in ((.046, 1.435), (.037, 1.439), (.021, 1.434),
                                             (.013, 1.418), (.015, 1.409))]]
        wire(parts, section, f"Yelan_Silver_Stand_Collar_{suffix}", collar, route,
             palette, "Hardware", "neck", .00195, .0025)



def embellish(character, parts, inputs, palette):
    """Run after the character's finish and before the normal binding pass."""
    if character == "linling":
        egret_chest(parts, palette)
    elif character == "chenzhou":
        silver_pin(parts, palette)
    elif character == "yelan":
        silver_moon(parts, inputs, palette)
