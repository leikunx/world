"""Lu Chenzhou and Qi Yelan's tailored night-flight clothing."""

from math import acos, cos, exp, hypot, pi, radians, sin

from forms import TAU, ellipse, interpolate, n, ring_at, smooth_path, tup
from hair import base, lock
from hands import hand

__all__ = ['dress']

SIDES = ((-1, 'R'), (1, 'L'))


def bell(value, width):
    return exp(-(value / width) ** 2)


def collar_surface(s, name, rows, thickness, material):
    """A closed ring in section, open at either end of the neck or cuff."""
    grid = ',\n'.join('  [' + ','.join(tup(point) for point in row) + ']' for row in rows)
    s.part(name, 'sheet([\n' + grid + f'\n],t={n(thickness)},closed=true)', material, 74)


def tailored_ring(x, y, width, depth, z, angle):
    u, v = cos(angle), sin(angle)
    # Mild convexity over breastbone and shoulder blades leaves a smooth side seam.
    pleat = 3.9 * bell(z - 1170 - 26*u, 23) - 2.0 * bell(z - 1144 - 19*u, 14)
    front = depth*(1+.038*max(0, -v)*bell(z-1363, 85))
    return x + width*u, y + v*(front + pleat)


def body(s):
    s.section('Body/Neck')
    s.spindle('night_Neck', [
        (0, 12, 1479, 56, 51), (0, 10, 1522, 48, 44),
        (0, 8, 1560, 41 if s.female else 44, 41),
        (0, 10, 1607, 39 if s.female else 43, 40),
        (0, 11, 1642, 35, 33), (0, 12, 1650, 23, 25),
    ], 'porcelain', count=36)
    if s.female:
        keys = [
            (948, 0, 15, 126, 98), (979, 0, 16, 143, 103),
            (1017, 0, 14, 151, 102), (1060, 0, 10, 135, 95),
            (1105, 0, 6, 108, 82), (1160, 0, 4, 105, 77),
            (1238, 0, 4, 121, 91), (1335, 0, 4, 153, 106),
            (1407, 0, 6, 170, 98), (1454, 0, 8, 173, 80),
            (1483, 0, 11, 121, 68), (1507, 0, 10, 62, 56),
            (1524, 0, 10, 44, 44),
        ]
    else:
        keys = [
            (1000, 0, 13, 151, 97), (1017, 0, 13, 163, 109),
            (1056, 0, 11, 153, 103), (1109, 0, 9, 139, 97),
            (1178, 0, 9, 145, 100), (1260, 0, 8, 165, 111),
            (1344, 0, 6, 187, 116), (1412, 0, 7, 201, 109),
            (1457, 0, 10, 193, 94), (1481, 0, 12, 146, 77),
            (1506, 0, 11, 79, 60), (1524, 0, 10, 43, 45),
        ]
    profile = interpolate(keys, 5)
    s.section('Clothes/Torso')
    angles = [TAU*i/60 for i in range(60)]
    s.loft('night_Chest_Coat', [
        (z, [tailored_ring(x,y,w,d,z,a) for a in angles]) for z,x,y,w,d in profile
    ], 'robe', 82)

    def surface(x, z, face, offset=0):
        cx, cy, width, depth = ring_at(z, profile)
        a = acos(max(-1, min(1, (x-cx)/width))) * face
        return tailored_ring(cx, cy, width, depth, z, a)[1] + face*offset

    neck_rings = []
    for i in range(12):
        t = i/11
        ring = []
        for a in angles:
            fore = max(0, -sin(a))
            collar_dip = (6 if s.female else 17) * fore**4
            z = 1497 + (53 if s.female else 48)*t - collar_dip + 5*fore*(1-t)
            flare = 1 + .05*bell(t-.06, .18)
            width, depth = (61-16*t)*flare, (57-12*t)*flare
            ring.append((width*cos(a), 10+depth*sin(a), z))
        neck_rings.append(ring)
    collar_surface(s, 'night_Neck_MandarinCollar', neck_rings, 6, 'under')
    s.wire('night_Neck_CollarPiping', neck_rings[-1]+neck_rings[-1][:1], 2.0, 'edge', 1)
    return surface


