"""Civilian close-up sculpt in millimetres. V4 establishes the profile and
hairstyle. Skin relief, ears and the structures below the lenses are inferred.
"""
from math import atan2, cos, sin, exp, sqrt, pi, tau
from random import Random
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from ironman_geometry import Pattern, edge, blend


def bump(x, radius):
    return exp(-(x / radius) ** 2)


# Horizontal section through the mandible, malar bones, temples and cranium.
# Keep the front continuous all the way from chin to hairline so that the
# highlights on the alae and the sides of the nose follow the cheek.
SECTIONS = (
    (1533, 13, 74, 41), (1537, 27, 86, 26), (1544, 40, 94, 5),
    (1551, 48, 96, -15), (1559, 56, 94, -33), (1567, 61, 92.8, -49),
    (1576, 65, 94, -62), (1585, 67, 95, -72), (1593, 68, 94, -78),
    (1604, 70, 94, -83), (1618, 74, 94, -88), (1631, 78, 93, -92),
    (1643, 78, 91, -96), (1654, 77, 90, -98), (1665, 76, 93, -99),
    (1675, 76, 97, -100), (1686, 77, 99, -101), (1705, 78, 97, -100),
    (1721, 77, 93, -97), (1740, 72, 82, -94), (1756, 62, 62, -83),
    (1769, 48, 41, -68), (1778, 27, 19, -48), (1783, 5, -8, -23),
)


def section(z):
    i = next(i for i, row in enumerate(SECTIONS[1:]) if row[0] >= z)
    a, b = SECTIONS[i:i+2]
    s = SECTIONS[max(0, i-1)]
    t = SECTIONS[min(len(SECTIONS)-1, i+2)]
    dz = b[0]-a[0]
    u = (z-a[0])/dz
    return tuple(blend(a[k], b[k], u*u*(3-2*u))
                 + u*(1-u)*dz*((1-u)*(b[k]-s[k])/(b[0]-s[0])
                               - u*(t[k]-a[k])/(t[0]-a[0])) for k in (1, 2, 3))


def lip_line(x):
    return 1582.0 + 1.02*bump(abs(x)-8, 6.2) + .62*(x/25)**2 + .55*sin(.112*x)


def sculpt(x, z):
    r = abs(x)
    # Under the lens the brow projects over the ocular socket. Outer temple
    # hollows, the cheek arch, and a more planar angle to the jaw.
    d = 5.4*bump(r-31, 22)*bump(z-1671+.16*(r-32), 8)
    d -= 7.6*bump(r-32, 22)*bump(z-1651, 14)
    d += 7.2*bump(r-44, 18)*bump(z-1627-.14*(r-35), 16)
    d -= 3.2*bump(r-50, 13)*bump(z-1592, 24)
    d += 3.7*bump(r-23, 19)*bump(z-1611, 19)
    d += 2.0*bump(r-52, 15)*bump(z-1575, 22)
    d -= 1.7*bump(r-58, 11)*bump(z-1668, 25)
    # Nasal root, dorsum, tip, wings and septum, all in the same mesh.
    d += (11*bump(z-1637, 35) + 9*bump(z-1625, 24))*bump(x-.6, 9.6)
    d += 12.2*bump(z-1614, 10.5)*bump(x-.2, 11.6)
    d += 10.1*bump(z-1610+.11*(r-13), 6.9)*bump(r-13, 5.3)
    d -= 2.65*bump(z-1608, 7)*bump(r-19.4, 2.0)
    d += 5.8*bump(z-1605, 5.2)*bump(r, 4.4)
    d -= 4.8*bump(z-1605-.21*(r-10), 2.6)*bump(r-10.2, 3.55)
    # Philtrum, fold from the ala to the mouth, mental crease and chin.
    d += (5.1*bump(r, 18) + 1.05*bump(r-4.4, 2.5))*bump(z-1596, 9.1)
    d -= 1.9*bump(r-(20.5 + .42*(1603-z)), 2.85)*bump(z-1597, 16)
    d -= 1.1*bump(r-25, 3.6)*bump(z-1580, 5.9)
    d += 1.9*bump(r-8, 11)*bump(z-1551, 9)
    d -= 1.0*bump(r, 16)*bump(z-1568, 4.2)
    lip = z-lip_line(x)
    taper = edge(26, 8, r)**.6
    d += 2.6*bump(r,24)*bump(z-1584,16)
    d += taper*(3.9*bump(lip-3.3, 3.2)+4.5*bump(lip+4.1, 4.1)-.91*bump(lip, .95))
    # Small, stable left/right differences remain attached under head turns.
    return d+.34*sin(.069*x+.085*z)+.18*sin(.18*x-.13*z)


