"""Emboss woven trims directly over the final garment surfaces."""

from math import ceil, cos, sin, tau

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from skinning import kind, side_for


class Stitchwork:
    def __init__(self, host, inputs, front=1):
        self.host = host
        self.region = kind(host, inputs)
        self.side = side_for(host)
        self.front = front
        mesh = host.object.data
        self.surface = BVHTree.FromPolygons([v.co for v in mesh.vertices],
                                            [tuple(f.vertices) for f in mesh.polygons])
        self.vertices, self.faces, self.roles = [], [], []

    def project(self, point, offset):
        x, z = point
        hit, normal, _, _ = self.surface.ray_cast((x, -.65 * self.front, z), (0, self.front, 0), 1.3)
        if hit is None or abs(normal.y) < .18:
            return None
        hit.y -= self.front * offset
        return hit

    def stroke(self, controls, width, role='Trim', *, tapered=True, relief=True, step=.018):
        """Drape a tapering thread ribbon, breaking it across cloth edges or folds."""
        keys = [Vector(point) for point in controls]
        points = []
        for start, end in zip(keys, keys[1:]):
            divisions = max(1, ceil((end - start).length / step))
            points.extend(start.lerp(end, i / divisions) for i in range(divisions))
        points.append(keys[-1])
        profile = ((-1, .0012), (0, .0022), (1, .0012)) if relief else ((-1, .0015), (1, .0015))
        prev = None
        for i, point in enumerate(points):
            axis = points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]
            across = Vector((-axis.y, axis.x)).normalized()
            fade = (min(1., .20 + .66 * min(i, len(points) - i - 1))) if tapered else 1.
            row = [self.project(point + across * (u * width * fade), h) for u, h in profile]
            if any(v is None for v in row) or abs(row[0].y - row[-1].y) > .022:
                prev = None
                continue
            if prev is not None:
                first, previous_row = prev
                if max((a - b).length for a, b in zip(previous_row, row)) < .064:
                    second = len(self.vertices)
                    self.vertices.extend(row)
                    for j in range(len(profile) - 1):
                        face = (first+j, second+j, second+j+1, first+j+1)
                        self.faces.append(face)
                        self.roles.append(role)
                    prev = second, row
                    continue
            prev = len(self.vertices), row
            self.vertices.extend(row)

    def finish(self, name, palette):
        # Remove isolated samples at clipped folds before making the Blender mesh.
        used = sorted({i for face in self.faces for i in face})
        index = {old: new for new, old in enumerate(used)}
        roles = tuple(dict.fromkeys(self.roles))
        if not roles:
            raise ValueError(f'No garment surface for embroidery {name}')
        part = mesh_part(self.host.section, f'{name}_{self.side}', [self.vertices[i] for i in used],
                         [tuple(index[i] for i in face) for face in self.faces], roles[0])
        mesh = part.object.data
        for role in roles:
            mesh.materials.append(palette[role])
        for face, role in zip(mesh.polygons, self.roles):
            face.material_index = roles.index(role)
            face.use_smooth = True
        part.object['roster_weight'] = self.region
        part.object['brocade_host'] = self.host.object.name
        return part


def placed(points, x, z, width, height, angle=0):
    ca, sa = cos(angle), sin(angle)
    return [(x + width * u * ca - height * v * sa, z + width * u * sa + height * v * ca)
            for u, v in points]


def waves(work, x, z, width, height, angle=0):
    crest = ((-.97,-.61),(-.78,-.38),(-.54,-.28),(-.30,-.26),(-.04,-.06),(.09,.30),
             (.33,.57),(.64,.58),(.83,.39),(.79,.14),(.62,.09),(.54,.22),(.66,.32))
    wash = ((-.79,-.73),(-.52,-.54),(-.20,-.51),(.17,-.37),(.42,-.09),(.64,-.04),(.97,-.19))
    foam = ((-.18,.02),(-.10,.27),(.03,.53),(.24,.72),(.48,.78))
    work.stroke(placed(crest, x,z,width,height,angle), .00215)
    work.stroke(placed(wash, x,z,width,height,angle), .00145, relief=False)
    work.stroke(placed(foam, x,z,width,height,angle), .00125, 'Accent', relief=False)


