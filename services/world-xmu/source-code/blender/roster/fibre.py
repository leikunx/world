"""Assign Hair a repeatable pigment texture in the rest pose's flow UVs."""

from hashlib import sha256
from math import ceil, tau
from pathlib import Path
from random import Random
from struct import pack
from zlib import compress, crc32

import bpy
import numpy as np

from chenzhou_detail import COMB_CENTER
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from palette import TINT


FLOW_UV = "HairFlow"
TILE_WIDTH = .058
TILE_LENGTH = .135
TEXTURE_SIZE = 256, 64
SILVER_CAP_REPEATS = 10


def png_chunk(name, data):
    return pack(">I", len(data)) + name + data + pack(">I", crc32(name + data))


def produce_texture(output):
    """Produce one periodic sRGB pigment tile from correlated strands."""
    rng = Random(883701)
    width, height = TEXTURE_SIZE
    phase = np.arange(height)[:, None] / height * tau
    u = np.arange(width)[None, :] / width
    field = np.zeros((height, width))
    for frequency in range(4, 77):
        if frequency < 13:
            strength = .013
        elif frequency < 31:
            strength = .018
        else:
            strength = .007
        placement = rng.uniform(0, tau)
        drift = .22 * np.sin(phase + rng.uniform(0, tau))
        drift += .11 * np.sin(2 * phase + rng.uniform(0, tau))
        opacity = .66 + .34 * np.cos(phase + rng.uniform(0, tau))
        field += strength * opacity * np.cos(frequency * tau * u + placement + drift)
    # Deep fibres and narrow higher-reflectance fibres both have organic gaps.
    gray = np.clip(.886 + field, .665, .999)
    pixels = np.rint(gray*255).astype(np.uint8)
    header = pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    rows = b"".join(b"\x00" + row.tobytes() for row in pixels)
    png = (b"\x89PNG\r\n\x1a\n" + png_chunk(b"IHDR", header) +
           png_chunk(b"sRGB", b"\x00") + png_chunk(b"IDAT", compress(rows, 9)) + png_chunk(b"IEND", b""))
    output.write_bytes(png)
    return float(np.mean(((gray + .055) / 1.055) ** 2.4))


def flow_axis(name, points):
    if name.startswith(("combed_", "pulled_", "windward_", "flying_", "qingxian_hair_crown_sweep_", "temple_wisp_")):
        return 1
    if name in {"wave", "undertow", "curl", "parting", "curl_west", "curl_south"} or name.startswith(
            ("forelock_", "fringe_", "swept_fringe_", "qingxian_hair_fringe_", "qingxian_hair_side_swept_")):
        return 0
    return int(np.argmax(np.ptp(points, axis=0)))


