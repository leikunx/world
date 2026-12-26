"""Tailoring for Xie Lingchuan's approved sword-adept design."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from refinement import colour_panel


def silk_cape(body):
    # From the lower front tuck over the left shoulder into the free back hem.
    stations = (
        (.018, -.107, 1.104, .024, 0), (.065, -.110, 1.176, .046, .007),
        (.121, -.101, 1.290, .053, .013), (.145, -.083, 1.408, .058, .008),
        (.148, -.032, 1.468, .051, -.013), (.151, .031, 1.485, .061, -.027),
        (.165, .085, 1.435, .085, -.019), (.179, .133, 1.351, .104, -.022),
        (.191, .163, 1.235, .113, -.025), (.183, .196, 1.104, .104, -.035),
        (.157, .228, .957, .093, -.035), (.202, .247, .811, .081, -.046),
        (.221, .267, .685, .050, -.065), (.247, .301, .577, .008, -.014),
    )
    vertices, faces = [], []
    obstacle = BVHTree.FromPolygons([vertex.co for vertex in body.vertices],
                                  [list(face.vertices) for face in body.polygons])
    axes = [Vector(values) for values in stations]
    samples = []
    for i, (start, end) in enumerate(zip(axes, axes[1:])):
        prior = axes[max(0, i - 1)]
        next_point = axes[min(len(axes) - 1, i + 2)]
        a, b = (end - prior) / 2, (next_point - start) / 2
        for step in range(4):
            t = step / 4
            samples.append(start * (2*t**3 - 3*t**2 + 1) + end * (-2*t**3 + 3*t**2)
                           + a * (t**3 - 2*t**2 + t) + b * (t**3 - t**2))
    samples.append(axes[-1])

    columns = 15
    for row, (x, y, z, width, rise) in enumerate(samples):
        t = row / (len(samples) - 1)
        for j in range(columns):
            u = 2*j/(columns - 1) - 1
            v = x + width*u
            zz = z + rise*u
            yy = y + .019 * (u*u - 1) * sin(pi*t) + .008 * sin(7*u + 13*t) * sin(pi*t)
            if t < .30:
                hit, *_ = obstacle.ray_cast((v, -.3, zz), (0, 1, 0), .4)
                if hit is not None:
                    yy = min(yy, hit.y - .011)
            elif .32 < t < .53:
                hit, *_ = obstacle.ray_cast((v, yy, 1.65), (0, 0, -1), .26)
                if hit is not None:
                    zz = max(zz, hit.z + .009)
            elif .53 <= t < .73:
                hit, *_ = obstacle.ray_cast((v, .4, zz), (0, -1, 0), .4)
                if hit is not None:
                    yy = max(yy, hit.y + .014)
            vertices.append((v, yy, zz))
    for row in range(len(samples) - 1):
        for j in range(columns - 1):
            i = row*columns + j
            faces.append((i, i + 1, i + columns + 1, i + columns))
    cloak = mesh_part(("lingchuan", "Clothes", "Silk drape"), "ling_shoulder_drape",
                      vertices, faces, "Accent")
    for face in cloak.object.data.polygons:
        face.use_smooth = True
    return cloak


def sword_crown():
    front = (
        (0, 1.822), (-.020, 1.844), (-.012, 1.866), (-.006, 1.889),
        (-.007, 1.914), (0, 1.956), (.007, 1.914), (.006, 1.889),
        (.012, 1.866), (.020, 1.844),
    )
    vertices = [(x, y + .24*(z - 1.822), z) for y in (-.012, -.002) for x, z in front]
    size = len(front)
    faces = [tuple(range(size)), tuple(range(size*2 - 1, size - 1, -1))]
    faces.extend((i, (i + 1) % size, (i + 1) % size + size, i + size) for i in range(size))
    return mesh_part(("lingchuan", "Head", "Topknot"), "ling_silver_sword_crown",
                     vertices, faces, "Hardware")


def jade_clasp():
    count = 36
    vertices = [
        (.008 + ring*cos(tau*j/count), depth, 1.068 + ring*sin(tau*j/count))
        for ring, depth in ((.023, -.127), (.028, -.134), (.026, -.143), (.014, -.148), (.001, -.149))
        for j in range(count)
    ]
    faces = []
    for k in range(4):
        for j in range(count):
            i = k * count + j
            following = k * count + (j + 1) % count
            faces.append((i, following, following + count, i + count))
    faces.extend((tuple(range(count)), tuple(range(count * 5 - 1, count * 4 - 1, -1))))
    piece = mesh_part(("lingchuan", "Clothes", "Sash"), "ling_jade_waist_medallion",
                      vertices, faces, "Gem")
    for face in piece.object.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return piece


def prepare_lingchuan(parts):
    kept = []
    for part in parts:
        name = part.name
        if name.startswith(("knot_streamer", "ling_undercoat_", "ling_clasp")):
            bpy.data.objects.remove(part.object, do_unlink=True)
            continue
        if name.startswith(("comb_ring", "comb_wing")) or name == "pin":
            part.object["roster_material"] = "Hardware"
        if "_boot" in name:
            part.object["roster_material"] = "Trim" if "seam" in name else "Main"
        if "_cuff" in name:
            part.object["roster_material"] = "Hardware" if "edge" in name else "Underlayer"
        if name in ("ling_overlap", "ling_windward_back_panel"):
            part.object["roster_material"] = "Main"
        if name.startswith(("ling_standing_collar", "ling_underlap")):
            part.object["roster_material"] = "Main"
        if "Ponytail" in part.section:
            for vertex in part.object.data.vertices:
                point = vertex.co
                amount = max(0, min(1, (1.843 - point.z) / .47))
                point.x *= 1 - .68 * amount
                point.z -= .178 * amount ** 1.15
                point.y += .028 * amount
            part.object.data.update()
        elif "_sash_end" in name:
            for vertex in part.object.data.vertices:
                point = vertex.co
                amount = max(0, min(1, (-point.x - .075) / .49))
                point.x = -.075 + (point.x + .075) * (1 - .53 * amount)
                point.z -= .255 * amount ** 1.32
            part.object.data.update()
        elif name.startswith("cheek_lock_"):
            for vertex in part.object.data.vertices:
                point = vertex.co
                point.z -= max(0, (1.738 - point.z) / .19) ** 1.8 * .123
            part.object.data.update()
        kept.append(part)
    parts[:] = kept
    robe = next(part for part in parts if part.name == "ling_bodice")
    parts.extend((sword_crown(), silk_cape(robe.object.data), jade_clasp()))


def finish_lingchuan(parts, points, palette):
    for name, color in (("Hardware", (.36, .43, .49, 1)), ("Gem", (.48, .64, .49, 1))):
        finish = palette[name]
        finish.diffuse_color = color
        finish.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = color

    material = palette["Accent"].copy()
    material.name = "Silk"
    material.surface_render_method = "BLENDED"
    material.use_backface_culling = False
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Alpha"].default_value = .82
    bsdf.inputs["Roughness"].default_value = .61

    mantle = next(part.object.data for part in parts if part.name == "ling_bodice")
    obstacle = BVHTree.FromPolygons([vertex.co for vertex in mantle.vertices],
                                  [list(face.vertices) for face in mantle.polygons])
    lapels = ("ling_overlap", "ling_underlap", "ling_lapel_binding", "ling_lapel_topstitch")
    for part in parts:
        if part.name == "ling_shoulder_drape":
            part.object.data.materials[0] = material
        elif part.name in lapels:
            for vertex in part.object.data.vertices:
                point = vertex.co
                hit, *_ = obstacle.ray_cast((point.x, -.4, point.z), (0, 1, 0), .4)
                if hit is not None:
                    point.y = min(hit.y - .0028, point.y)
            part.object.data.update()
        elif part.name in ("ling_left_sleeve", "ling_right_sleeve"):
            side = "L" if "_left_" in part.name else "R"
            elbow, wrist = points[f"Forearm_{side}"], points[f"Hand_{side}"]
            axis = (wrist - elbow).normalized()
            start = elbow.lerp(wrist, .49)
            top = max(elbow.z, wrist.z) + .039
            colour_panel(part.object, ((start, axis), ((0, 0, top), (0, 0, 1))),
                         lambda point: int(point.z < top and (point - start).dot(axis) >= 0),
                         palette, ("Main", "Underlayer"))