def swallowtail(work, x, z, width, height, angle=0):
    roof = ((-1,.79),(-.89,.47),(-.69,.18),(-.52,.05),(-.28,-.04),
            (0,-.07),(.28,-.04),(.52,.05),(.69,.18),(.89,.47),(1,.79))
    rail = ((-.97,.61),(-.82,.22),(-.56,-.15),(-.29,-.29),(0,-.33),
            (.29,-.29),(.56,-.15),(.82,.22),(.97,.61))
    work.stroke(placed(roof, x,z,width,height,angle), .0021)
    work.stroke(placed(rail, x,z,width,height,angle), .00130, 'Accent', relief=False)
    for bias in (-.51, .51):
        finial = ((bias-.13,-.25),(bias-.09,-.47),(bias,-.65),(bias+.09,-.47),(bias+.13,-.25))
        work.stroke(placed(finial, x,z,width,height,angle), .00125, relief=False)


def flower(work, x, z, radius, angle=0, broad=False):
    for i in range(5):
        bearing = angle + tau*i/5
        petal = ((.18,0),(.58,-.25),(.98,-.12),(1.02,.16),(.68,.30),(.22,.11))
        work.stroke(placed(petal, x,z,radius,radius,bearing), .00150 if broad else .00115,
                    relief=False, step=.017)
    work.stroke(placed(((-.16,0),(0,.17),(.16,0),(0,-.17),(-.16,0)), x,z,radius,radius),
                .00115, 'Accent', tapered=False, relief=False)


def branch(work, points, blossoms, leaves):
    work.stroke(points, .00185)
    for x, z, radius, angle in blossoms:
        flower(work, x, z, radius, angle, True)
    for x, z, size, angle in leaves:
        outline = ((0,0),(.31,-.16),(.69,-.16),(1,0),(.65,.19),(.30,.15),(0,0))
        work.stroke(placed(outline, x,z,size,size,angle), .00145, relief=False)


def plume(work, x, z, width, height, angle=0):
    shaft = ((-.23,-.97),(-.05,-.44),(-.07,-.06),(-.27,.22),(-.19,.55),(.07,.78),(.19,.97))
    work.stroke(placed(shaft, x,z,width,height,angle), .0022)
    for i in range(3):
        y = -.49 + i * .32
        span = 1.0 - .10 * i
        left = ((-.08,y),(-.37,y+.07),(-.62*span,y+.22),(-.72*span,y+.45))
        right = ((-.08,y),(.26,y+.06),(.55*span,y+.24),(.49*span,y+.47))
        work.stroke(placed(left, x,z,width,height,angle), .00155, relief=False)
        work.stroke(placed(right, x,z,width,height,angle), .00135, relief=False)


def lingchuan(fit):
    mantle = fit('ling_shoulder_drape', 'silk_cloud_clasp')
    waves(mantle, .153,1.399,.037,.052,-.32)
    waves(mantle, .126,1.291,.025,.043,-.37)
    plain = fit('ling_bodice', 'cloud_bodice')
    waves(plain, -.109,1.394,.034,.037,-.26)
    skirt = fit('ling_front_panel_left', 'tidal_skirt')
    waves(skirt, .141,.384,.048,.055,.24)
    sash = fit('ling_sash', 'jade_sash_braid')
    for x in (-.088, .088):
        sash.stroke(placed(((-1,-.23),(-.5,.12),(0,-.23),(.5,.12),(1,-.23)),
                           x,1.070,.038,.025), .00155, relief=False)
        sash.stroke(placed(((-1,-.23),(-.5,-.58),(0,-.23),(.5,-.58),(1,-.23)),
                           x,1.070,.038,.025), .00125, 'Gem', relief=False)


def tingxue(fit):
    sleeve_left = fit('silk_sleeve_L', 'swallowtail_lower_left')
    swallowtail(sleeve_left, .327,1.064,.043,.063,.17)
    swallowtail(sleeve_left, .302,1.170,.027,.036,.16)
    sleeve_right = fit('silk_sleeve_R', 'swallowtail_upper_right')
    swallowtail(sleeve_right, -.242,1.288,.037,.039,-.27)
    work = fit('tailored_bodice', 'frost_bodice')
    waves(work, .094,1.254,.027,.043,-.65)
    sash = fit('silk_sash', 'celadon_sash_filigree')
    for x in (-.086, .081):
        swallowtail(sash, x,.996,.028,.021)


