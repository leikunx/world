"""Satin, folded paper and phoenix blossoms for the two fox riders."""

from math import cos, pi, sin, sqrt

from forms import ellipse, interpolate, ring_at, smooth_path
from hair import base, lock
from hands import hand
from portrait import Portrait


SIDES = ((-1, 'R'), (1, 'L'))

# Z, lateral half-width, front depth, rear depth, centre Y.
YANFEI_TORSO = [
    (901, 101, 67, 74, 10), (946, 151, 97, 103, 13), (1018, 145, 89, 104, 12),
    (1095, 127, 79, 92, 9), (1190, 138, 93, 98, 9), (1303, 164, 113, 116, 9),
    (1387, 177, 111, 114, 9), (1451, 187, 79, 107, 11), (1481, 167, 69, 91, 9),
    (1504, 111, 61, 65, 10), (1522, 66, 52, 55, 11), (1543, 51, 43, 45, 12),
]
QITANG_TORSO = [
    (880, 116, 91, 96, 10), (956, 140, 104, 110, 12), (1019, 133, 91, 102, 12),
    (1085, 112, 82, 89, 10), (1155, 108, 77, 80, 7), (1235, 119, 90, 82, 7),
    (1323, 143, 111, 94, 7), (1388, 149, 105, 92, 7), (1445, 163, 75, 91, 9),
    (1475, 149, 61, 72, 11), (1496, 108, 54, 54, 12), (1514, 67, 46, 46, 13),
    (1533, 47, 40, 42, 14),
]


def _front(profile, x, z):
    w, f, _, y = ring_at(z, profile)
    return y - f*sqrt(max(0, 1-(x/w)**2))


def _lapel(s, name, profile, keys, material, offset):
    rows = []
    for x1, z1, x2, z2 in smooth_path(keys, 4):
        row = []
        for q in (0, .25, .5, .75, 1):
            x, z = (1-q)*x1+q*x2, (1-q)*z1+q*z2
            row.append((x, _front(profile, x, z)-offset-2*sin(pi*q), z))
        rows.append(row)
    s.sheet(name, rows, 6, material, 78)
    s.wire(name+'_binding', [row[0] for row in rows], 2.4, 'edge', 1)


def _torso(s):
    s.section('Tailoring/Bodice')
    profile = interpolate(QITANG_TORSO if s.female else YANFEI_TORSO, 4)
    rings = []
    for z, w, f, b, y in profile:
        ring = []
        for i in range(44):
            a = 2*pi*i/44
            ring.append((w*cos(a), y + (f if i > 22 else b)*sin(a)))
        rings.append((z, ring))
    s.loft('tailored_jacket', rings, 'robe', 82)
    neck = 41 if s.female else 47
    s.spindle('neck', [(0, 13, 1483, neck+12, 53), (0, 13, 1522, neck+4, 46),
                       (0, 12, 1574, neck, 43), (0, 4, 1598, neck+2, 45),
                       (0, -3, 1630, neck+3, 42), (0, -1, 1650, neck, 40)],
              'porcelain', steps=4, count=32)
    if s.female:
        _lapel(s, 'crossed_lapel_left', profile, [(35, 1529, 45, 1528), (24, 1494, 52, 1480),
               (2, 1452, 29, 1427), (-41, 1407, -20, 1380), (-65, 1366, -54, 1359)], 'fold', 4)
        _lapel(s, 'crossed_lapel_right', profile, [(-35, 1530, -46, 1528), (-27, 1488, -56, 1477),
               (4, 1444, -28, 1421), (52, 1399, 22, 1373), (77, 1332, 54, 1311),
               (74, 1205, 57, 1195), (54, 1115, 41, 1113)], 'under', 8)
    else:
        _lapel(s, 'crossed_lapel_left', profile, [(35, 1541, 50, 1539), (27, 1492, 57, 1470),
               (3, 1441, 35, 1421), (-34, 1381, -10, 1353), (-54, 1331, -44, 1315)], 'fold', 4)
        _lapel(s, 'crossed_lapel_right', profile, [(-35, 1541, -52, 1539), (-25, 1490, -65, 1470),
               (8, 1437, -28, 1413), (61, 1385, 26, 1364), (86, 1330, 58, 1310),
               (84, 1205, 69, 1180), (65, 1122, 52, 1105)], 'under', 8)

    for sign, side in SIDES:
        path = [(sign*x, _front(profile, sign*x, z)-.9, z) for x, z in
                [(62, 1087), (79, 1168), (94, 1241), (107, 1324), (110, 1386)]]
        s.wire('tailored_body_seam_'+side, path, 2, 'fold')


