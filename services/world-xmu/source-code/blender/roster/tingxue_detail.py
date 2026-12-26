"""Fit Shen Tingxue's long blue sleeves, pale layered skirt and jade ornaments."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector

from geometry import mesh_part
from skinning import gown_profile, smooth
from yanfei_detail import samples


def silk_drape(name, side, stations, width):
    columns = 7
    vertices = []
    steps = len(stations) - 1
    for i, (a, b) in enumerate(zip(stations, stations[1:])):
        prior = stations[max(0, i - 1)]
        next_point = stations[min(steps, i + 2)]
        for j in range(6):
            t = j / 6
            center = [p*(2*t**3 - 3*t**2 + 1) + q*(-2*t**3 + 3*t**2)
                      + (q-r)/2*(t**3 - 2*t**2 + t) + (s-p)/2*(t**3 - t**2)
                      for p,q,r,s in zip(a,b,prior,next_point)]
            for k in range(columns):
                u = 2*k/(columns - 1) - 1
                amount = (i+t)/steps
                step = width*u*(.86 + .14*sin(pi*amount))
                vertices.append((side*(center[0]+step), center[1]+.38*step*sin(6*amount),
                                 center[2]+.52*step*cos(5*amount)))
    vertices.extend((side*(stations[-1][0]+width*(2*k/(columns-1)-1)), *stations[-1][1:])
                    for k in range(columns))
    faces = []
    for ring in range(0, len(vertices)-columns, columns):
        for j in range(columns-1):
            i = ring + j
            faces.append((i, i+1, i+columns+1, i+columns))
    part = mesh_part(("tingxue", "Dress", "Flying ribbons"), name, vertices, faces, "Accent")
    for face in part.object.data.polygons:
        face.use_smooth = True
    return part


def prepare(parts):
    for part in parts:
        name = part.name
        if name.startswith(("windward_wrap", "fitted_sleeve")):
            part.object["roster_material"] = "Main"
        if name.startswith(("boot_binding", "boot_seam", "sleeve_lip", "swallowtail_stitch")):
            part.object["roster_material"] = "Trim"
        if name.startswith(("silk_sleeve", "leeward_wrap", "trailing_side_tail", "foundation_skirt")):
            part.object["roster_material"] = "Main"
        if "Pleated skirts" in part.section:
            part.object["roster_weight"] = "gown"
            foundation = name.startswith("foundation_skirt")
            for vertex in part.object.data.vertices:
                point = vertex.co
                drop, x, y = gown_profile(point.z)
                lift = 0 if foundation else min(.15, .82 * drop)
                # Allow the fabric to bow around the knee while seated.
                clear = smooth(.13, .39, drop) * smooth(.94, .51, drop)
                front = smooth(.04, -.12, point.y - y)
                point.x += (point.x - x) * (lift + .15 * clear)
                point.y += (point.y - y) * (lift + .12 * clear)
                point.y -= .039 * front * clear
            part.object.data.update()
        if name.startswith(("jade_pin", "pear_drop", "jade_centre")):
            part.object["roster_material"] = "Gem"
        if name.startswith(("wing_comb", "jade_frame")):
            part.object["roster_material"] = "Hardware"

        if name.startswith(("silk_sleeve", "sleeve_lip", "sleeve_facing", "sleeve_seam", "sleeve_ridge")):
            side = 1 if "_l" in name else -1
            for vertex in part.object.data.vertices:
                p = vertex.co
                x = min(1, max(0, (abs(p.x) - .12) / .30))
                axis = (1.34 - .044*sin(x*pi)) if side > 0 else (1.34 - .20*x)
                drop = max(0, axis - p.z)
                p.z -= .89 * drop * min(1, .32 + 1.35*x)
            part.object.data.update()
        elif "LongHair" in part.section:
            for vertex in part.object.data.vertices:
                p = vertex.co
                weight = min(1, max(0, (1.62-p.z)/.40))
                p.x *= 1 - .30*weight
                p.z -= .13*weight**1.3
            part.object.data.update()
        elif "Flying ribbons" in part.section:
            for vertex in part.object.data.vertices:
                p = vertex.co
                drift = min(1, max(0, abs(p.x)/.60))
                p.x *= 1 - .30*drift
                p.z -= .30*drift**1.3
            part.object.data.update()

    for side, sign in (("L", 1), ("R", -1)):
        parts.append(silk_drape(f"tingxue_celadon_sash_fall_{side}", sign,
                                ((.102,-.097,.988),(.172,-.105,.909),(.236,-.083,.734),
                                 (.238,-.028,.565),(.215,.034,.378),(.244,.085,.204),(.289,.103,.111)),
                                .022))


def fit_stride(parts):
    """Tuck the two lower folds clear of the shin at full extension."""
    for part in parts:
        leeward = part.name.startswith("leeward_wrap")
        if not leeward and not part.name.startswith("windward_wrap"):
            continue
        for vertex in part.object.data.vertices:
            point = vertex.co
            center = smooth(.19, .108, abs(point.x))
            if leeward:
                front = smooth(-.10, -.145, point.y)
                lower_fold = smooth(.27, .35, point.z) * smooth(.62, .51, point.z)
                clearance = center * front * lower_fold
                point.x -= .050 * clearance
                point.y -= .015 * clearance
            else:
                front = smooth(-.11, -.167, point.y)
                lower_fold = smooth(.39, .48, point.z) * smooth(.65, .53, point.z)
                point.x += .025 * center * front * lower_fold
        part.object.data.update()


def neck_facing(head, palette, lining):
    """Bridge the bodice to the neck with a dipped collar and a turned rim."""
    # Height from the head joint, front dip, width, front and back depth.
    profile = (
        (-.064, .008, .081, .057, .056),
        (-.033, .012, .066, .055, .054),
        (-.009, .015, .054, .048, .052),
        (.006, .014, .049, .043, .050),
        (.010, .014, .048, .042, .049),
        (.011, .014, .046, .040, .047),
        (.007, .014, .041, .035, .042),
        (-.010, .014, .037, .030, .038),
    )
    segments = 44
    vertices, faces = [], []
    for height, dip, width, front, back in profile:
        for segment in range(segments):
            angle = tau * segment / segments
            fore = cos(angle)
            depth = front if fore >= 0 else back
            vertices.append((head.x + width * sin(angle), head.y + .004 - depth * fore,
                             head.z + height - dip * max(0, fore)**1.5))
    for row in range(len(profile)):
        following = (row + 1) % len(profile)
        for segment in range(segments):
            next_segment = (segment + 1) % segments
            faces.append((row * segments + segment, row * segments + next_segment,
                          following * segments + next_segment, following * segments + segment))
    part = mesh_part(("tingxue", "Dress", "Bodice"), "tingxue_neck_facing", vertices, faces, "Main")
    part.object.data.materials.append(palette["Main"])
    part.object.data.materials.append(lining)
    part.object.data.materials.append(palette["Trim"])
    for face in part.object.data.polygons:
        row = face.index // segments
        face.material_index = 2 if row in (3, 4) else 1 if row == 5 else 0
        face.use_smooth = True
    return part


def hair_streamer(index, palette):
    """Keep the original streamer sweep and weave the edging into its closed tip."""
    controls = (
        (37, 114, 1797, 4, 5, 13),
        (-83, 172, 1669, 11, 8, 21),
        (-226, 217 + index * 56, 1541 + index * 29, 17, 9, 14),
        (-373, 172 + index * 151, 1511 - index * 17, 5, 21, 12),
        (-518 - index * 67, 181 + index * 145, 1427 - index * 117, -4, 14, 10),
        (-569 - index * 65, 191 + index * 150, 1403 - index * 117, -1, 2, 2),
    )
    rows = list(samples(controls, 6))
    section = ((-1, 0), (-.90, .83), (-.72, 1), (.72, 1), (.90, .83),
               (1, 0), (.90, -.83), (.72, -1), (-.72, -1), (-.90, -.83))
    vertices, faces = [], []
    for row, (x, y, z, dx, dy, dz) in enumerate(rows):
        center = Vector((x, y, z))
        width = Vector((dx, dy, dz))
        tangent = Vector(rows[min(row + 1, len(rows) - 1)][:3]) - Vector(rows[max(row - 1, 0)][:3])
        normal = tangent.cross(width).normalized()
        thickness = 1.65 * (1 - .70 * smooth(.82, 1., row / (len(rows) - 1)))
        for across, depth in section:
            point = (center + across * width + depth * thickness * normal) * .000936
            drop = min(1., max(0., (1.62 - point.z) / .40))
            point.x *= 1 - .30 * drop
            point.z -= .13 * drop**1.3
            vertices.append(point)
    sides = len(section)
    for row in range(len(rows) - 1):
        for side in range(sides):
            following = (side + 1) % sides
            faces.append((row * sides + side, row * sides + following,
                          (row + 1) * sides + following, (row + 1) * sides + side))
    faces.extend((tuple(reversed(range(sides))), tuple(range(len(vertices) - sides, len(vertices)))))
    finish = "Accent" if index == 0 else "Main"
    part = mesh_part(("tingxue", "Head", "LongHair"), f"silk_streamer_{index}", vertices, faces, finish)
    part.object.data.materials.append(palette[finish])
    part.object.data.materials.append(palette["Trim"])
    for face in part.object.data.polygons[:-2]:
        face.material_index = 1 if face.index % sides in (0, 1, 8, 9) else 0
        face.use_smooth = True
    return part


def finish(parts, points, palette):
    cloth_white = palette["Main"].copy()
    cloth_white.name = "ClothWhite"
    cloth_white.diffuse_color = (.84, .87, .89, 1)
    cloth_white.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = cloth_white.diffuse_color
    for part in parts:
        if part.name.startswith("riding_trouser_"):
            side = part.name[-1].upper()
            hip, knee, ankle = (points[f"{joint}_{side}"] for joint in ("Thigh", "Shin", "Boot"))
            for vertex in part.object.data.vertices:
                point = vertex.co
                upper, lower = (hip, knee) if point.z >= knee.z else (knee, ankle)
                mix = max(0., min(1., (point.z - lower.z) / (upper.z - lower.z)))
                center = lower.lerp(upper, mix)
                shrink = .61 * smooth(.20, .44, point.z)
                point.x += (center.x - point.x) * shrink
                point.y += (center.y - point.y) * shrink
            part.object.data.update()
        if part.name.startswith(("boot_binding", "boot_seam")):
            continue
        if part.name.startswith(("boot_", "sole_", "foundation_skirt", "overlapping_front_tail", "inner_cross", "outer_cross", "riding_trouser_")):
            for slot in part.object.material_slots:
                slot.material = cloth_white
    for role, rgb in (("Hardware", (.49,.56,.62,1)), ("Gem", (.48,.66,.58,1))):
        material = palette[role]
        material.diffuse_color = rgb
        material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = rgb

    # Replace the separate streamer and welt meshes after budgeting the imported parts.
    old_streamers = [part for part in parts if part.name.startswith("silk_streamer_")]
    for part in old_streamers:
        parts.remove(part)
        bpy.data.objects.remove(part.object, do_unlink=True)
    parts.append(neck_facing(points["Head"], palette, cloth_white))
    parts.extend(hair_streamer(index, palette) for index in range(2))