def smooth_centres(points, axis):
    """Follow the named longitudinal stations of each loft after decimation."""
    coordinate = points[:, axis]
    lo, hi = float(np.min(coordinate)), float(np.max(coordinate))
    span = max(hi-lo, .0001)
    station_count = min(17, max(5, ceil(span / .022)))
    samples = np.linspace(lo, hi, station_count)
    centres = []
    for station in samples:
        distance = np.abs(coordinate - station)
        close = np.argsort(distance)[: max(5, len(points) // (station_count * 2))]
        near = points[close]
        centre = .5 * (np.quantile(near, .12, axis=0) + np.quantile(near, .88, axis=0))
        centre[axis] = station
        centres.append(centre)
    centres = np.array(centres)
    if station_count > 2:
        centres[1:-1] = .24 * centres[:-2] + .52 * centres[1:-1] + .24 * centres[2:]
    return samples, centres


def swept_uv(points, name, direction):
    axis = flow_axis(name, points)
    samples, centres = smooth_centres(points, axis)
    length = np.insert(np.cumsum(np.linalg.norm(np.diff(centres, axis=0), axis=1)), 0, 0)
    frame = np.zeros(3)
    pose = centres[len(centres)//2] - direction
    # The periodic seam points towards the scalp or the inner side of the lock.
    pose[axis] = 0
    if np.linalg.norm(pose) < .024:
        frame[(axis + 1) % 3] = 1
    else:
        frame = pose / np.linalg.norm(pose)
    cross = np.cross(np.eye(3)[axis], frame)
    guide = np.stack([np.interp(points[:, axis], samples, centres[:, i]) for i in range(3)], axis=1)
    offset = points - guide
    u = np.arctan2(offset @ cross, offset @ frame) / tau
    middle = (points[:, axis] > samples[1]) & (points[:, axis] < samples[-2])
    lengths = np.linalg.norm(offset[middle] if np.any(middle) else offset, axis=1)
    repeat = max(1, round(tau * np.quantile(lengths, .85) / TILE_WIDTH))
    v = np.interp(points[:, axis], samples, length) / TILE_LENGTH
    return np.column_stack((u * repeat, v)), repeat


def scalp_uv(points, character, name, head):
    if name == "chenzhou_head_silver_comb":
        x, y, z = (points - np.array(COMB_CENTER)).T
        # Arc length across the scalp keeps the sweep flowing back around the
        # temples. A planar X projection produces rings at grazing angles.
        lateral = np.arctan2(x, z)
        travel = np.arctan2(y, np.hypot(x, z))
        curve = .10*np.sin(2*travel + .22) + .13*travel
        return np.column_stack(((lateral-curve)*SILVER_CAP_REPEATS/tau, .105*travel/TILE_LENGTH))
    x = points[:,0]
    y = points[:,1] - head[1]
    z = points[:,2] - (head[2]+(.156 if character in {"qingxian", "tingxue"} else .167))
    tilt = np.arctan2(y, z)
    return np.column_stack(((x + .013*np.sin(tilt)) / TILE_WIDTH, .103*tilt/TILE_LENGTH))


def map_piece(part, character, head, mean, material):
    mesh = part.object.data
    points = np.array([tuple(vertex.co) for vertex in mesh.vertices])
    if part.name.endswith("_fine_flyaways"):
        # Existing micron-scale strands retain their shaded solid tint.
        uv = np.zeros((len(points), 2))
        period = 0
    elif part.name in {"swept_crown", "chenzhou_head_silver_comb"}:
        uv = scalp_uv(points, character, part.name, head)
        period = SILVER_CAP_REPEATS if character == "chenzhou" else 0
    else:
        uv, period = swept_uv(points, part.name, head + np.array((0, .010, .17)))
    shift = int.from_bytes(sha256(part.name.encode()).digest()[:2], "big") / 65535
    layer = mesh.uv_layers.get(FLOW_UV) or mesh.uv_layers.new(name=FLOW_UV, do_init=False)
    layer.active_render = True
    for poly in mesh.polygons:
        if mesh.materials[poly.material_index] != material:
            continue
        vertices = list(poly.vertices)
        u_first = uv[vertices[0], 0]
        for loop, vertex in zip(poly.loop_indices, vertices):
            u, v = uv[vertex]
            if period:
                u += period * round((u_first - u) / period)
            layer.uv[loop].vector = (u + shift, v + .41*shift)
    tint = mesh.color_attributes[TINT]
    for sample in tint.data:
        r, g, b, alpha = sample.color
        sample.color = (min(1., r/mean), min(1., g/mean), min(1., b/mean), alpha)


def tint_silver_flyaways(hair):
    cap = next(part.object.data for part in hair if part.name == "chenzhou_head_silver_comb")
    flyaways = next(part.object.data for part in hair if part.name == "chenzhou_fine_flyaways")
    tree = KDTree(len(cap.vertices))
    for vertex in cap.vertices:
        tree.insert(vertex.co, vertex.index)
    tree.balance()
    pigment = cap.color_attributes[TINT]
    tint = flyaways.color_attributes[TINT]
    cap.calc_loop_triangles()
    surface = BVHTree.FromPolygons([v.co for v in cap.vertices], [tuple(f.vertices) for f in cap.loop_triangles],
                                   all_triangles=True)
    # Tresses lofts five vertices per ring. Seat each complete ring so its
    # silhouette and taper are maintained. Only the last edge of the other
    # temple's strand sits just outside the comb.
    for start in range(0, len(flyaways.vertices), 5):
        ring = flyaways.vertices[start:start+5]
        center = sum((vertex.co for vertex in ring), Vector()) / 5
        hit, normal, _, _ = surface.find_nearest(center)
        lift = -.00105 if center.x < 0 else -.00055 + .0016 * max(0, 1 - abs(center.z-1.728)/.012)
        shift = hit + lift*normal - center
        for vertex in ring:
            vertex.co += shift
    flyaways.update()
    for vertex in flyaways.vertices:
        near = tree.find_n(vertex.co, 4)
        weights = [1/(.002+distance) for _, _, distance in near]
        rgb = [sum(pigment.data[j].color[c]*w for (_, j, _), w in zip(near, weights))/sum(weights)
               for c in range(3)]
        sample = tint.data[vertex.index]
        sample.color = (*(max(sample.color[c], rgb[c]*.91) for c in range(3)), 1.)


def material_nodes(material, image):
    tree = material.node_tree
    shader = tree.nodes.get("Principled BSDF")
    tint = next(node for node in tree.nodes if node.type == "VERTEX_COLOR")
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.label = "Pigment along the hair follicle"
    tex.image, tex.extension = image, "REPEAT"
    tex.location = (-520, 40)
    uv = tree.nodes.new("ShaderNodeUVMap")
    uv.uv_map = FLOW_UV
    uv.location = (-740, 40)
    tint.location = (-520, 275)
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
    mix.inputs[0].default_value = 1.
    mix.location = (-210, 160)
    tree.links.new(uv.outputs["UV"], tex.inputs["Vector"])
    tree.links.new(tex.outputs["Color"], mix.inputs[6])
    tree.links.new(tint.outputs["Color"], mix.inputs[7])
    tree.links.new(mix.outputs[2], shader.inputs["Base Color"])
    tangent = tree.nodes.new("ShaderNodeTangent")
    tangent.direction_type, tangent.uv_map = "UV_MAP", FLOW_UV
    tangent.location = (-210, -85)
    tree.links.new(tangent.outputs["Tangent"], shader.inputs["Tangent"])
    shader.inputs["Anisotropic"].default_value = .36
    shader.inputs["Anisotropic Rotation"].default_value = .25
    shader.inputs["Roughness"].default_value = .52
    shader.inputs["Coat Weight"].default_value = .008
    shader.inputs["Specular IOR Level"].default_value = .21


def embellish(character, parts, inputs, palette, texture_path):
    material = palette["Hair"]
    hair = [part for part in parts if material in tuple(part.object.data.materials)]
    mean = produce_texture(Path(texture_path))
    image = bpy.data.images.load(str(texture_path), check_existing=True)
    image.pack()
    image.filepath_raw = "//hair-fibre.png"
    if character == "chenzhou":
        tint_silver_flyaways(hair)
    for part in hair:
        map_piece(part, character, np.array(tuple(inputs["Head"])), mean, material)
    material_nodes(material, image)
