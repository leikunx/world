"""Comb existing hair tint along the locks and add sparse, rooted flyaways."""

from math import cos, exp, pi, sin

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from linyu_detail import curve_paths
from palette import TINT, _linear
from palette_colors import FACES


# Each guide gives a radius in metres and rest-pose stations in Blender XYZ.
# Root stations are fitted to the current hair surface. The other stations
# retain the authored movement of that lock.
FLYAWAYS = {
    "lanyu": (
        (.00093, ((.023, -.069, 1.802), (.002, -.102, 1.795), (-.039, -.113, 1.770),
                  (-.077, -.097, 1.758), (-.104, -.092, 1.767))),
        (.00068, ((-.060, -.064, 1.744), (-.078, -.066, 1.726), (-.091, -.057, 1.711),
                  (-.094, -.047, 1.708))),
        (.00065, ((.055, -.078, 1.762), (.066, -.083, 1.739), (.080, -.069, 1.719),
                  (.087, -.052, 1.714))),
    ),
    "lingchuan": (
        (.00071, ((-.028, -.092, 1.761), (-.052, -.100, 1.744), (-.064, -.087, 1.717),
                  (-.065, -.077, 1.685), (-.061, -.070, 1.648))),
        (.00072, ((.055, -.083, 1.764), (.075, -.075, 1.739), (.083, -.059, 1.706),
                  (.079, -.053, 1.675), (.072, -.057, 1.647))),
        (.00100, ((-.073, -.069, 1.715), (-.081, -.057, 1.675), (-.081, -.055, 1.625),
                  (-.086, -.067, 1.579), (-.075, -.077, 1.532))),
        (.00087, ((.071, -.063, 1.714), (.087, -.052, 1.676), (.089, -.051, 1.628),
                  (.095, -.063, 1.569), (.087, -.081, 1.514))),
    ),
    "tingxue": (
        (.00070, ((.020, -.088, 1.662), (.047, -.089, 1.650), (.064, -.081, 1.625),
                  (.071, -.069, 1.596), (.068, -.067, 1.572))),
        (.00068, ((-.031, -.089, 1.666), (-.056, -.088, 1.649), (-.072, -.076, 1.622),
                  (-.073, -.067, 1.588), (-.068, -.068, 1.558))),
        (.00089, ((.073, -.059, 1.617), (.082, -.051, 1.573), (.081, -.053, 1.525),
                  (.078, -.066, 1.484), (.080, -.080, 1.442))),
        (.00072, ((-.074, -.062, 1.624), (-.081, -.054, 1.578), (-.078, -.060, 1.535),
                  (-.075, -.071, 1.496), (-.080, -.074, 1.464))),
    ),
    "qingxian": (
        (.00063, ((-.032, -.071, 1.660), (-.052, -.070, 1.639), (-.068, -.055, 1.623),
                  (-.075, -.042, 1.604))),
        (.00055, ((.064, -.036, 1.638), (.077, -.037, 1.611), (.078, -.026, 1.583),
                  (.075, -.021, 1.561))),
        (.00075, ((.109, .165, 1.566), (.129, .160, 1.535), (.144, .148, 1.507),
                  (.162, .142, 1.489))),
    ),
    "linling": (
        (.00063, ((-.025, -.098, 1.648), (-.045, -.086, 1.632), (-.065, -.064, 1.609),
                  (-.080, -.043, 1.585))),
        (.00062, ((-.073, -.039, 1.603), (-.082, -.033, 1.582), (-.091, -.021, 1.559),
                  (-.095, -.010, 1.543))),
        (.00049, ((.070, -.030, 1.621), (.079, -.034, 1.603), (.080, -.025, 1.583),
                  (.078, -.016, 1.566))),
    ),
    "yanfei": (
        (.00069, ((-.023, -.106, 1.782), (-.046, -.106, 1.772), (-.067, -.090, 1.755),
                  (-.084, -.068, 1.732), (-.090, -.050, 1.720))),
        (.00056, ((.066, -.063, 1.756), (.080, -.057, 1.735), (.087, -.046, 1.715),
                  (.086, -.035, 1.702))),
    ),
    "qitang": (
        (.00070, ((-.021, -.094, 1.659), (-.044, -.098, 1.643), (-.063, -.084, 1.616),
                  (-.077, -.061, 1.593))),
        (.00060, ((.047, -.081, 1.638), (.066, -.071, 1.617), (.078, -.056, 1.594),
                  (.082, -.040, 1.568))),
    ),
    "chenzhou": (
        (.00062, ((-.046, -.075, 1.769), (-.055, -.078, 1.751), (-.058, -.071, 1.734),
                  (-.064, -.065, 1.723))),
        (.00057, ((.049, -.075, 1.762), (.060, -.068, 1.750), (.066, -.060, 1.735),
                  (.068, -.049, 1.726))),
    ),
    "yelan": (
        (.00064, ((.013, -.099, 1.640), (-.024, -.106, 1.627), (-.052, -.093, 1.608),
                  (-.073, -.066, 1.585), (-.083, -.047, 1.561))),
        (.00056, ((-.077, -.045, 1.597), (-.087, -.039, 1.566), (-.095, -.031, 1.529),
                  (-.099, -.021, 1.504))),
        (.00047, ((.070, -.033, 1.619), (.080, -.040, 1.600), (.080, -.033, 1.580),
                  (.078, -.023, 1.559))),
    ),
    "linyu": (
        (.00076, ((.012, -.109, 1.793), (-.016, -.123, 1.776), (-.044, -.116, 1.751),
                  (-.061, -.094, 1.740), (-.070, -.079, 1.746))),
        (.00059, ((.054, -.076, 1.774), (.073, -.076, 1.757), (.084, -.065, 1.747),
                  (.088, -.051, 1.750))),
    ),
    "zhiqing": (
        (.00061, ((-.022, -.096, 1.646), (-.044, -.091, 1.623), (-.061, -.076, 1.597),
                  (-.068, -.055, 1.571))),
        (.00057, ((.053, -.070, 1.616), (.067, -.067, 1.587), (.076, -.054, 1.555),
                  (.076, -.042, 1.535))),
    ),
}


