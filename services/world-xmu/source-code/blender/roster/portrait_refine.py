"""Final expression sculpt of the Sculta head in the Blender bind pose.

Coordinates are in the author's millimetres. A continuous displacement is
shared by the skin, the wet line, the iris and its inlays, so they still fit
when the eyes or cheeks are lifted. The strands are part of the head rig.
"""
from dataclasses import dataclass
from math import cos, exp, pi, sin

from geometry import mesh_part
from landmarks import FEMALE


@dataclass(frozen=True)
class Expression:
    jaw: float
    chin: float
    cheek: float
    orbit: float
    eye: float
    tilt: float
    smile: float
    asymmetry: float
    brow: float
    nose: float
    midface: float = 0
    parting: float = 0
    mouth_scale: float = 1


# Sculpt controls in mm, except jaw and eye aperture (relative to the study).
PROFILES = {
    "lanyu": Expression(.049, 1.9, 1.6, 2.05, 1.09, .22, 2.02, 1.24, 1.10, 1.1, 1.9, 0, 1.09),
    "qingxian": Expression(.01, .5, 3.1, .95, 1.18, .25, 2.64, -.44, 1.7, .3, 3.6, 4.18, 1.12),
    "linling": Expression(.014, 1.1, 1.65, 1.6, 1.10, .63, -.45, -.28, -.28, 1.1, 2.5),
    "lingchuan": Expression(.032, 2.15, 1.15, 2.35, 1.095, -.16, .22, .38, .58, 1.5, .8),
    "tingxue": Expression(-.016, .7, 1.53, 1.1, 1.17, .63, -.32, .22, -.8, .55, 3.9),
    "yanfei": Expression(.009, 1.5, 2.0, 1.6, 1.14, .5, 1.67, -1.26, .12, 1.16, 2.6),
    "qitang": Expression(-.018, 1.36, 2.5, 1.15, 1.18, .64, 1.7, .37, 1.84, .65, 3.2, 0, 1.04),
    "chenzhou": Expression(.027, 2.55, 1.94, 2.9, 1.04, -.5, -.35, -.25, -.22, 1.92, -.4, 0, 1.035),
    "yelan": Expression(.005, 2.0, 1.61, 1.72, 1.11, .42, -.32, .51, 1.8, 1.35, 1.5),
    "linyu": Expression(.06, 1.0, 3.1, 1.65, 1.08, -.12, 2.35, .28, 1.73, .74, 2.8, 4.5, 1.06),
    "zhiqing": Expression(.021, .08, 2.9, 1.0, 1.21, -.11, 1.73, -.31, .82, .42, 4.5, 0, 1.07),
}


def bell(t, w):
    return exp(-(t / w) ** 2)


def sat(x):
    return max(0., min(1., x))


def curve(x):
    x = sat(x)
    return x*x*(3-2*x)