def _arms(s):
    s.section('Tailoring/Set-in sleeves')
    for sign, side in SIDES:
        if s.female:
            top = [(130, 12, 1470, 28, 39), (141, 12, 1451, 49, 54),
                   (164, 9, 1429, 62, 56), (181, 7, 1374, 56, 52),
                   (193, 5, 1294, 43, 45), (211, 2, 1199, 37, 38), (216, -1, 1172, 35, 37)]
            fore = [(211, 1, 1195, 35, 37), (220, -2, 1155, 37, 38), (230, -7, 1083, 33, 34),
                    (239, -10, 1016, 27, 29), (249, -14, 949, 21, 25)]
            wrist = (249, -14, 951)
        else:
            top = [(145, 10, 1480, 29, 40), (157, 10, 1458, 53, 60),
                   (181, 9, 1432, 68, 65), (197, 8, 1377, 61, 58),
                   (216, 7, 1298, 50, 48), (232, 3, 1200, 42, 43), (236, 0, 1177, 39, 42)]
            fore = [(232, 2, 1204, 41, 43), (241, -3, 1156, 42, 44), (250, -7, 1086, 38, 40),
                    (258, -11, 1010, 31, 35), (268, -14, 952, 23, 28)]
            wrist = (268, -14, 954)
        s.spindle('upperarm_'+side, [(sign*x, y, z, w, d) for x,y,z,w,d in top],
                  'robe', count=28)
        s.spindle('forearm_'+side, [(sign*x, y, z, w, d) for x,y,z,w,d in fore],
                  'under' if s.female else 'fold', count=28)
        x, y, z = wrist
        width = 23 if s.female else 27
        s.spindle('forearm_cuff_'+side, [(sign*(x-5), y+1, z+38, width+5, width+6),
                  (sign*(x-3), y, z+30, width+7, width+8), (sign*x, y, z+1, width+4, width+6),
                  (sign*x, y, z-3, width+1, width+3)], 'fold' if s.female else 'under', count=28)
        s.spindle('forearm_cuff_binding_'+side, [(sign*x, y, z-2, width+4, width+6),
                  (sign*x, y, z+3, width+6, width+8), (sign*x, y, z+7, width+4, width+7)], 'edge')
        hand(s, 'fox_hand_'+side, (sign*x, y, z), (sign*.13, -.12, -1),
             (-sign, -.22, 0), pose='relaxed', scale=.87 if s.female else .95, side=side)