def relief(s, surface, name, keys, material, face=-1, thickness=4.6):
    """Cloth or metal appliqué shaped against the parent garment."""
    grid = []
    path = smooth_path(keys, 5)
    for i, (x, z, wx, wz, height) in enumerate(path):
        a, b = path[max(0,i-1)], path[min(len(path)-1,i+1)]
        dx, dz = b[0]-a[0], b[1]-a[1]
        width = hypot(wx, wz)/hypot(dx, dz)
        row = []
        for q in (-1, -.73, -.36, 0, .36, .73, 1):
            u, v = x-q*dz*width, z+q*dx*width
            y = surface(u, v, face, .7 + height*(1-.66*q*q))
            row.append((u, y, v))
        grid.append(row)
    s.sheet(name, grid, thickness, material, 74)
    return grid


def from_surface(s, surface, name, points, radius, material, face=-1, offset=.6, steps=3):
    xyz = [(x, surface(x,z,face,offset), z) for x,z in smooth_path(points, steps)]
    s.wire(name, xyz, radius, material, 1)


def feather(s, surface, name, points, face, material, filigree=False):
    grid = relief(s, surface, name, points, material, face, 5.5)
    if filigree:
        def raise_stitch(point):
            x, y, z = point
            return (x, y+2.2*face, z)
        s.wire(name+'_Quill', [raise_stitch(row[3]) for row in grid], 1.65, 'edge', 1)
        for i, index in enumerate(range(4, len(grid)-3, 4)):
            ribs = [grid[index][3], grid[index+1][4],grid[index+2][5]]
            s.wire(name+'_Rib_'+str(i), [raise_stitch(p) for p in ribs], 1.08, 'edge', 1)


def short_coat(s, surface):
    s.section('Clothes/Chest')
    # An overlapping front follows the shoulder to an off-centre fastening.
    grid = relief(s, surface, 'night_Chest_Overlap', [
        (47, 1508, 7, 3, 2), (69, 1478, 16, 11, 5),
        (72, 1441, 22, 13, 7), (60, 1397, 19, 15, 6),
        (42, 1346, 16, 11, 4), (38, 1250, 11, 3, 3.8),
        (45, 1149, 11, 0, 3.1), (48, 1030, 9, .6, 2),
    ], 'fold')
    s.wire('night_Chest_OverlapPiping', [row[0] for row in grid], 2.4, 'edge', 1)
    for z in (1293, 1255, 1217, 1179):
        x = 39
        s.orb('night_Chest_Hook_'+str(z), (x,surface(x,z,-1,5),z), (10,3.2,3.4), 'tool')
    for side,tag in SIDES:
        from_surface(s, surface, 'night_Chest_Pocket_'+tag,
                     [(side*x,z) for x,z in [(55,1119),(70,1126),(90,1150),(118,1183)]],
                     2.4, 'edge')
    feather(s, surface, 'night_Chest_SilverFeather_R', [
        (-76, 1450, 2, 1, 0), (-91, 1432, 13, 10, 5),
        (-109, 1412, 16, 14, 7), (-135, 1390, 12, 13, 6),
        (-157, 1373, 7, 9, 4), (-167, 1365, .8, 1.7, .1),
    ], -1, 'tool', True)


def evening_dress(s, surface):
    s.section('Clothes/Chest')
    main = relief(s, surface, 'night_Chest_BiasPlacket', [
        (31, 1513, 9, 3, .9), (55, 1483, 17, 9, 5),
        (63, 1441, 20, 13, 7), (52, 1386, 19, 13, 7),
        (24, 1324, 18, 11, 6), (-10, 1264, 16, 12, 4),
        (-36, 1205, 11, 9, 3), (-43, 1131, 10, 5, 2),
    ], 'fold')
    s.wire('night_Chest_BiasPiping', [row[0] for row in main], 2.15, 'edge', 1)
    for i,z in enumerate((1411, 1375, 1338, 1299)):
        x = (57, 47, 30, 11)[i]
        s.orb('night_Chest_PearlClasp_'+str(i), (x,surface(x,z,-1,6),z),
              (6.2,3.0,3.15), 'tool')
    feather(s,surface, 'night_Chest_Brooch_L', [
        (111, 1437, 1.3, .7, 0), (104, 1417, 9, 5, 5),
        (91, 1397, 10, 6, 6), (88, 1371, 3, 5, 4),
        (88, 1363, .8, 1.4, .1),
    ], -1, 'tool', True)


