"""Bake each layer separately. Hair flow never overwrites the assembly UV."""
from math import atan2, sin
from ironman_portrait import complexion
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils.bvhtree import BVHTree

import fibre
from contact_light import directions, set_multiplier, shading, soften
from ironman_geometry import MATERIALS, edge
from palette import TINT


def shade(parts):
    points, triangles = [], []
    for part in parts:
        mesh = part.object.data
        start = len(points)
        points.extend(v.co.copy() for v in mesh.vertices)
        triangles.extend(tuple(start+i for i in t.vertices) for t in mesh.loop_triangles)
    tree = BVHTree.FromPolygons(points, triangles, all_triangles=True)
    rays = tuple(directions(64))
    for part in parts:
        mesh = part.object.data
        values = soften(mesh, [shading(tree, rays, v, .052) for v in mesh.vertices])
        roles = [None] * len(values)
        for face in mesh.polygons:
            name = mesh.materials[face.material_index].name
            for j in face.vertices:
                roles[j] = name
        tint = mesh.color_attributes.new(name=TINT, type="BYTE_COLOR", domain="POINT")
        for v, cell, occlusion, role in zip(mesh.vertices, tint.data, values, roles):
            x,y,z = v.co
            level = 1 - min(.73,occlusion*.8)
            if role == "Hair":
                # This material carries its own multiplier with the pigment map.
                cell.color = (.027*level,.015*level,.011*level,1)
            elif role == "Skin":
                if "Head" in part.object.name:
                    cell.color = complexion(x*1000, -y*1000, z*1000, level)
                else:
                    cell.color = (1-.84*(1-level), level, level, 1)
            elif role == "Accent" and "Head" in part.object.name:
                # The lower mask uses a darker, less yellow alloy. No fixed
                # highlight: the reflected light still follows the camera.
                bronze = .65 + .31*edge(1.619,1.652,z)
                cell.color = (level*bronze,level*bronze*.95,level*bronze,1)
            elif role in ("Core","Emitter"):
                cell.color = (1,1,1,1)
            else:
                cell.color = (level,level,level,1)
        if "Hair" in roles:
            flow = mesh.uv_layers.new(name=fibre.FLOW_UV)
            for loop, uv in zip(mesh.loops,flow.data):
                x,y,z = mesh.vertices[loop.vertex_index].co
                t = atan2(y,z-1.68)
                u = (x-.012*sin(t*2.1))/.047
                uv.uv = (u,t*.92)


def finish(parts):
    for key in ("01","02"):
        shade([part for part in parts if part.object.name.startswith(key)])
    for mat in MATERIALS.values():
        set_multiplier(mat)
    with TemporaryDirectory(prefix="iron-fibres-") as folder:
        filename = Path(folder)/"hair-fibre.png"
        fibre.produce_texture(filename)
        image = bpy.data.images.load(str(filename), check_existing=False)
        image.pack()
        image.filepath_raw = "//hair-fibre.png"
        fibre.material_nodes(MATERIALS["Hair"], image)
        hair = MATERIALS["Hair"].node_tree.nodes.get("Principled BSDF")
        hair.inputs["Roughness"].default_value = .643
        hair.inputs["Anisotropic"].default_value = .14
        hair.inputs["Coat Weight"].default_value = 0
        hair.inputs["Specular IOR Level"].default_value = .145