def _legs(s):
    s.section('Tailoring/Riding boots')
    if not s.female:
        s.spindle('satin_trouser_waist', [(0, 8, 871, 18, 29), (0, 8, 899, 75, 70),
                  (0, 11, 943, 123, 88), (0, 11, 981, 142, 96), (0, 10, 1053, 132, 88)],
                  'under', count=36)
    for sign, side in SIDES:
        cx = 93 if s.female else 105
        def rows(keys):
            return [(sign*(cx+dx), y, z, w, d) for dx,y,z,w,d in keys]

        s.spindle('thigh_'+side, rows([(-24, 13, 1010, 66, 86), (-11, 13, 938, 70, 81),
                  (-7, 13, 818, 64, 73), (-4, 11, 698, 56, 66), (0, 2, 554, 48, 56),
                  (0, 0, 485, 45, 51)]), 'fold' if s.female else 'under', count=28)
        calf = [(2, 14, 310, 44, 49), (1, 10, 248, 40, 48)] if s.female else [
                (2, 14, 311, 41, 48), (1, 10, 248, 35, 43)]
        s.spindle('shin_'+side, rows([(0, 0, 525, 48, 54), (1, 2, 460, 45, 51),
                  (2, 13, 385, 49, 55), *calf, (1, 8, 205, 30, 38),
                  (0, 6, 152, 27, 33)]), 'fold' if s.female else 'under', count=28)

        angle = sign * 9*pi/180
        a, b = cos(angle), sin(angle)

        def boot_ring(z, w, toe, heel, y):
            points = []
            for i in range(32):
                t = 2*pi*i/32
                u, v = w*cos(t)*(1-.14*sin(t)), (toe if i>16 else heel)*sin(t)
                points.append((sign*cx+a*u-b*v, y+b*u+a*v))
            return z, points

        s.loft('boot_sole_'+side, [boot_ring(*row) for row in [
            (0, 43, 111, 63, 0), (5, 47, 116, 66, 0), (15, 48, 116, 66, 0),
            (22, 46, 114, 65, 0),
        ]], 'groove', 52)
        cuff = 247 if s.female else 310
        boot_profile = interpolate([
            (15, 46, 114, 65, 0), (34, 46, 110, 64, 0), (49, 40, 94, 60, 0),
            (73, 36, 65, 55, 3), (109, 32, 50, 49, 4), (160, 34, 45, 48, 7),
            (212, 40, 48, 53, 8), (cuff-8, 46, 51, 59, 13),
            (cuff, 46, 51, 59, 13),
        ], 4)
        s.loft('boot_'+side, [boot_ring(*row) for row in boot_profile],
               'under' if s.female else 'fold', 78)
        s.loft('boot_top_binding_'+side, [boot_ring(*row) for row in [
            (cuff-15, 45, 51, 59, 13), (cuff-9, 49, 55, 63, 13),
            (cuff+2, 49, 55, 63, 13), (cuff+7, 46, 52, 60, 13),
        ]], 'edge', 71)
        welt = []
        for z in range(30, cuff-3, 5):
            _, toe, _, y = ring_at(z, boot_profile)
            welt.append((sign*cx+b*toe, y-a*toe, z))
        s.wire('boot_welt_'+side, welt, 1.65, 'fold' if s.female else 'edge', 1)


def _belt(s):
    s.section('Tailoring/Waist')
    keys = [(1034, 136, 102), (1043, 137, 105), (1071, 127, 101), (1101, 119, 91),
            (1112, 114, 90)] if s.female else [(1040, 144, 101), (1049, 144, 102),
            (1083, 136, 100), (1116, 135, 96), (1124, 132, 93)]
    s.loft('wrapped_waistband', [(z, ellipse(0, 9, w, d, 48))
                                for z,w,d in interpolate(keys, 4)], 'under', 75)
    for i, (z, w, d) in enumerate((keys[1], keys[-2])):
        # The overlap closes at the back, beneath the belt tie.
        s.wire('waistband_cord_'+str(i), [(w*sin(k*.125), 9-d*cos(k*.125), z+3*sin(k*.125))
                for k in range(-25, 26)], 3.1, 'edge', 1)
    z = 1071 if s.female else 1082
    s.orb('waist_clasp', (13, -91, z), (27, 13, 17), 'tool', count=24)
    s.orb('waist_clasp_inset', (13, -101, z), (17, 6, 11), 'edge')


def _skirt(s):
    s.section('Tailoring/Pleated panels')
    # The front opens for the thighs. Back panels remain divided through the hem.
    spans = [(-2.95, .25, .25, 644, 45), (-.14, 2.95, .40, 747, 68)] if s.female else [
        (-3.02, -.47, .28, 491, 54), (.39, 3.02, -.05, 576, 41),
    ]
    for side, (lo, hi, twist, hem, rise) in zip(('R', 'L'), spans):
        grid = []
        for i in range(30):
            t = i/29
            row = []
            for j in range(49):
                u = j/48
                a = lo+(hi-lo)*u+t*twist
                f = (4+9*t)*(.62*sin(14*a+2*t)+.38*cos(9*a-2*t))
                w = 117 + 91*t**.70 if s.female else 126 + 82*t**.76
                d = 91 + 75*t**.66
                # Extra lift on one panel produces the asymmetric petal-shaped edge.
                end_z = hem+rise*cos(2.2*a+.37)+38*cos(5.5*a+.6)
                row.append(((w+f)*sin(a), 10-(d+f)*cos(a)+23*t*t, 1063+(end_z-1063)*t))
            grid.append(row)
        s.sheet('skirt_panel_'+side, grid, 5, 'robe' if s.female else 'fold', 79)
        s.wire('skirt_hem_'+side, grid[-1], 2.8, 'edge', 1)
        s.wire('skirt_facing_'+side, [row[-1 if side=='R' else 0] for row in grid], 3, 'edge', 1)
    if not s.female:
        s.ribbon('front_coat_underlap', [(0,-83,1092,48,0,-5), (1,-97,1046,61,1,1),
                 (5,-110,995,73,1,-2), (9,-116,932,67,-1,-4), (6,-120,868,55,-3,-11),
                 (17,-121,811,37,-3,-20), (24,-119,785,7,-3,-6)], 'robe', 5, steps=4)


