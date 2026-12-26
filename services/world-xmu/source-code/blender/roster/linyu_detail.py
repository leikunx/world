"""Tailoring and small hardware for Lin Yu's Baicheng windbreaker."""

from math import cos, exp, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from refinement import colour_panel


class Surface:
    """Project relief onto the authored mesh before reducing its triangles."""

    def __init__(self, parts):
        vertices, faces = [], []
        for part in parts:
            mesh = part.object.data
            index = len(vertices)
            vertices.extend(v.co.copy() for v in mesh.vertices)
            faces.extend(tuple(index+i for i in face.vertices) for face in mesh.polygons)
        self.tree = BVHTree.FromPolygons(vertices, faces)

    def point(self, start, direction, lift=.001):
        hit, _, _, _ = self.tree.ray_cast(start, direction, .95)
        if hit is None:
            return None
        return hit - Vector(direction).normalized() * lift


def curve_paths(points, steps=4):
    points = [Vector(point) for point in points]
    for i, (a, b) in enumerate(zip(points, points[1:])):
        prior = points[max(0, i-1)]
        next_point = points[min(len(points)-1, i+2)]
        m, n = (b-prior)*.5, (next_point-a)*.5
        for j in range(steps):
            t = j/steps
            yield a*(2*t**3-3*t*t+1) + b*(-2*t**3+3*t*t) + m*(t**3-2*t*t+t) + n*(t**3-t*t)
    yield points[-1]


def relief(section, name, paths, role, count=6):
    """Aggregate fine piping or laces into one editable part."""
    vertices, faces = [], []
    for route, radius in paths:
        points = []
        for node in route:
            point = Vector(node)
            if not points or (point-points[-1]).length > .00008:
                points.append(point)
        if len(points) < 2:
            continue
        closed = len(points) > 3 and (points[0]-points[-1]).length < .00008
        if closed:
            points.pop()
        length = len(points)
        base = len(vertices)
        right = Vector((0, 1, 0))
        for j, point in enumerate(points):
            a = points[(j-1) % length] if closed else points[max(j-1, 0)]
            b = points[(j+1) % length] if closed else points[min(j+1, length-1)]
            direction = (b-a).normalized()
            right -= direction*direction.dot(right)
            if right.length < .01:
                right = direction.cross(Vector((0, 0, 1)))
            right.normalize()
            up = direction.cross(right)
            for k in range(count):
                angle = tau*k/count
                vertices.append(point + radius*(right*cos(angle)+up*sin(angle)))
        for j in range(length if closed else length-1):
            step = base+((j+1) % length)*count
            for k in range(count):
                a = base+j*count+k
                n = (k+1) % count
                b = base+j*count+n
                faces.append((a, b, step+n, step+k))
        if not closed:
            last = base+(length-1)*count
            faces.append(tuple(range(base+count-1, base-1, -1)))
            faces.append(tuple(range(last, last+count)))
    if not vertices:
        return None
    trim = mesh_part(section, name, vertices, faces, role)
    for face in trim.object.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return trim


def surface_line(surface, points, plane="front", lift=.0007, steps=4):
    axes = {
        "front": ((0, 1, 0), lambda a, b: (a, -.44, b)),
        "back": ((0, -1, 0), lambda a, b: (a, .44, b)),
        "top": ((0, 0, -1), lambda a, b: (a, b, 2.0)),
        "left": ((-1, 0, 0), lambda a, b: (.46, a, b)),
        "right": ((1, 0, 0), lambda a, b: (-.46, a, b)),
    }
    direction, start = axes[plane]
    hits = [surface.point(start(a, b), direction, lift)
            for a, b in curve_paths(points, steps)]
    # When a stroke touches a silhouette edge, keep the longest projected span.
    fragments = []
    current = []
    for hit in hits:
        if hit is None:
            if current:
                fragments.append(current)
                current = []
        else:
            current.append(hit)
    if current:
        fragments.append(current)
    return max(fragments, key=len, default=[])