def face(p):
    rings = []
    levels = [1533,1536,1540,1544,1548,1552,1556,1560,1564,1567,1570]
    levels += list(range(1572, 1592)) + list(range(1592, 1602, 2))
    levels += list(range(1602, 1618)) + list(range(1618, 1636, 2))
    levels += list(range(1636, 1696, 4)) + [1697,1706,1718,1730,1743,1756,1769,1778,1783]
    for z in levels:
        width, front, back = section(z)
        row = []
        for i in range(96):
            t = i*tau/96
            a = t-.739*sin(t)
            x = width*sin(a)
            d = .5*(front+back+(front-back)*cos(a))
            # A flatter mid-face leaves room for the zygoma and the temporal
            # hollow without making the jaw perfectly circular.
            if cos(a) > 0:
                d += cos(a)**2*sin(a)**2 * (21+18*bump(z-1565, 32))
                d += sculpt(x,z)*edge(.05,.5,cos(a))
            row.append((x,d,z))
        rings.append(row)
    p.stack("Skin", rings)
    seam = []
    for x in range(-25,26,2):
        z = lip_line(x)
        width, front, back = section(z)
        c = sqrt(1-(x/width)**2)
        d = .5*(front+back+(front-back)*c) + c*c*(1-c*c)*(21+18*bump(z-1565,32))
        seam.append((x,d+sculpt(x,z)+.29,z))
    p.wire("Brow", seam, [.11+.24*bump(x,19) for x,_,_ in seam], 5, .75)


def ear(p):
    # Closed pinna: outer curled helix, inner ridge, hollow and tragus.
    shape = [(7,-22), (11,-15), (14,-4), (15,9), (12,19), (6,26),
             (-4,30), (-14,26), (-19,18), (-19,9), (-16,-1), (-10,-16),
             (-7,-25), (-1,-29), (4,-28)]
    loops = []
    for q, height in ((.92,68),(1,79),(.965,84),(.836,86),(.70,84),(.57,80),(.34,78),(.1,77)):
        loops.append([(height-.185*d+.105*z, d*q-2, 1630+q*z) for d,z in shape])
    p.stack("Skin",loops)
    p.wire("Skin",[(82,0,1609),(83,-7,1616),(85,-11,1628),(86,-12,1636),
                   (87,-10,1642),(86,0,1648),(83,5,1647)],[.8,2.5,2.7,3.2,2.8,2,.48],7)
    p.oval("Skin",(81,7,1628),(4,4,7),10,7)
    p.oval("Lips",(80,1,1627),(1.2,4.5,6.9),10,6)