def sculpt(p, x, y, z, eye, mouth, radius, female):
    # Keep the nape and the part of the forehead meeting the hairline intact.
    front = curve((12-y)/64)
    a = abs(x)
    side = -1 if x < 0 else 1
    j = bell(z-1619, 30)
    width = (1.0+p.jaw*j + .058*bell(z-1602, 15) - .029*bell(z-1625, 16))
    sx = x * (1 + (width-1)*curve((76-y)/87))
    if front == 0 or a > 82 or z > 1762:
        return sx, y, z

    e = z-eye
    u = (a-33.5)/19
    socket = bell(u, 1.16)
    brow = bell(e-18-2.7*u, 7.8)
    # Continuous upper tarsal fold and lower eyelid plane. Pull the inner
    # corner a little closer to the bridge under the upper lid.
    arch = e - 2.25*u - 8.95 + 4.2*u*u
    flatten = bell(u+.93, .25)*bell(e+1, 5.5)
    dz = (p.eye-1)*e*socket*bell(e, 12)
    dz += p.tilt*u*bell(u, 1.4)*bell(e, 14)
    dz += .79*flatten + p.brow*bell(u-.43, .55)*brow
    sx += side*front*(.72*flatten-.73*bell(u-.28,1.45)*bell(e,21))
    depth = socket * (
        -p.orbit*bell(e-8,12) + (1.22+p.orbit*.51)*brow
        + 1.38*bell(arch,3.7) - .78*bell(arch-3.1,2.2)
        + .87*bell(e+8.9-1.6*u,4.5) - .34*bell(e+14,3.9)
    )
    # Cheek pad, zygomatic ridge, a shallow submalar plane and the chin.
    depth += p.cheek*bell(a-43,20)*bell(e+25,17)
    depth -= (1.02 if female else 2.1)*bell(a-56,14)*bell(z-1639,19)
    depth += p.chin*bell(x,23)*bell(z-1598,12)
    depth += 1.3*bell(x,23)*bell(z-1621,16)
    depth -= .86*bell(x,14)*bell(z-1613,4.6)
    # Bridge, tip, nostril wings and philtrum.
    depth += p.nose*bell(x,8.3)*bell(z-1669,27)
    depth += 1.32*bell(x,7.4)*bell(z-1652,5.9)
    depth += .94*bell(a-11,4.7)*bell(z-1649,4.9)
    depth -= .84*bell(a-15.5,2.95)*bell(z-1648,4.7)
    depth += .71*bell(a-4.1,2.85)*bell(z-1636,6.1)
    depth -= .36*bell(x,2.55)*bell(z-1635,6.3)
    sx += side*front*.51*bell(a-11.9,6.8)*bell(z-1649,7.2)

    t = x/radius
    smile = p.smile + p.asymmetry*side
    dz += smile*min(1,t*t)*bell(a-radius,24)*bell(z-mouth-2.2,15)
    depth -= (1.15+.31*smile)*bell(a-radius,5.3)*bell(z-mouth-4.2,5.8)
    if smile > 1:
        depth -= .36*smile*bell(a-radius-6,4)*bell(z-mouth-6,4)
    # The centre of the face shortens as the cheeks rise. Keep the nose,
    # lips and jaw moving together, tapering the change at the ears.
    dz += p.midface * curve((eye-2-z)/51)*curve((z-1569)/40)
    dz -= .55*smile*bell(e+4,9)*socket
    sx += side*front*(.82 if female else .56)*u*bell(u,1.33)*bell(e,9)
    width = .030 if female else .042
    sx *= 1. - front*width*bell(z-1608, 34)
    depth -= (.56 if female else .46)*bell(a-12.7,4.5)*bell(z-1647,6.1)
    depth += .95*bell(x,9)*bell(z-1661,9)
    # Sharper jawline below a soft, wider cheek.
    dz -= (.67 if female else .84)*bell(z-1582,21)*bell(x,26)
    # Round out the canine fossa and lower the tall eye apertures modestly.
    dz -= (.058 if female else .013)*e*socket*bell(e, 15)
    depth += .6*bell(a-16.5, 7.2)*bell(z-1637, 8)
    # Carve the paired planes either side of the bridge down through
    # the nasolabial angle. Keep all fitted details on these same planes.
    root = bell(z-1671, 21)
    depth += (1.12 if female else 1.68)*bell(x, 8.5)*root
    depth -= (1.10 if female else 1.42)*bell(a-14, 5.6)*root
    depth -= (.63 if female else .94)*bell(a-11, 3.9)*bell(z-1649, 8.3)
    depth += .86*bell(x, 7.1)*bell(z-1651, 6.9)
    depth += (.70 if female else 1.46)*bell(a-28, 18)*bell(e-17+1.5*u, 8.4)
    depth -= (.84 if female else 1.36)*socket*bell(e-1, 11)
    # A shallow ogee from the high cheek to the tapered chin.
    depth += (1.15 if female else 1.62)*bell(a-47, 18)*bell(e+20, 16)
    depth -= (1.04 if female else 2.13)*bell(a-48, 16)*bell(z-1634, 19)
    depth += (1.12 if female else 1.67)*bell(x, 21)*bell(z-1596, 10)
    sx *= 1 - front*(.044 if female else .056)*bell(z-1609, 23)
    dz -= (.87 if female else 1.76)*bell(z-1587, 26)*bell(x, 21)
    dz += (1.12 if female else 1.64)*bell(z-1645, 36)*bell(x, 60)
    # Keep the eye line almond-shaped, with slightly raised outer corners.
    dz += (.81 if female else .48)*u*bell(u, 1.55)*bell(e, 11.4)
    dz -= (.043 if female else .051)*e*socket*bell(e, 12)
    # Broaden a smile along the lips and adjoining cheek rather than
    # stretching the corners of the lip inlay alone.
    sx *= 1 + front*(p.mouth_scale-1)*bell(z-mouth-1, 12)*bell(x, 53)
    dz -= (.63 if female else 1.16)*bell(z-mouth-1, 17)*bell(x, 27)
    dz += (2.3 if female else 1.5)*bell(z-1582, 19)*bell(x, 44)
    depth -= (.54 if female else .96)*bell(x, 12)*bell(z-1647, 5.4)
    return sx, y-front*depth, z+front*dz


