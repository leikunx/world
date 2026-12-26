"""Protect tailored layers and provide enough topology at the major bends."""

from math import exp

import bmesh

from skinning import kind, side_for, smooth


def colour_panel(obj, planes, role_at, palette, roles):
    """Cut the final garment mesh along colour seams so one surface owns a join."""
    mesh = obj.data
    mesh.materials.clear()
    for name in roles:
        mesh.materials.append(palette[name])
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for point, normal in planes:
        bmesh.ops.bisect_plane(
            bm,
            geom=[*bm.verts, *bm.edges, *bm.faces],
            dist=.00002,
            plane_co=point,
            plane_no=normal,
        )
    bmesh.ops.dissolve_degenerate(bm, dist=.000006, edges=list(bm.edges))
    for face in bm.faces:
        face.material_index = role_at(face.calc_center_median())
        face.smooth = True
    bm.to_mesh(mesh)
    bm.free()
    if mesh.has_custom_normals:
        mesh.normals_split_custom_set([(0, 0, 0)] * len(mesh.loops))
    mesh.update()


def refine_lanyu(parts, points):
    for part in parts:
        name = part.name
        obj = part.object
        side = side_for(part)
        if name == "pilot_flight_suit":
            # Recess the cloth below the fitted pad. Keep the leg's lateral
            # silhouette while avoiding rapid changes during the seated bend.
            for vertex in obj.data.vertices:
                point = vertex.co
                knee = points["Shin_L" if point.x > 0 else "Shin_R"]
                anterior = smooth(knee.y - .017, knee.y - .049, point.y)
                inlay = exp(-((point.z - knee.z) / .105) ** 4 - ((point.x - knee.x) / .070) ** 4)
                point.y += .021 * anterior * inlay
        elif "pilot_articulated_knee" in name:
            # The padding keeps its edge raised as the trouser folds beneath it.
            for vertex in obj.data.vertices:
                vertex.co.y -= .004
        elif "pilot_midsole" in name:
            ankle = points[f"Boot_{side}"]
            for vertex in obj.data.vertices:
                point = vertex.co
                point.x = ankle.x + (point.x - ankle.x) * 1.043
                point.y = ankle.y + (point.y - ankle.y) * 1.024
        else:
            continue
        obj.data.update()


def bending_topology(parts, points):
    """Split long triangles near knee and elbow before assigning skin weights."""
    for part in parts:
        group = kind(part, points)
        if group not in ("arm", "leg", "suit"):
            continue
        mesh = part.object.data
        if len(mesh.vertices) < 145:
            continue
        side = side_for(part)
        if group == "arm":
            hinges = (points[f"Forearm_{side}"],)
            span, edge_length = .115, .025
        elif group == "leg":
            hinges = (points[f"Shin_{side}"],)
            span, edge_length = .127, .029
        else:
            hinges = (points["Shin_L"], points["Shin_R"], points["Pelvis"])
            span, edge_length = .142, .036

        bm = bmesh.new()
        bm.from_mesh(mesh)
        edges = [
            edge for edge in bm.edges
            if edge.calc_length() > edge_length
            and any(((edge.verts[0].co + edge.verts[1].co) * .5 - hinge).length < span
                    for hinge in hinges)
        ]
        if edges:
            bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
            bm.to_mesh(mesh)
            mesh.update()
        bm.free()