# Project these quieter combed strands to a particular lock. Use short
# curved spans where the direction is visible, following that lock's arc.
SURFACE_SWEEPS = {
    "lingchuan": (
        ("forelock_r", .00112, ((-.011, 1.793), (-.029, 1.776), (-.056, 1.765), (-.075, 1.766))),
    ),
    "tingxue": (
        ("forelock_l", .00102, ((.006, 1.680), (.025, 1.665), (.050, 1.652), (.072, 1.652))),
    ),
    "qingxian": (
        ("qingxian_hair_fringe_upper_lock", .00089,
         ((.021, 1.682), (-.002, 1.664), (-.034, 1.651), (-.053, 1.645))),
    ),

}


def smoothstep(value):
    t = min(1., max(0., value))
    return t * t * (3 - 2 * t)


def slice_center(points, heights, axis, position):
    weights = [max(0, 1 - abs(position - at) / .24) for at in heights]
    total = sum(weights)
    if total == 0:
        nearest = min(range(len(points)), key=lambda i: abs(position - heights[i]))
        return points[nearest][axis]
    return sum(point[axis] * weight for point, weight in zip(points, weights)) / total


def comb(part, character, head):
    """Tame broad highlights and lay a quiet sheen along each lock's flow."""
    mesh = part.object.data
    tint = mesh.color_attributes.get(TINT)
    if tint is None:
        return
    coords = [vert.co.copy() for vert in mesh.vertices]
    if not coords:
        return
    lo = [min(point[i] for point in coords) for i in range(3)]
    hi = [max(point[i] for point in coords) for i in range(3)]
    span = [hi[i] - lo[i] for i in range(3)]
    along, transverse, _ = sorted(range(3), key=span.__getitem__, reverse=True)
    if span[transverse] < .003:
        return
    raw = [sample.color[:] for sample in tint.data]
    base = _linear(FACES[character].hair)
    phase = sum(ord(letter) for letter in part.name) * .21
    dense_cap = part.name in {"swept_crown", "qitang_hair_unbroken_crown", "chenzhou_head_silver_comb"}
    # Track the bend of an individual lock with local slice centres. Adjacent
    # locks then catch light in their own direction, even as they turn.
    widths = max(.004, span[transverse])
    heights = [(point[along] - lo[along]) / span[along] for point in coords]
    if dense_cap:
        centres = ()
    else:
        centres = [slice_center(coords, heights, transverse, i / 7) for i in range(8)]
    for sample, previous, point, u in zip(tint.data, raw, coords, heights):
        if dense_cap:
            cross = point.x / max(.010, span[0])
            cross += (.10 * u * sin(7 * cross + phase))
        else:
            at = min(6, int(7 * u))
            fraction = 7 * u - at
            centre = centres[at] * (1 - fraction) + centres[at + 1] * fraction
            cross = (point[transverse] - centre) / widths
        drift = .10 * sin(pi * u + phase)
        band = exp(-((u - .57) / .29) ** 2)
        sheen = .090 * sin(13 * (cross + drift)) + .032 * sin(21 * cross - phase)
        lowlights = .055 * sin(16 * cross + phase) * (1 - band)
        # Temple and nape shadows carry the dark root, then soften rapidly.
        scalp_dark = .095 * (1 - smoothstep((point.z - head.z - .077) / .10))
        amount = (.85 if dense_cap else 1.) * (band * sheen + lowlights) - scalp_dark
        preserve = .84 if character == "lanyu" else .92
        if character == "chenzhou":
            preserve = 1.
        sample.color = (
            *(min(1., (a * preserve + b * (1 - preserve)) * (1 + amount))
              for a, b in zip(previous, base)),
            1.,
        )