def glasses(p, rng):
    # Narrow dark-bronze aviators with a separate brow bar and curved temples.
    outline = [(10,112,1659),(14,112,1664),(24,111,1666),(39,108,1667),
               (56,101,1666),(66,94,1664),(70,90,1660),(70,90,1652),
               (68,92,1644),(64,97,1637),(58,102,1630),(51,105,1626),
               (44,108,1624),(35,111,1624),(27,113,1627),(21,114,1632),
               (16,114,1640),(12,114,1650)]
    # The lens and frame must not be coplanar. Use a shallow spherical
    # patch whose curvature is continuous across the old radial facets.
    def lens(x,z):
        return 115.7-.0054*x*x-.0038*(z-1648)**2
    outline = [(x,lens(x,z),z) for x,_,z in outline]
    rings = []
    for t,offset in ((.93,-1.3),(1,-1.1),(1,0),(.83,0),(.56,0),(.32,0),(.12,0)):
        row = []
        for x,_,z in outline:
            x,z=blend(40,x,t),blend(1648,z,t)
            row.append((x,lens(x,z)+offset,z))
        rings.append(row)
    p.stack("Lens",rings)
    p.wire("Rim",outline+[outline[0]],1.02,7)
    p.wire("Rim",[(68,92,1659),(73,80,1660),(78,54,1659),(80,20,1656),
                  (82,6,1654),(83,-6,1652),(84,-16,1644),(84,-18,1636)],
           [1.75,1.5,1.2,1.1,1.1,1.15,1.5,1.2])
    p.disc("Frame",(71,89,1659),(1,0,0),2,3,9)
    p.oval("Frame",(12,110,1649),(1.8,2.2,5.4),9,5)
    # Eyebrow volume and short individual hairs. Shape follows the brow ridge.
    def brow(x):
        z = 1670.7 + 6.0*bump(x-36,16.2)-.09*(x-26)
        width, front, back = section(z)
        c = sqrt(1-(x/width)**2)
        d = .5*(front+back+(front-back)*c)+c*c*(1-c*c)*21+sculpt(x*p.sign,z)
        return Vector((x,d+.35,z))
    p.wire("Brow",[brow(x) for x in (12,16,24,31,38,45,51,57,62)],
           [1.2,2.55,2.7,3,3.1,2.6,1.8,1.3,.25],6,.43)
    for i in range(34):
        x = 12+1.37*i + rng.uniform(-.6,.6)
        a = brow(x)
        b = brow(x+4.2)
        a.z -= rng.uniform(1.33,2.8)
        a.y += rng.uniform(.0,.49)
        b.z += rng.uniform(.4,2.75)
        b.y += rng.uniform(.3,1.15)
        p.wire("Brow",[a, a.lerp(b,.57)+Vector((.26,.45,.29)), b],[.085,.205,.048],4)


def portrait(suit):
    p = Pattern(suit, "Head")
    rng = Random(3277)
    face(p)
    p.wire("Rim",[(-12,114,1656),(-5,117,1658),(0,118,1658),
                  (5,117,1658),(12,114,1656)],1.26,7)
    p.wire("Rim",[(-18,112,1665),(-8,114,1667),(0,115,1667),
                  (8,114,1667),(18,112,1665)],1.04,7)
    hair(p,rng,undercoat(p))
    yield p
    for sign in (-1,1):
        p = Pattern(suit,"Head",sign)
        ear(p)
        glasses(p,rng)
        yield p