def surface_piece(section, part_name, vertices, faces, finish):
    part = mesh_part(section, part_name, vertices, faces, finish)
    for face in part.object.data.polygons:
        face.use_smooth = True
    return part


def fixed_material(palette, name, role, rgba, roughness=None):
    material = palette[role].copy()
    material.name = name
    material.diffuse_color = rgba
    bsdf = material.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    if roughness is not None:
        bsdf.inputs["Roughness"].default_value = roughness
    return material


def collar():
    """Closed wind collar with the zipper tape following its curved front."""
    rings = 52
    stations = (
        (0, .066, .061), (.12, .063, .058), (.66, .054, .052),
        (.91, .052, .050), (.97, .050, .049), (1, .049, .048),
    )

    def point(t, width, depth, angle, inset=0):
        front = cos(angle)
        bottom = 1.487 + .010*(1-front)
        lip = 1.552 + .014*(1-front)
        z = bottom + (lip-bottom)*t + .0012*sin(3*angle)*t
        return ((width-inset)*sin(angle), .009-(depth-inset)*front, z)

    vertices = [point(t, width, depth, tau*i/rings, inset)
                for inset in (0, .0042) for t, width, depth in stations for i in range(rings)]
    faces = []
    count = len(vertices)//2
    for offset in (0, count):
        for row in range(len(stations)-1):
            for j in range(rings):
                a = offset+row*rings+j
                b = offset+row*rings+(j+1)%rings
                face = (a, a+rings, b+rings, b)
                faces.append(face if offset == 0 else face[::-1])
    for j in range(rings):
        following = (j+1)%rings
        top = (len(stations)-1)*rings
        faces.extend(((j,following,following+count,j+count),
                      (top+j,top+j+count,top+following+count,top+following)))
    section = ("linyu", "Clothes", "Collar")
    piece = surface_piece(section, "linyu_TorsoWindCollar", vertices, faces, "Main")
    lip = vertices[count-rings:count]
    binding = relief(section, "linyu_TorsoCollarTopstitch", ((lip+lip[:1], .00082),), "Main")

    track = []
    for station in stations:
        _, y, z = point(*station, 0)
        track.append((0, y-.00145, z))
    zipper = relief(section, "linyu_TorsoZipCollarTrack", ((track, .00162),), "Trim")
    return piece, binding, zipper


def hair_lines(parts, character, guides, radius):
    hair = Surface(parts)
    lines = []
    for plane, points in guides:
        path = surface_line(hair, points, plane, .0001, 5)
        # A groove is defined by the uninterrupted local lock.
        longest, current = [], []
        for point in path:
            if current and (point-current[-1]).length > .012:
                if len(current) > len(longest):
                    longest = current
                current = []
            current.append(point)
        longest = max(longest, current, key=len)
        if len(longest) > 4:
            lines.append((longest[1:-1], radius))
    strands = relief((character, "Head", "Fine strands"), f"{character}_HairStrandRelief", lines, "Hair")
    if strands:
        strands.object["roster_combed"] = True
    return strands


def windbreaker_folds(part):
    name = part.name
    torso = name == "linyu_torsowindbreaker"
    pants = name == "linyu_pelvisboardshort"
    if not torso and not pants and "windbreakersleeve" not in name:
        return
    sign = 1 if part.maximum.x > .2 else -1
    for vertex in part.object.data.vertices:
        p = vertex.co
        x, y, z = p
        if torso:
            drape = .0042*exp(-((z-1.083)/.045)**2)*sin(177*x+18*y+7*z)
            drape += .0033*exp(-((z-1.235+.35*abs(x))/.064)**2)*sin(79*z+43*x)
            p.y += drape*(1 if y > .009 else -1)
            p.x *= 1+.007*exp(-((z-1.152)/.16)**2)*sin(47*z)
        elif pants:
            wrinkle = .004*exp(-((z-.81)/.111)**2)*sin(66*z+35*x)
            p.y += wrinkle*(1 if y > .009 else -1)
        else:
            creases = .0043*exp(-((z-1.018)/.046)**2)*sin(132*z-52*y)
            creases += .003*exp(-((z-1.195)/.059)**2)*sin(110*z+35*y)
            p.x += sign*creases
            p.y += creases*.55*(1 if y > .006 else -1)
    part.object.data.update()