def strokes(section, name, role, rows):
    """Tapered stalks with a finite wedge at the tip, in one editable mesh."""
    verts, faces = [], []
    for points in rows:
        start = len(verts)
        for i, (x,y,z,r) in enumerate(points):
            index = len(verts)
            for a in (0, 2*pi/3, 4*pi/3):
                verts.append((x + r*cos(a), y + r*sin(a), z-.46*r*cos(a)))
            if i:
                for k in range(3):
                    u, v = index+k, index+(k+1)%3
                    faces.append((u-3,v-3,v,u))
        faces.extend([(start,start+1,start+2),(index,index+2,index+1)])
    return mesh_part(section, name, verts, faces, role)


def lid_detail(parts, part, female, unit):
    # Sample the sculpted rim instead of scaling a flat eyelash fan.
    side = 1 if part.center.x > 0 else -1
    sections = {}
    for vert in part.object.data.vertices:
        point = vert.co
        sections.setdefault(round(point.x/unit, 2), []).append(point)
    keys = sorted(sections, key=abs)
    rows = []
    for i in range(9 if female else 5):
        t = i / (8 if female else 4)
        col = sections[keys[round((.354+.567*t)*(len(keys)-1))]]
        root = min(col, key=lambda v:v.y)
        length = (2.7 if female else 1.63) * (1+.65*t)
        width = (.43 if female else .27)*unit
        bend = .33 + .98*t**2
        rows.append([
            (root.x + side*unit*length*bend*u, root.y + unit*(.4-length*u),
             root.z + unit*(length*(.12*u+.78*u*u)-.09), width*(1-.94*u))
            for u in (0.,.62,1.)
        ])
    parts.append(strokes(part.section, f"lash_fringe_{'L' if side>0 else 'R'}", "Lash", rows))