def hair_surface(parts):
    points, triangles = [], []
    for part in parts:
        mesh = part.object.data
        mesh.calc_loop_triangles()
        offset = len(points)
        points.extend(vertex.co.copy() for vertex in mesh.vertices)
        triangles.extend(tuple(index + offset for index in face.vertices)
                         for face in mesh.loop_triangles)
    return BVHTree.FromPolygons(points, triangles, all_triangles=True)


def rooted_path(surface, stations):
    points = [Vector(point) for point in stations]
    hit, normal, _, _ = surface.find_nearest(points[0], .022)
    if hit is None:
        raise ValueError(f"Hair guide misses its root at {stations[0]}")
    # Bury the origin and let the strand depart tangentially. Most of the
    # offset follows into the next knot so a contour correction keeps its arc.
    offset = hit - points[0]
    points[0] = hit - normal * .0016
    points[1] += offset * .23
    return list(curve_paths(points, steps=2))


def combed_path(part, stations, width):
    tree = hair_surface([part])
    path = []
    forward = Vector((0, 1, 0))
    for x, z in curve_paths(stations, steps=2):
        hit, normal, _, _ = tree.ray_cast(Vector((x, -.25, z)), forward, .32)
        if hit is None or normal.y > -.08:
            if path:
                break
            continue
        if path and abs(hit.y - path[-1].y) > .009:
            break
        path.append(hit + normal * (.24 * width))
    return path if len(path) >= 4 else []


def tapered_strands(character, guides, palette):
    vertices, faces, values = [], [], []
    origin = _linear(FACES[character].hair)
    sheen = _linear(FACES[character].sheen)
    sides = 5
    for route, width, combed in guides:
        offset = len(vertices)
        across = Vector((0, 1, 0))
        for j, point in enumerate(route):
            tangent = (route[min(j + 1, len(route) - 1)] - route[max(j - 1, 0)]).normalized()
            across -= tangent * tangent.dot(across)
            if across.length < .01:
                across = tangent.cross(Vector((1, 0, 0)))
            across.normalize()
            normal = tangent.cross(across)
            u = j / (len(route) - 1)
            taper = .11 + .89 * sin(pi * u) ** .70 if combed else .075 + (1 - u) ** .80
            radius = width * taper
            for k in range(sides):
                angle = 2 * pi * k / sides
                vertices.append(point + radius * (.78 * cos(angle) * across + sin(angle) * normal))
                band = sin(pi * u) ** 2
                highlight = .030 + (.048 + .014 * cos(angle)) * band
                if combed:
                    highlight += .11 * band
                values.append((*(a * (1-highlight) + b * highlight for a, b in zip(origin, sheen)), 1.))
        for j in range(len(route) - 1):
            ring = offset + j*sides
            for k in range(sides):
                a, b = ring+k, ring + (k+1) % sides
                faces.append((a, b, b+sides, a+sides))
        faces.append(tuple(offset + j for j in reversed(range(sides))))
        last = offset + (len(route) - 1) * sides
        faces.append(tuple(last + j for j in range(sides)))
    part = mesh_part((character, "Head", "Loose strands"), f"{character}_fine_flyaways",
                     vertices, faces, "Hair")
    mesh = part.object.data
    mesh.materials.append(palette["Hair"])
    tint = mesh.color_attributes.new(name=TINT, type="BYTE_COLOR", domain="POINT")
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices) == 4
    for sample, rgba in zip(tint.data, values):
        sample.color = rgba
    if part.triangles >= 500:
        raise ValueError(f"{character} hair adds {part.triangles} triangles")
    return part


def embellish(character, parts, inputs, palette):
    """Finish tint and geometry before the existing armature and contact bake."""
    material = palette["Hair"]
    hair = [part for part in parts if material in tuple(part.object.data.materials)]
    shader = material.node_tree.nodes.get("Principled BSDF")
    # Keep the existing silver comb finish, and spread the strongest glints on
    # the darker locks so the reflected light reads as bundles of fine fibres.
    if character != "chenzhou":
        shader.inputs["Roughness"].default_value = .58
        shader.inputs["Coat Weight"].default_value = .014
        shader.inputs["Specular IOR Level"].default_value = .195
    for part in hair:
        comb(part, character, inputs["Head"])
    if character in FLYAWAYS:
        surface = hair_surface(hair)
        guides = [(rooted_path(surface, points), width, False) for width, points in FLYAWAYS[character]]
        by_name = {part.name: part for part in hair}
        for name, width, points in SURFACE_SWEEPS.get(character, ()):
            path = combed_path(by_name[name], points, width) if name in by_name else []
            if path:
                guides.append((path, width, True))
        print(f"{character} hair: {len(guides)} fine strands, {sum(combed for _, _, combed in guides)} combed sweeps")
        parts.append(tapered_strands(character, guides, palette))