def hair(p,rng,roots):
    # Angular coordinates on a swept cap. Taper at both ends of each wisp.
    # This keeps the front edge uneven without a row of uniformly cut tubes.
    def line(a):
        v = abs(a)
        return .397+.085*bump(v-.48,.24)-.278*edge(.48,1.09,v) - .45*edge(1.13,1.335,v) \
            + .156*edge(1.33,1.495,v)-.87*edge(1.65,2.44,v) + .018*sin(14*a+.5)
    def scalp(a, b, lift=0):
        x = sin(a)*cos(b)
        y = cos(a)*cos(b)
        z = sin(b)
        wave = 1.85*sin(9*x-5*z+2*y)+1.3*cos(11*x+3*y)+.65*sin(19*y+8*x)
        roll = max(0,y)*max(0,z)*(.3+.7*bump(x+.177,.77))
        size = .61*wave+10.7*roll+6.5*bump(a+.19,1.2)*bump(b-1.05,.48)
        # Maintain clearance at oblique angles over the broad temples.
        temple = 7.7*bump(abs(a)-1.06,.66)*bump(b-.58,.48)
        origin = Vector((0,-7,1672))
        radius = Vector(((88+size+temple)*x-2.5*z*z,
                         (115+size+temple)*y, (117+size+temple)*z))
        direction = radius.normalized()
        # Use the outer of the two surfaces, even on the high parietal
        # ridge. Otherwise the undercoat hides half of each swept lock.
        hit = roots.ray_cast(origin,direction,160)[3]
        distance = max(radius.length,hit+1.1 if hit else 0)
        return origin + (distance+lift)*direction
    angles = [(i/52-1)*pi for i in range(104)]
    loops = []
    for v,h in ((-.021,-9),(0,-3),(.019,-.35),(.053,0),(.083,0),
                (.125,0),(.18,0),(.25,0),(.32,0),(.39,0),(.46,0),
                (.55,0),(.64,0),(.72,0),(.80,0),(.87,0),(.94,0),(.99,0)):
        loops.append([scalp(a, blend(line(a),pi/2,v), h + rng.uniform(-.48,.48)) for a in angles])
    p.stack("Hair",loops)
    # One smooth arc per lock, very compressed along its surface normal. End
    # the arc inside the cap so the loose tips cast short contact shadows.
    for j in range(114):
        a = (j/113-.5)*2.42+rng.uniform(-.018,.018)
        b = line(a)-rng.uniform(.002,.038)
        sweep = rng.uniform(.10,.33)
        end = rng.uniform(.95,1.54)
        w = rng.uniform(.12,.52) if j%3 else rng.uniform(1.4,3.8)
        lift = rng.uniform(1.5,4.2) - .75*abs(a)
        path=[]
        radii=[]
        for k in range(11):
            t = k/10
            a1 = a+(.26+sweep*t)*sin(3.62*t+.055) + .027*sin(4*t+3*a)
            phi = b+(end-b)*t**1.34
            h = -.8 + (lift+1.6)*sin(t*pi)**.53 - 5*t**4
            path.append(scalp(a1,phi,h))
            radii.append(.06+w*sin(pi*t)**.84)
        p.wire("Hair" if j%11 else "Lock", path, radii, 4, .43, (sin(a),cos(a),0))
    # Shorter, interleaved locks wrap around the crown and behind the ear.
    # Their sides overlap the undercoat. Vary the convergence, lengths and
    # thickness so the sideburn ends in a soft taper rather than a comb.
    for side in (-1,1):
        for j in range(48):
            u = (j+rng.random())/48
            a = 1.18+rng.uniform(-.14,.085)
            phi = max(line(a), -.16+1.41*u)
            w = rng.uniform(.37,2.1)
            path = []
            sweep = rng.uniform(.94,1.61)
            curl = rng.uniform(.11,.34)
            for k in range(10):
                t = k/9
                path.append(scalp(side*(a+sweep*t), phi+curl*sin(t*3.5)-.52*t,
                            (4.5-1.8*u)*sin(pi*t)**.6-1.25+1.2*sin(4*t+2*u)))
            p.wire("Hair" if j%9 else "Lock", path, [.05,w*.5,w,w,w,w,w*.8,w*.66,w*.32,.04],
                   4,.39,(side,0,0))
        for j in range(32):
            u = (j+rng.random())/32
            a = 2.0+u*1.24
            start = rng.uniform(.62,1.54)
            stop = max(line(a)+.04,start-rng.uniform(1.3,2.36))
            w = rng.uniform(.3,2.35)
            path = []
            for k in range(10):
                t = k/9
                path.append(scalp(side*(a-.47*(1-t)-.07*sin(5*t)),
                            blend(start,stop,t), 4.6*sin(pi*t)**.67-2.5+1.7*sin(6*t-4*u)))
            p.wire("Hair" if j%11 else "Lock", path, [.05,w*.3,w*.65,w,w,w,w*.81,w*.5,w*.24,.04],
                   4,.34,(0,-1,0))
        # A mat of fine hair under the temple arm fades out towards the ear.
        for j in range(24):
            u = (j+rng.random())/24
            x = side*(72.3+5.4*u)
            d = 43-24*u
            z = 1627+7.3*u+rng.uniform(-6,7)
            p.wire("Hair",[(x-side*2.7,d+4,z),(x-side*.86,d+3,z+9),
                           (x+side*1.6,d+1,1651),(x+side*3.2,d+3,1669),
                           (x+side*4.5,d-8,1692)],[.04,.78,1.35,1.64,1.45],
                   4,.57,(side,0,0))


    # Comb from the front over the crown and into the nape. Parameterising
    # by lateral angle avoids a smooth bald patch at the pole of the cap.
    for j in range(82):
        across = ((j+rng.random())/82-.5)*1.96
        start = rng.uniform(.59,1.10)
        stop = rng.uniform(2.55,3.56)
        curl = rng.uniform(.034,.13)
        lift = rng.uniform(2.35,4.7)
        width = rng.uniform(.7,2.66) if j%3 else rng.uniform(.18,.55)
        path, radii = [], []
        for k in range(14):
            t = k/13
            arc = blend(start,stop,t)
            sweep = across + curl*sin(5.1*t + across*2) - .086*sin(t*pi)
            x = sin(sweep)
            y = cos(sweep)*cos(arc)
            z = cos(sweep)*sin(arc)
            a = atan2(x,y)
            phi = atan2(z,sqrt(x*x+y*y))
            height = -2.1 + (lift+2.1)*sin(pi*t)**.62 + .62*sin(6*t+across*8)
            path.append(scalp(a,phi,height))
            radii.append(.035+width*sin(t*pi)**.8)
        p.wire("Hair" if j%11 else "Lock",path,radii,4,.38,(sin(across),.55,.75))