def _blossom(s, name, x, y, z, scale, material='fold'):
    s.orb(name+'_heart', (x,y,z), (7*scale, 5*scale, 7*scale), 'tool', count=16)
    for i in range(5):
        a = i*2*pi/5+.31
        radius = (18 + (5 if i == 0 else (i%2)*2))*scale
        s.sweep(f'{name}_petal_{i}', [(x, y, z),
                (x+.39*radius*cos(a-.23), y-7*scale, z+.42*radius*sin(a-.23)),
                (x+.78*radius*cos(a), y-6*scale, z+.78*radius*sin(a)),
                (x+radius*cos(a+.18), y-3*scale, z+radius*sin(a+.18))],
                5*scale, 3.6*scale, material, tip=.1, segs=16)


def _mantle(s):
    s.section('Tailoring/Satin shoulder mantle')
    grid = [smooth_path([(x, y, z) for x,y,z in row], 3) for row in [
        [(26,-39,1517), (33,-16,1534), (25,15,1540), (29,45,1530), (27,60,1514)],
        [(43,-62,1473), (50,-31,1516), (52,13,1531), (53,61,1503), (49,86,1452)],
        [(67,-88,1410), (90,-49,1499), (102,8,1520), (95,77,1487), (76,106,1393)],
        [(90,-104,1347), (126,-67,1468), (154,6,1508), (145,86,1475), (104,116,1317)],
        [(125,-101,1306), (160,-81,1409), (194,7,1472), (184,84,1437), (149,118,1257)],
        [(162,-83,1286), (201,-66,1365), (222,6,1419), (224,80,1373), (204,113,1218)],
    ]]
    grid = [smooth_path([row[i] for row in grid], 4) for i in range(len(grid[0]))]
    s.sheet('shoulder_mantle_L', grid, 8, 'under', 77)
    for name, path in [('hem', [row[-1] for row in grid]), ('front', grid[0]), ('back', grid[-1])]:
        s.wire('mantle_'+name+'_L', path, 3.8, 'edge', 1)
    s.ribbon('mantle_back_train_L', [(87,99,1400,36,1,-10), (113,126,1345,53,2,-8),
             (127,145,1245,61,8,-18), (146,157,1132,52,9,-26), (152,183,1024,33,12,-21),
             (183,197,923,7,6,-5)], 'under', 6, steps=4)
    _blossom(s, 'mantle_brooch', 119, -92, 1375, 1.25, 'edge')


def _fan(s):
    s.section('Accessories/Folded fan')
    hinge = (-121, -98, 1032)
    outer = [(-213,-137,830), (-201,-139,821), (-188,-140,816),
             (-172,-139,813), (-156,-138,817), (-144,-137,822), (-132,-135,829)]
    grid = []
    for t in (.25, .38, .55, .72, .86, 1):
        row = []
        for j, (x,y,z) in enumerate(outer):
            row.append(((1-t)*hinge[0]+t*x, (1-t)*hinge[1]+t*y-(j%2)*5*t,
                        (1-t)*hinge[2]+t*z))
        grid.append(row)
    s.sheet('folded_fan_paper', grid, 4, 'edge', 65)
    for i, p in enumerate(grid[-1]):
        s.wire('folded_fan_rib_'+str(i), [hinge, grid[0][i], p], 2.7, 'fold', 1)
    s.wire('folded_fan_tie', [(-97,-58,1068), (-106,-79,1057), (-118,-97,1044), hinge], 4.5, 'tool')
    s.orb('folded_fan_pin', hinge, (10, 7, 9), 'tool', count=16)