def wrist_streamers(parts):
    knot = next(part for part in parts if part.name == "linyu_forearmkitecordknot_l")
    x, y, z = knot.center
    curves = []
    for i, role in enumerate(("Accent", "Hardware", "Trim")):
        offset = (i-1)*.005
        big = (
            (x, y+offset, z),
            (x+.020+i*.003, y-.004+offset, z-.026+i*.006),
            (x+.027+i*.01, y+.004+offset, z-.053+i*.011),
            (x+.032+i*.013, y+.012+offset, z-.074+i*.012),
        )
        curves.append(relief(("linyu", "Clothes", "Kite cords"), f"linyu_ForearmKiteCord_Stream_{i}_L",
                             ((list(curve_paths(big)), .0022),), role))
    return curves


def inset_heel(part, x, y, top):
    """Fit skin inside the heel cup while keeping the exposed ankle unchanged."""
    for vertex in part.object.data.vertices:
        p = vertex.co
        cover = min(1., max(0., (top-p.z)/.056))
        p.x = x + (p.x-x)*(1-.48*cover)
        p.y = y + (p.y-y)*(1-.54*cover)
        if p.z < .133:
            p.z = .133 - (.133 - p.z) * .23
    part.object.data.update()


def fit_boots(parts):
    for part in parts:
        name = part.name
        if name.startswith("linyu_shincalf"):
            side = "L" if name.endswith("_l") else "R"
            inset_heel(part, .129 if side == "L" else -.129, -.004, .154)
            # The calf extends above the knee under the shorts, so it needs
            # the same thigh/shin blend as the trouser shell.
            part.object.name = f"linyu_ThighShinSkin_{side}"
            continue
        if not name.startswith("linyu_boot"):
            continue
        if any(tag in name for tag in ("reinforcedupper", "midsol", "anklesock", "toebumper", "lace", "quarterseam")):
            part.object["roster_material"] = "Trim"
        for vertex in part.object.data.vertices:
            p = vertex.co
            rear = min(1., max(0., (p.y+.025)/.07))
            rise = min(1., max(0., (p.z-.042)/.064))
            p.z += .019*rear*rise
            if "reinforcedupper" in name:
                p.y += .011*rear*rise
            if "anklesock" in name:
                p.z -= .026*min(1.,max(0.,(.150-p.z)/.045))
        part.object.data.update()


def prepare(parts):
    obsolete = ("linyu_torsostandcollar", "linyu_torsocollarbinding", "linyu_torsoraglanyoke",
                "linyu_torsoraglanseam", "linyu_upperarmshoulderpanel", "linyu_forearmkitecordend")
    kept = []
    for part in parts:
        if part.name.startswith(obsolete):
            bpy.data.objects.remove(part.object, do_unlink=True)
            continue
        windbreaker_folds(part)
        if part.name == "linyu_torsoelastichemming" or "sleevecuff" in part.name:
            part.object["roster_material"] = "Main"
        if part.name.startswith(("linyu_torsoziptape", "linyu_torsozipchain", "linyu_torsopocketseam")):
            part.object["roster_material"] = "Trim"
        kept.append(part)
    parts[:] = kept
    parts.extend(collar())
    parts.extend(wrist_streamers(parts))
    fit_boots(parts)

    coat = next(part for part in parts if part.name == "linyu_torsowindbreaker")
    outer = Surface((coat,))
    piping = []
    for sign in (-1, 1):
        guide = [(sign*x,z) for x,z in ((.023,1.5),(.059,1.48),(.119,1.43),(.153,1.354),(.163,1.308))]
        piping.append((surface_line(outer, guide), .00126))
    piping.append((surface_line(outer, [(-.145,1.328),(-.08,1.348),(0,1.357),(.08,1.348),(.145,1.328)],
                                "back"), .00126))
    parts.append(relief(("linyu", "Clothes", "Windbreaker"), "linyu_TorsoWindbreakerPiping", piping, "Trim"))

    hair = [part for part in parts if part.name.startswith(("linyu_hair", "swept_crown"))]
    guides = [
        ("top", [(x*.40,-.09),(x,-.048),(x*1.14,-.004),(x*.96,.044),(x*.72,.077)])
        for x in (-.062,-.05,-.037,-.025,.023,.036,.049,.060)
    ]
    guides += [
        ("back", [(x*.65,1.81),(x,1.767),(x*1.13,1.716),(x*.94,1.68),(x*.66,1.637)])
        for x in (-.055,-.036,-.017,.007,.028,.050)
    ]
    strands = hair_lines(hair, "linyu", guides, .00069)
    if strands:
        parts.append(strands)