def mantle(s, surface):
    """Layered flight feathers folded against the shoulders and upper back."""
    s.section('Clothes/Chest/Mantle')
    for side,tag in SIDES:
        for index in range(4 if not s.female else 3):
            dx = 21 * index
            reach = 16 * index
            tip = (1221+reach) if not s.female else (1322+reach)
            start = 37 + dx
            middle = 1401-reach*.68
            feather(s,surface,'night_Chest_FoldedFeather_'+str(index)+'_'+tag,[
                (side*start, 1489-reach, 7, 2, .1),
                (side*(start+11), 1457-reach, 17, 6, 7),
                (side*(start+15), middle, 19, 7, 9),
                (side*(start+20), tip+.47*(middle-tip), 14, 5, 6),
                (side*(start+23), tip, 1.2, .8, 0),
            ], 1, 'under' if index%2==0 else 'fold', index==0)


def front_peplum(s):
    s.section('Clothes/Pelvis/FrontHem')
    keys = [
        (0, 1134, 0, 6, 105, 77, -167, -13),
        (.27, 1075, 0, 7, 136, 102, -170, -9),
        (.59, 1008, -1, 8, 161, 120, -170, -9),
        (.84, 957, -2, 12, 169, 123, -164, -11),
        (1, 922, -2, 12, 166, 120, -158, -12),
    ]
    rows = []
    for t,z,x,y,w,d,first,last in interpolate(keys, 6):
        row = []
        for j in range(33):
            u = j/32
            angle = radians(first+(last-first)*u)
            depth = d + 3*sin(5*pi*u+.62*t)*sin(pi*u)*sin(pi*t)
            hem = t**4*(46*abs(2*u-1)**2 - 24*sin(pi*u) - 13*(.5-u))
            row.append((x+w*cos(angle), y+depth*sin(angle), z+hem))
        rows.append(row)
    s.sheet('night_Pelvis_FrontHem', rows, 4.7, 'fold', 75)
    s.wire('night_Pelvis_FrontHemPiping', rows[-1], 2.0, 'edge', 1)


def swallow_tails(s):
    s.section('Clothes/Pelvis/Swallowtails')
    # The fronts end high at the hip. Both long points are on the posterior side.
    for side,tag in SIDES:
        keys = [
            (0, 1119,   1,   9, 109, 84, -63, 95,   0),
            (.19, 1069, 4,  11, 134, 93, -60, 95,  13),
            (.41, 989,  6,  22, 155, 106,-45, 92,  37),
            (.62, 882,  8,  44, 157, 110, 15, 88,  44),
            (.82, 750, 13,  68, 155, 115, 41, 81,  37),
            (1, 643 if side < 0 else 688, 13, 94, 158, 120, 65, 82, 12),
        ]
        rows = []
        for t,z,cx,cy,w,d,start,end,hem in interpolate(keys, 5):
            row = []
            for i in range(23):
                u = i/22
                a = radians(start+(end-start)*u)
                fold = min(1,6*(1-t)**2) * min(1,t*6) * (3.5*sin(5*pi*u+.7*t)+1.4*sin(9*pi*u))
                h = z + hem*(u-.5) + 16*t**5*(2*u-1)**2
                row.append((side*(cx+(w+fold)*cos(a)), cy+(d+fold)*sin(a), h))
            rows.append(row)
        s.sheet('night_Thigh_Swallowtail_'+tag, rows, 4.3, 'under', 75)
        s.wire('night_Thigh_SwallowtailPiping_'+tag, [row[0] for row in rows],
               2.1, 'edge', 1)


