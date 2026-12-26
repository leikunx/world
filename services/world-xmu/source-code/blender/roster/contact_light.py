"""Bake close-range ambient occlusion into the editable vertex colours.

Only neighbours within a few centimetres cast shade, so a sleeve swinging
away from the coat does not leave a painted silhouette. The colour of the
three dye slots is still a separate material multiplier in glTF.
"""

from math import cos, sin, sqrt

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from palette import TINT


def directions(count):
    # Equal solid angle over a Fibonacci sphere. Reusing the same directions
    # gives nearby vertices correlated estimates instead of salt and pepper.
    for i in range(count):
        z = 1 - (i + .5) * 2 / count
        r = sqrt(1 - z*z)
        phase = i * 2.399963229728653
        yield Vector((r*cos(phase), r*sin(phase), z))


def occluders(parts):
    points, indices = [], []
    for part in parts:
        mesh = part.object.data
        if not mesh.vertices:
            continue
        # Do not project eyeliner, iris pieces or decorative lash sections
        # into a second dark outline under the stylised eyes.
        if any(m.name in {'Lash', 'Iris', 'Sclera', 'Brow', 'LowerLip', 'Lips'} for m in mesh.materials):
            continue
        start = len(points)
        points.extend(v.co.copy() for v in mesh.vertices)
        indices.extend(tuple(start + i for i in t.vertices) for t in mesh.loop_triangles)
    return BVHTree.FromPolygons(points, indices, all_triangles=True)


def shading(tree, rays, vertex, distance):
    normal = vertex.normal
    origin = vertex.co + normal * .00045
    hit, total = 0., 0.
    for direction in rays:
        cosine = normal.dot(direction)
        if cosine < .04:
            continue
        total += cosine
        length = tree.ray_cast(origin, direction, distance)[3]
        if length is not None:
            hit += cosine * (1 - length/distance)**2
    return hit/max(.001, total)


def soften(mesh, values):
    sums = [0.] * len(values)
    counts = [0] * len(values)
    for edge in mesh.edges:
        a, b = edge.vertices
        sums[a] += values[b]
        sums[b] += values[a]
        counts[a] += 1
        counts[b] += 1
    return [.6 * value + .4 * total / max(1, n) for value, total, n in zip(values, sums, counts)]


def set_multiplier(material):
    tree = material.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    socket = bsdf.inputs['Base Color']
    if socket.is_linked:
        return
    attr = tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = TINT
    attr.location = (-550, 130)
    multiply = tree.nodes.new('ShaderNodeMix')
    multiply.data_type = 'RGBA'
    multiply.location = (-280, 130)
    multiply.blend_type = 'MULTIPLY'
    multiply.inputs[0].default_value = 1.
    multiply.inputs[7].default_value = socket.default_value
    tree.links.new(attr.outputs['Color'], multiply.inputs[6])
    tree.links.new(multiply.outputs[2], socket)


def bake_contacts(parts):
    rays = tuple(directions(72))
    tree = occluders(parts)
    for part in parts:
        mesh = part.object.data
        roles = {m.name for m in mesh.materials}
        if roles & {'Brow', 'Lash', 'Lips', 'LowerLip', 'Sclera', 'Iris', 'Power'}:
            continue
        strength, distance = .76, .058
        if 'Skin' in roles:
            strength, distance = (.54, .043) if part.name == 'facial_planes' else (.63, .058)
        elif 'Hair' in roles:
            strength, distance = .58, .028
        values = [shading(tree, rays, v, distance) for v in mesh.vertices]
        values = soften(mesh, values)
        attr = mesh.color_attributes.get(TINT)
        ink = attr is not None
        if not ink:
            attr = mesh.color_attributes.new(name=TINT, type='BYTE_COLOR', domain='POINT')
            for material in mesh.materials:
                set_multiplier(material)
        for sample, shade in zip(attr.data, values):
            r, g, b, _ = sample.color if ink else (1., 1., 1., 1.)
            w = min(.79, strength * shade)
            if 'Skin' in roles:
                sample.color = r * (1 - .79*w), g * (1 - w), b * (1 - w), 1.
            else:
                sample.color = r * (1 - w), g * (1 - w), b * (1 - w), 1.