def finish(parts, points, palette):
    foam = fixed_material(palette, "SeaShoeCream", "Trim", (.79,.80,.75,1), .57)
    thread = fixed_material(palette, "SeaZipThread", "Trim", (.76,.83,.81,1), .51)
    ankle = fixed_material(palette, "SeaSockCotton", "Trim", (.8,.83,.79,1), .80)
    sandal = fixed_material(palette, "SeaKiteOrange", "Trim", (.58,.20,.04,1), .56)
    for part in parts:
        name = part.name
        obj = part.object
        if name == "linyu_torsowindbreaker":
            colour_panel(obj, (
                ((0,.017,0),(0,1,0)), ((0,0,1.354),(0,0,1)),
                ((.143,0,1.405),(.53,0,.85)), ((-.143,0,1.405),(-.53,0,.85)),
            ), lambda p: int(p.z>1.354 if p.y>.017 else
                             (abs(p.x)-.143)*.53+(p.z-1.405)*.85>0),
                palette, ("Main", "Accent"))
        elif "upperarmwindbreakersleeve" in name:
            sign = 1 if name.endswith("_l") else -1
            x = .201*sign
            colour_panel(obj, (((x,0,1.177),(.48*sign,0,.87)),
                               ((x,-.015,0),(.81*sign,.60,0))),
                         lambda p: int((p.x-x)*sign*.48+(p.z-1.177)*.87>0
                                       and (p.x-x)*sign*.81+(p.y+.015)*.60>0),
                         palette, ("Main", "Accent"))
        elif name == "linyu_pelvisboardshort":
            colour_panel(obj, (((.119,0,.646),(-.72,0,.69)), ((-.119,0,.646),(.72,0,.69))),
                         lambda p: int(p.z < .646 + (abs(p.x)-.119)*1.043),
                         palette, ("Accent", "Underlayer"))
        elif "boot" in name and any(item in name for item in ("midsol", "toebumper", "lace", "quarterseam")):
            obj.data.materials[0] = foam
        elif "bootreinforcedupper" in name:
            colour_panel(obj, (((0,.018,0),(0,1,0)), ((0,0,.066),(0,0,1))),
                         lambda p: int(p.y>.018 or (p.y<-.085 and p.z<.066)), palette, ("Trim", "Accent"))
            obj.data.materials[0] = foam
        elif "bootanklesock" in name:
            colour_panel(obj, (((0,0,.142),(0,0,1)), ((0,0,.15),(0,0,1))),
                         lambda p: int(.142<p.z<.15), palette, ("Trim", "Main"))
            obj.data.materials[0] = ankle
        elif "piping" in name or "torsozip" in name or "torsopocketseam" in name:
            if not name.endswith("slider"):
                obj.data.materials[0] = thread
        elif "_stream_1_l" in name:
            obj.data.materials[0] = sandal