def arms(s):
    woman = s.female
    for side,tag in SIDES:
        shoulder, elbow, wrist = (161,224,259) if woman else (180,259,310)
        elbow_z, wrist_z = (1230,1018) if woman else (1225,1015)
        sleeve = 'fold' if woman else 'robe'
        s.section('Clothes/UpperArm_'+tag)
        s.spindle('night_UpperArm_Sleeve_'+tag, [
            (side*(elbow+.9), 0, elbow_z-8, 36 if woman else 42, 38 if woman else 46),
            (side*elbow, 0, elbow_z, 37 if woman else 44, 40 if woman else 47),
            (side*(elbow-8), 2, elbow_z+39, 41 if woman else 50, 44 if woman else 51),
            (side*(shoulder+30), 5, 1374, 46 if woman else 55, 48 if woman else 55),
            (side*(shoulder+9), 7, 1424, 49 if woman else 60, 50 if woman else 64),
            (side*(shoulder-12), 8, 1463, 42 if woman else 51, 43 if woman else 51),
            (side*(shoulder-34), 9, 1483, 24 if woman else 28, 31 if woman else 38),
        ], sleeve, count=40)

        s.section('Clothes/Forearm_'+tag)
        keys = [
            (side*wrist, -4, wrist_z, 25 if woman else 27, 18 if woman else 20),
            (side*(wrist-5), -3, wrist_z+36, 26 if woman else 31, 22 if woman else 26),
            (side*(wrist-14), -1, wrist_z+96, 32 if woman else 37, 32 if woman else 39),
            (side*(elbow+15), 0, elbow_z-55, 35 if woman else 40, 39 if woman else 44),
            (side*(elbow+2), 0, elbow_z-13, 36 if woman else 43, 39 if woman else 46),
            (side*(elbow-1), 0, elbow_z+4, 35 if woman else 41, 39 if woman else 45),
        ]
        s.spindle('night_Forearm_Sleeve_'+tag, keys, sleeve, count=40)
        cuff = []
        forearm = interpolate([(z,x,y,w,d) for x,y,z,w,d in keys], 5)
        for off,expand in [(-4,1),(0,3.9),(11,4),(20,4.3),(31,4.3),(39,2.7),(43,1.2)]:
            z = wrist_z+off
            x,y,w,d = ring_at(z, forearm)
            cuff.append([(xx,yy,z+3*(yy-y)/d) for xx,yy in ellipse(x,y,w+expand,d+expand,40)])
        collar_surface(s, 'night_Forearm_Cuff_'+tag, cuff, 4.8, 'under')
        s.wire('night_Forearm_CuffPiping_'+tag,cuff[-2]+cuff[-2][:1],1.8,'edge',1)
        s.section('Body/Hand_'+tag)
        hand(s, 'night_Hand_'+tag, (side*wrist,-4,wrist_z-4), (side*.11,-.09,-.99),
             (-side*.88,-.45,0), scale=.9 if woman else 1, side=tag)


def lower_body(s):
    woman = s.female
    s.section('Clothes/Pelvis')
    s.spindle('night_Pelvis_Trousers', [
        (0, 14, 897, 28, 31), (0, 14, 913, 56, 56),
        (0, 13, 942, 108 if woman else 116, 82),
        (0, 13, 976, 143 if woman else 150, 93),
        (0, 11, 1033, 141 if woman else 149, 93),
        (0, 11, 1062, 130 if woman else 139, 88),
    ], 'under', count=44)
    for side,tag in SIDES:
        hip, knee, ankle = (75,93,100) if woman else (82,102,109)
        knee_y, knee_z = (-1,521) if woman else (0,522)
        ankle_y, ankle_z = (3,131) if woman else (7,128)
        turn = side*(12 if woman else 15)
        s.section('Clothes/Thigh_'+tag)
        keys = [
            (side*knee, knee_y, knee_z-9, 45 if woman else 52, 53 if woman else 59),
            (side*knee, knee_y, knee_z+8, 46 if woman else 53, 52 if woman else 61),
            (side*(knee-3), 2, 568, 48 if woman else 55, 55 if woman else 59),
            (side*(hip+12), 7, 651, 55 if woman else 62, 62 if woman else 69),
            (side*(hip+8), 12, 767, 61 if woman else 72, 72 if woman else 79),
            (side*hip, 12, 899, 70 if woman else 80, 82 if woman else 90),
            (side*hip, 11, 1018, 69 if woman else 72, 83 if woman else 88),
        ]
        s.spindle('night_Thigh_Trousers_'+tag, keys, 'under', count=40)
        s.section('Clothes/Shin_'+tag)
        shank = [
            (side*ankle, ankle_y, ankle_z-9, 36 if woman else 43, 45 if woman else 51),
            (side*ankle, ankle_y, ankle_z+12, 35 if woman else 42, 45 if woman else 51),
            (side*(ankle-1), 9, 194, 39 if woman else 46, 46 if woman else 53),
            (side*(knee+3), 7, 288, 45 if woman else 51, 52 if woman else 58),
            (side*(knee+2), 4, 374, 47 if woman else 54, 52 if woman else 62),
            (side*knee, knee_y, 461, 44 if woman else 53, 51 if woman else 59),
            (side*knee, knee_y, knee_z-14, 47 if woman else 54, 55 if woman else 61),
            (side*knee, knee_y, knee_z+4, 43 if woman else 49, 50 if woman else 56),
        ]
        s.spindle('night_Shin_TallBoot_'+tag, shank, 'fold', count=40)
        shank_profile = interpolate([(z,x,y,w,d) for x,y,z,w,d in shank], 5)
        band = []
        for z,expand in [(408,1),(413,4),(431,4),(437,3.5),(442,1.4)]:
            x,y,w,d = ring_at(z, shank_profile)
            band.append([(xx,yy,z+side*.11*(xx-x)) for xx,yy in ellipse(x,y,w+expand,d+expand,40)])
        collar_surface(s, 'night_Shin_BootBinding_'+tag, band, 4.1, 'under')
        s.wire('night_Shin_BootPiping_'+tag, band[-2]+band[-2][:1], 1.75, 'edge', 1)
        s.section('Clothes/Boot_'+tag)
        foot = [
            (side*ankle, -27, 0, 49 if woman else 52, 89 if woman else 95, turn),
            (side*ankle, -28, 9, 50 if woman else 54, 90 if woman else 97, turn),
            (side*ankle, -28, 18, 50 if woman else 54, 90 if woman else 97, turn),
            (side*ankle, -28, 27, 48 if woman else 52, 87 if woman else 94, turn),
            (side*ankle, -27, 45, 47 if woman else 50, 84 if woman else 89, turn),
            (side*ankle, -20, 70, 45 if woman else 48, 72 if woman else 77, turn),
            (side*ankle, -4, 94, 41 if woman else 45, 57 if woman else 61, turn*.78),
            (side*ankle, ankle_y, 117, 38 if woman else 44, 48 if woman else 53, turn*.34),
            (side*ankle, ankle_y, ankle_z+3, 37 if woman else 43, 46 if woman else 52, turn*.11),
        ]
        s.spindle('night_Boot_Sole_'+tag, foot[:4], 'groove', count=48)
        x,y,z,w,d,a = foot[2]
        vamp = [(x,y,z,w-3,d-3,a), *foot[3:]]
        s.spindle('night_Boot_Vamp_'+tag, vamp, 'fold', count=48)
        rim = [(xx, yy, z+3) for xx, yy in ellipse(x,y,w,d,48,a)]
        s.wire('night_Boot_Welt_'+tag, rim+rim[:1], 1.75, 'edge', 1)