def _fox_mask(s):
    s.section('Accessories/Painted fox mask')
    # The wooden mask sits diagonally over the sash, facing out beside the left hip.
    transform = 'rot(0,17,18) | move(138,-77,972)'
    levels = interpolate([(-65, 4, -19, -10), (-55, 18, -26, -11), (-31, 35, -22, -7),
                          (-3, 56, -18, -1), (21, 53, -12, 4), (37, 43, -8, 6),
                          (44, 24, -3, 5)], 4)
    s.loft('fox_mask_shell', [(z, ellipse(0, (f+b)/2, w, (b-f)/2, 32))
                              for z,w,f,b in levels], 'edge', 74, transform=transform)
    for sign, side in SIDES:
        rings = [(z, ellipse(sign*x, y, w, d, 18)) for z,x,y,w,d in [
            (15, 29, -4, 21, 9), (34, 32, -3, 20, 9), (51, 39, -2, 16, 8),
            (82, 50, 3, 2, 2),
        ]]
        s.loft('fox_mask_ear_'+side, rings, 'edge', 75, transform=transform)
        points = [(sign*x,y,z) for x,y,z in [(12,-16,-8), (23,-17,2), (37,-14,8), (45,-11,13)]]
        s.section('Accessories/Painted fox mask', transform)
        s.sweep('fox_mask_eye_'+side, points, 3.8, 2.3, 'groove', tip=.12, segs=16)
        s.sweep('fox_mask_ear_inlay_'+side, [(sign*28,-12,29), (sign*37,-11,48),
                                           (sign*45,-5,75)], 5, 3.8, 'fold', tip=.14, segs=15)
        s.section('Accessories/Painted fox mask')
    s.section('Accessories/Painted fox mask', transform)
    s.orb('fox_mask_muzzle', (0,-23,-47), (12, 7, 9), 'fold')
    s.orb('fox_mask_nose', (0,-28,-44), (7, 5, 5), 'groove')
    s.section('Accessories/Painted fox mask')
    s.wire('fox_mask_cord', [(94,-48,1086), (119,-62,1074), (141,-70,1065),
                            (155,-73,1049), (151,-75,1024), (146,-73,1010)], 4.2, 'tool')