def yanfei(fit):
    for side, sign in (('L', 1), ('R', -1)):
        sleeve = fit(f'yanfei_continuous_sleeve_{side}', f'flamboyant_sleeve_{side}')
        plume(sleeve, sign*.236,1.322,.031,.076,-sign*.17)
        flower(sleeve, sign*.229,1.377,.020,sign*.27)
    scarf = fit('yanfei_satin_scarf_outer', 'gilt_scarf_pheasant')
    plume(scarf, -.091,1.414,.037,.027,1.47)
    sash = fit('wrapped_waistband', 'gilt_sash_border')
    work = ((-.96,.4),(-.54,.48),(-.17,.04),(.15,.04),(.40,.65),(.93,.80))
    sash.stroke(placed(work, -.076,1.092,.039,.024), .0017, relief=False)
    sash.stroke(placed(work, .070,1.092,-.039,.024), .0017, relief=False)
    chest = fit('tailored_jacket', 'gilt_chest_brocade')
    plume(chest, .060,1.255,.024,.036,-.22)


def qitang(fit):
    bodice = fit('tailored_jacket', 'begonia_chest')
    branch(bodice, [(-.019,1.160),(-.034,1.204),(-.017,1.247),(-.038,1.274)],
           [(-.034,1.204,.024,-.32),(-.038,1.274,.022,.65)],
           [(-.019,1.160,.031,.31),(-.017,1.247,.024,2.53)])
    for side, sign in (('L', 1), ('R', -1)):
        sleeve = fit(f'qitang_continuous_sleeve_{side}', f'begonia_shoulder_{side}')
        branch(sleeve, [(sign*.175,1.230),(sign*.194,1.266),(sign*.169,1.308)],
               [(sign*.169,1.308,.022,sign*.69)],
               [(sign*.194,1.266,.024,.65 if sign == 1 else 2.49)])
    sash = fit('wrapped_waistband', 'gilt_begonia_sash')
    flower(sash, -.072,1.010,.016,.23)
    flower(sash, .072,1.010,.016,.53)


DESIGNS = {design.__name__: design for design in (lingchuan, tingxue, yanfei, qitang)}


def embellish(character, parts, inputs, palette):
    """Add ornaments after the existing design's final surface tailoring."""
    design = DESIGNS.get(character)
    if design is None:
        return
    hosts = {part.name: part for part in parts}
    work = []

    def fit(host, name, front=1):
        stitchwork = Stitchwork(hosts[host.lower()], inputs, front)
        work.append((stitchwork, name))
        return stitchwork

    design(fit)
    parts.extend(piece.finish(f'{character}_brocade_{name}', palette) for piece, name in work)


def inherit_stitch_weights(objects):
    """Interpolate the host's actual joint weights at each inserted stitch."""
    surfaces = {}
    by_name = {obj.name: obj for obj in objects}
    for obj in objects:
        host_name = obj.get('brocade_host')
        if not host_name:
            continue
        host = by_name[host_name]
        if host.name not in surfaces:
            host.data.calc_loop_triangles()
            triangles = [tuple(t.vertices) for t in host.data.loop_triangles]
            surface = BVHTree.FromPolygons([v.co for v in host.data.vertices], triangles, all_triangles=True)
            surfaces[host.name] = surface, triangles
        surface, triangles = surfaces[host.name]
        obj.vertex_groups.clear()
        groups = {}
        for stitch in obj.data.vertices:
            anchor, _, triangle, _ = surface.find_nearest(stitch.co)
            a, b, c = [host.data.vertices[i] for i in triangles[triangle]]
            side, edge, across = b.co - a.co, c.co - a.co, anchor - a.co
            normal = side.cross(edge)
            det = normal.length_squared
            weight_b = across.cross(edge).dot(normal) / det
            weight_c = side.cross(across).dot(normal) / det
            weights = {}
            for vertex, ratio in ((a, 1 - weight_b - weight_c), (b, weight_b), (c, weight_c)):
                for group in vertex.groups:
                    joint = host.vertex_groups[group.group].name
                    weights[joint] = weights.get(joint, 0) + ratio * group.weight
            strongest = [(name, value) for name, value in sorted(weights.items(), key=lambda row: -row[1])[:4]
                         if value > .001]
            total = sum(value for _, value in strongest)
            for name, value in strongest:
                if name not in groups:
                    groups[name] = obj.vertex_groups.new(name=name)
                groups[name].add((stitch.index,), value / total, 'REPLACE')