def chenzhou_hair(s):
    base(s)
    s.section('Head/Hair/CombedTop')
    for i,x in enumerate((-62,-43,-24,-4,16,36,55,67)):
        flank = abs(x)/67
        lock(s,'night_Head_SlickedLock_'+str(i), [
            (x-9, -94+32*flank, 1753-24*flank, 3.4, 3.1, -22),
            (x-10,-67+17*flank, 1787-32*flank, 15, 12, -18),
            (x-2,-33, 1810-29*flank, 18, 14, 13),
            (x+10,14,1817-32*flank, 17, 13, 15),
            (x+13,53,1805-31*flank, 17, 13, 19),
            (x+11,84,1780-28*flank, 13, 11, 18),
            (x+6,106,1744-22*flank, 7.7, 9, 17),
            (x+3,117-8*flank,1714-11*flank, .8, .7, 0),
        ],'y','combed' if i in (1,3,6) else 'hair',1)
    for side,tag in SIDES:
        for i in range(3):
            z = 1743-16*i
            lock(s,'night_Head_TaperedSide_'+str(i)+'_'+tag, [
                (side*(77+i), -50+10*i, z+17, 5.5, 7.1, 2*side),
                (side*(82+2*i), -22+10*i, z+3, 9.2, 12, 12*side),
                (side*(86-1.2*i), 13, z-1, 10.1, 12, 15*side),
                (side*(82-2*i), 50, z-5, 10.0, 12, 18*side),
                (side*(65-4*i), 90, z-7, 8, 10, 17*side),
                (side*(41-5*i), 108, z-18, .8, .7, 8*side),
            ],'y','hair',1)
    s.sweep('night_Head_Forelock',[
        (-45,-55,1777),(-58,-96,1808),(-14,-85,1844),(22,-22,1830)
    ],6.3,4.9,'combed',.12)
    s.sweep('night_Head_ForelockGlint',[
        (-53,-67,1788),(-52,-99,1820),(-12,-72,1848),(15,-37,1835)
    ],2.7,2.3,'combed',.12)