def _hair(s):
    base(s)
    s.section('Head/Individual coiffure')
    if s.female:
        for i in range(7):
            u = (i-3)*18
            lock(s, 'curl_veil_'+str(i), [(u*.58,73,1789,17,24), (u,101,1706,22,27),
                 (u*1.12,105,1614,22,29), (u*1.35+19,129,1510,21,25),
                 (u*1.22+40,133,1416,20,22), (u*.83+44,157,1336,16,24),
                 (u*.95+65,168,1261+6*i,12,12), (u+91,151,1197+9*i,1.2,1.4)],
                 mat='combed' if i in (1,5) else 'hair', ridges=1)
        for sign, side in SIDES:
            for i in range(3):
                lock(s, f'front_wave_{side}_{i}', [(sign*(13+i*11),-80,1772+i*7,15,13),
                     (sign*(25+i*13),-78,1808-i*6,20,14), (sign*(44+i*15),-9,1819-i*18,23,18),
                     (sign*(49+i*14),59,1801-i*23,18,18), (sign*(35+i*12),103,1757-i*16,16,11)],
                     axis='y', mat='hair' if i!=2 else 'combed', ridges=1)
            lock(s, 'cheek_curl_'+side, [(sign*55,-79,1760,14,15), (sign*75,-61,1723,11,11),
                 (sign*81,-35,1657,10,12), (sign*91,-46,1593,8,10),
                 (sign*99,-72,1535,9,12), (sign*86,-101,1490,5,7),
                 (sign*69,-104,1449,1,1.2)], ridges=1)
        s.orb('rolled_bun', (32,76,1800), (47,55,39), 'hair', (-13,23,17))
        s.wire('blossom_hairpin', [(-94,16,1765), (-62,17,1772), (-12,31,1785), (36,56,1790)],
               3.4, 'tool')
        s.orb('blossom_hairpin_seat', (-75, -14, 1757), (14, 31, 12), 'tool')
        _blossom(s, 'phoenix_hair_blossom', -83, -42, 1763, 1.2, 'fold')
        _blossom(s, 'phoenix_hair_bud', -99, -31, 1743, .65, 'edge')
        s.wire('phoenix_hair_bud_stem', [(-83,-42,1763), (-92,-34,1756), (-99,-31,1743)], 2.5, 'tool')
        portrait = Portrait(s)
        x, z = 56, 1682
        s.orb('outer_eye_petal_L', (x, portrait.face_y(x,z)-.28, z), (3.5,1.25,1.9), 'lip', (0,0,22))
    else:
        for i in range(7):
            x = -65+i*22
            near = (1771, 1778, 1788, 1796, 1804, 1801, 1784)[i]
            crest = (1793, 1807, 1821, 1834, 1844, 1827, 1802)[i]
            lock(s, 'swept_fan_'+str(i), [(x*.63+15,-70+abs(i-3)*4,1760+i*5,9,7),
                 (x*.89+11,-51+abs(i-3)*3,near,19,17), (x*.93+10,-11,crest,22,20),
                 (x*.78+13,58,1820-9*abs(i-3),20,20), (x*.46+15,103,1788-7*abs(i-3),16,12)],
                 axis='y', mat='combed' if i in (1,4) else 'hair', ridges=1)
        lock(s, 'swept_fringe', [(-90,-40,1718,2,2), (-82,-63,1737,10,9),
             (-64,-78,1755,15,12), (-40,-90,1775,18,13), (-10,-92,1793,19,15),
             (22,-84,1804,19,16), (49,-68,1797,17,17), (70,-39,1776,13,15),
             (81,-18,1756,8,9)], axis='x', ridges=1, steps=5)
        lock(s, 'fringe_raised_comb', [(-85,-62,1737,.9,.9), (-64,-84,1759,6.8,7),
             (-39,-99,1780,8.7,7.7), (-7,-99,1798,9.5,7.1), (23,-90,1808,9,7),
             (56,-66,1794,5.2,8), (73,-39,1776,1.2,1.5)], axis='x', mat='combed', ridges=1)
        lock(s, 'temple_swoop_R', [(-72,-49,1701,7,8), (-77,-55,1730,11,13),
             (-73,-52,1767,16,18), (-53,-63,1791,19,15), (-28,-61,1811,13,11)], ridges=1)
        lock(s, 'temple_swoop_L', [(81,-35,1714,8,9), (82,-44,1743,12,12),
             (74,-59,1779,19,18), (55,-62,1806,18,15)], ridges=1)
        s.orb('gathered_topknot', (22,102,1818), (34,36,28), 'hair', (4,-14,4))
        for i in range(4):
            k = i*11
            lock(s, 'bound_queue_'+str(i), [(26+k,103,1819,15,18), (25+k*.66,113,1743,20,20),
                 (32+k*.7,113,1648,20,19), (45+k,128,1575,16,16),
                 (47+k*1.16,143,1499,12,13), (68+k*1.12,147,1454-i*7,1.1,1.2)], ridges=1)
        s.wire('topknot_pin', [(-20,84,1816), (17,95,1824), (55,105,1830), (77,113,1834)], 4.2, 'tool')
        s.orb('topknot_pin_end', (77,113,1834), (7,6,6), 'edge', count=14)
        s.wire('ear_bell_wire_R', [(-79,-5,1664), (-84,-7,1652), (-84,-7,1640)], 2.2, 'tool')
        s.spindle('ear_bell_R', [(-84,-7,1629,7,6), (-84,-7,1633,8,7), (-84,-7,1638,5,5),
                               (-84,-7,1643,3,3)], 'edge', count=18)
        s.orb('ear_bell_clapper_R', (-84,-7,1628), (2.7,2.7,3.2), 'tool', count=12)


def dress(s):
    """Add the fox rider's body, hair and wearable accessories."""
    _torso(s)
    _arms(s)
    _legs(s)
    _belt(s)
    _skirt(s)
    if s.female:
        _fox_mask(s)
    else:
        _mantle(s)
        _fan(s)
    _hair(s)