def refine_portrait(character, parts):
    """Apply before the mesh reduction pass. All inlays have their own names."""
    p = PROFILES[character]
    female = character in FEMALE
    unit = .000936 if female else .001
    by_name = {part.name:part for part in parts}
    eye = by_name["sclera_l"].center.z/unit - 1.05
    lip = by_name["lip_line"]
    mouth = 1625.5 if female else 1621.5
    radius = (lip.maximum.x-lip.minimum.x)/unit*.5
    for part in tuple(parts):
        name = part.name
        if not ("Eyes" in part.section or "Face" in part.section or name.startswith("outer_eye_petal")):
            continue
        mesh = part.object.data
        for v in mesh.vertices:
            x,y,z = (a/unit for a in v.co)
            sx,sy,sz = sculpt(p,x,y,z,eye,mouth,radius,female)
            if name.startswith("tail_") and not female:
                # Reduce the heavy outer wing for the pilots.
                v0 = max(0.,abs(sx)-52.)
                sx -= (.66 if sx>0 else -.66)*v0
                sz -= .25*v0
                sy += .44
            if name.startswith("brow_"):
                # The pilot raises just one eyebrow.
                if character == "lanyu" and x < 0:
                    sz += .93*bell(abs(x)-36,15)
                if not female:
                    sz -= 1.4*bell(abs(x)-30., 24.)
                sy += .25
            elif name.startswith(("iris_", "limbus_", "pupil_", "glint_")):
                cx = 31.4 if female else 30.9
                t = 1 if x > 0 else -1
                dx = .092*(abs(sx)-cx)
                sx += t*dx
                sy += dx*(.40 if abs(x)>31 else .34)
            if name.startswith("glint"):
                sx += .32*(x - part.center.x/unit)
                sz += .29*(z - part.center.z/unit)
                sy -= .32
            elif name.startswith("upper_lid"):
                sy -= .16
            elif name in {"cupids_bow", "lower_lip", "lip_line"}:
                # Relax the Cupid's bow and round the lower lip. The small
                # separation at the centre is filled by the inner lip below.
                v0 = sat(1-(x/radius)**2)
                sz += p.parting * (.43 if name=="cupids_bow" else -.57 if name=="lower_lip" else 0) * v0
                if not female:
                    sz -= (z-mouth-1)*.06*v0
                    if name == "lower_lip":
                        sy += .16
                sy -= (.38 if female else .26)*v0
            v.co = (sx*unit,sy*unit,sz*unit)
        if mesh.has_custom_normals:
            mesh.normals_split_custom_set([(0.,0.,0.)]*len(mesh.loops))
        for f in mesh.polygons:
            f.use_smooth = True
        mesh.update()
    for side in ("l","r"):
        lid_detail(parts, by_name["upper_lid_" + side], female, unit)
    if p.parting:
        open_smile(parts, lip, p.parting, max(abs(v.co.x) for v in lip.object.data.vertices)/unit, unit)


def open_smile(parts, lip, separation, radius, unit):
    """A shallow curved inset follows the lip line, including the dimple."""
    # Keep one sample per original lip cross-section. After sculpting, the
    # points in a section may differ very slightly in x, so rounding them
    # into columns can give the smile a serrated edge.
    columns = []
    for point in sorted((v.co for v in lip.object.data.vertices), key=lambda p: p.x):
        if not columns or point.x - columns[-1][0].x > .36*unit:
            columns.append([])
        columns[-1].append(point)
    profile = [(sum(v.x for v in col)/len(col), min(v.y for v in col),
                sum(v.z for v in col)/len(col)) for col in columns]
    for name, role, far, near, offset in (
        ("mouth_gap", "Lips", -.66, .57, .13),
        ("smile_teeth", "Sclera", -.19, .405, .55),
    ):
        verts, faces = [], []
        rows = profile if name == "mouth_gap" else [p for p in profile if abs(p[0]) < radius*unit*.75]
        for x, front, z in rows:
            t = abs(x)/(radius*unit)
            f = max(.012,1-t*t)
            y = front-offset*unit
            index = len(verts)
            lo = f * separation * far
            hi = f * separation * near
            if name == "smile_teeth":
                # Taper the enamel into the corners; the lower edge follows
                # a single gentle curve, slightly shaded by the upper lip.
                lo += (.38 * (t/.75)**4 - .12) * f
            for dy, dz in ((0.,lo),(.05,hi),(.42,hi),(.42,lo)):
                verts.append((x, y+dy*unit,z+dz*unit))
            if index:
                for k in range(4):
                    a, b = index+k, index+(k+1)%4
                    faces.append((a-4,b-4,b,a))
        faces.extend([(0,1,2,3), (index,index+3,index+2,index+1)])
        parts.append(mesh_part(lip.section, name, verts, faces, role))