def hairline(a):
    """Front hairline, temples, over the ear and down to the nape."""
    t = abs(a)
    return (1716 + 6*bump(t-.52,.245) - 34*edge(.61,1.07,t)
            - 37*edge(1.02,1.21,t) + 7*edge(1.23,1.45,t)
            - 68*edge(1.57,2.42,t) + 1.6*sin(15*a)+1.1*sin(24*a))


def undercoat(p):
    # A closed undercoat follows the *actual* head sections instead of an
    # ellipsoid. Fine swept locks can part without exposing bare scalp.
    rings = []
    for v,extra in ((-.009,-1.4),(0,.95),(.018,1.7),(.067,3.6),(.12,4.3),(.17,5.1),
                    (.25,5.2),(.34,5.4),(.42,5.6),(.49,6.0),(.56,6.4),(.63,6.8),
                    (.7,7),(.78,7),(.85,7),(.91,7),(.95,7),(.985,7),(1,7)):
        row=[]
        for j in range(76):
            a=(j/38-1)*pi
            z=blend(hairline(a),1783,v)
            w,front,back=section(z)
            c=cos(a)
            d=.5*(front+back+c*(front-back))
            x=w*sin(a)
            if c>0:
                d+=c*c*(1-c*c)*(21+18*bump(z-1565,32))
                d+=sculpt(x,z)*edge(.05,.5,c)
            q=extra*(1-edge(.82,1,v))
            row.append((x+sin(a)*q,d+c*q,z+extra*edge(.15,1,v)))
        rings.append(row)
    first = len(p.faces)
    p.stack("Hair",rings)
    return BVHTree.FromPolygons(p.vertices,p.faces[first:-2])


def complexion(x,d,z,light):
    # Diffuse pigment only. Warm pinnae, nasal wings, cheeks and vermilion.
    # Pores, anisotropic stubble and moving highlights are evaluated on the GPU.
    r=abs(x)
    front=edge(18,60,d)
    cheek=bump(r-43,23)*bump(z-1616,18)
    ear_zone=edge(73,84,r)*bump(d,18)*bump(z-1633,31)
    nostril=bump(r-10.3,4.1)*bump(z-1605.8-.22*(r-10),1.6)*front
    blush=(.4*cheek+.68*bump(r,19)*bump(z-1613,12))*front + ear_zone*.85
    lid=bump(z-1650,15)*bump(r-31,21)*front
    crease=bump(r-(21+.4*(1601-z)),3.5)*bump(z-1598,13)*front
    height=z-lip_line(x)
    lip=edge(25.8,17.2,r)*edge(8.0,4.9,abs(height+.6)+.04*r)*front
    lip_dark=bump(height,1.35)*lip
    beard=(.15+.28*edge(1562,1545,z))*edge(1610,1570,z)*front
    beard+=.19*bump(z-1593+.014*x*x,6.1)*edge(28,20,r)*front
    neutral=1-.78*nostril-.37*lip_dark-.13*lid-.11*crease
    neutral*=1-beard*(1-lip)
    # Diffuse interreflection flattens deep shadows in tissue.
    base=neutral*(.14+.86*light)
    return (min(1,base*(1+.085*blush-.19*lip)+.032*(1-light)),
            base*(1-.27*blush-.44*lip),
            base*(1-.19*blush-.34*lip),1)