def yelan_hair(s):
    base(s)
    s.section('Head/Hair/SidePart')
    for i in range(4):
        z = 1749 + 9*i
        lock(s,'night_Head_SweptFront_'+str(i)+'_R', [
            (43-2*i,-63+6*i,z+14,9,8,18),
            (29-3*i,-85+5*i,z+23,15,13,22),
            (6-4*i,-102+6*i,z+12,18,12,15),
            (-23-3*i,-101+6*i,z-3,17,12,5),
            (-51-3*i,-82+3*i,z-20,17,12,-13),
            (-70-3*i,-57+4*i,z-37,12,12,-21),
            (-82-2*i,-22+5*i,z-50,3.2,5,-19),
        ],'x','hair' if i != 2 else 'combed',1)
    for i in range(3):
        x = 49 + 8*i
        lock(s,'night_Head_TuckedSide_'+str(i)+'_L', [
            (x-8, -69+i*11, 1769-10*i, 8, 10, 10),
            (x, -46+i*9, 1791-15*i, 13, 13, 17),
            (x+5, -9, 1801-20*i, 14, 12, 22),
            (x+8, 31, 1785-21*i, 14, 15, 24),
            (x+5, 66, 1758-21*i, 11, 12, 26),
            (x-7, 98, 1726-18*i, 7.5, 9, 25),
            (x-20,113, 1698-16*i, 2.7, 3.4, 23),
        ],'y','hair',1)
    s.sweep('night_Head_PartingGlint',[(35,-88,1776),(53,-64,1814),
                                        (49,-9,1819),(53,24,1807)],2.5,1.85,'combed',.12)
    s.section('Head/Hair/LongLocks')
    for i,x in enumerate((-75,-59,-40,-19,3,25,46,65,77)):
        center = abs(x)/77
        end = min(1354, 1278 + 74*center + (i%3)*9)
        lock(s,'night_Head_LongLock_'+str(i), [
            (x*.74,101-30*center,1769-18*center,16,16,9),
            (x*.96,119-23*center,1732-15*center,19,17,5),
            (x*1.14,136-30*center,1665,19,18,2),
            (x*1.13-2,115 + 13*(1-center),1607,18,16,-2),
            (x*1.10-10,130+17*(1-center),1548,18,15,-3),
            (x*1.06-21,144+14*(1-center),1469,16,12,-6),
            (x*.98-37,156+13*(1-center),1396,13,10,-10),
            (x*.85-55,164+12*(1-center),end+36,7.5,6,-18),
            (x*.78-62,164+13*(1-center),end,.7,.5,-19),
        ],'z','hair' if i not in (2,6) else 'combed',1,5)
    lock(s,'night_Head_FaceFrame_R', [
        (-71,-43,1731,10,11,-14), (-81,-38,1694,11,11,-14),
        (-88,-32,1645,10,10,-10), (-91,-30,1600,9,8,-9),
        (-88,-29,1564,7,6,-8), (-81,-25,1532,4,3,-8),
        (-72,-24,1511,.5,.6,-7),
    ],'z','hair',1)
    s.sweep('night_Head_SlimFrontStrand_R',[
        (-80,-46,1717),(-98,-61,1668),(-101,-45,1598),(-84,-36,1551)
    ],2.8,2.2,'combed',.17)

    s.section('Head/Jewellery')
    s.orb('night_Head_EarringStud_L',(83,-7,1657),(5,4.5,6.0),'tool')
    s.wire('night_Head_EarringHook_L',[(83,-8,1658),(86,-9,1652),
                                      (91,-11,1645),(94,-11,1637)],1.55,'edge',3)
    s.spindle('night_Head_EarringPendant_L',[
        (100,-8,1572,.9,1.2), (101,-9,1581,4.4,2.5),
        (99,-10,1595,7.1,4.0), (96,-11,1613,6.5,3.6),
        (94,-11,1630,4.5,3.0), (94,-11,1640,1.7,1.7),
    ], 'tool', count=22)
    s.orb('night_Head_EarringStone_L',(99,-13,1595),(3.7,2.0,8.2),'edge')


def dress(s):
    """Build the clothing and hair in rest pose around the common portrait."""
    if s.name not in ('chenzhou','yelan'):
        raise ValueError('Unknown night-flight character '+s.name)
    surface = body(s)
    arms(s)
    lower_body(s)
    if s.female:
        evening_dress(s,surface)
        swallow_tails(s)
        front_peplum(s)
        yelan_hair(s)
    else:
        short_coat(s,surface)
        chenzhou_hair(s)
    mantle(s,surface)
