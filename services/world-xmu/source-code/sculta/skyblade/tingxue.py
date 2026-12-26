"""Shen Tingxue's riding clothes and stance, in millimetres before figure scaling."""

from math import cos, exp, pi, radians, sin, sqrt

from forms import ellipse, interpolate, ring_at, smooth_path


# Station height, lateral and depth centres, breadth, front depth, back depth.
BODICE = interpolate([
    (925, -15, 13, 110, 83, 87),
    (980, -16, 12, 143, 98, 107),
    (1035, -13, 9, 129, 90, 96),
    (1100, -11, 6, 108, 79, 82),
    (1167, -10, 8, 116, 82, 82),
    (1230, -6, 9, 127, 89, 88),
    (1300, -1, 8, 140, 105, 94),
    (1360, 4, 7, 150, 113, 98),
    (1412, 7, 8, 159, 100, 98),
    (1450, 8, 8, 169, 79, 91),
    (1475, 8, 9, 155, 66, 77),
    (1493, 6, 10, 117, 57, 61),
    (1508, 2, 12, 76, 49, 50),
    (1523, 0, 14, 51, 43, 42),
    (1543, -1, 16, 47, 39, 42),
], 4)


def bodice_front(x, z):
    cx, cy, width, depth, _ = ring_at(z, BODICE)
    cross_section = sqrt(max(0, 1 - ((x - cx) / width)**2))
    tailoring = 8 * exp(-((z - 1320) / 67)**2 - ((abs(x - cx) - 47) / 33)**2)
    return cy - (depth + tailoring) * cross_section


def collar_band(s, name, stations, mat, offset, thickness):
    rows = []
    for x1, z1, x2, z2 in smooth_path(stations, 5):
        row = []
        for f in (0, .25, .5, .75, 1):
            x, z = (1-f)*x1+f*x2, (1-f)*z1+f*z2
            row.append((x, bodice_front(x, z) - offset - 1.8*sin(pi*f), z))
        rows.append(row)
    s.sheet(name, rows, thickness, mat, 76)
    s.wire(name + '_piping', [row[0] for row in rows], 2.4, 'edge', 1)


def bodice(s):
    s.section('Dress/Bodice')
    rings = []
    for z, x, y, w, _, back in BODICE:
        ring = []
        for i in range(48):
            theta = 2*pi*i/48
            xx = x + w*cos(theta)
            yy = bodice_front(xx, z) if i > 24 else y + back*sin(theta)
            ring.append((xx, yy))
        rings.append((z, ring))
    s.loft('tailored_bodice', rings, 'robe', 81)
    s.spindle('neck', [
        (-1, 12, 1486, 56, 57), (-1, 15, 1507, 48, 47),
        (-2, 15, 1537, 42, 43), (-3, 11, 1571, 39, 44),
        (-3, 5, 1595, 43, 47), (-3, -3, 1618, 47, 47),
        (-3, -3, 1636, 45, 40), (-3, -1, 1650, 43, 38),
    ], 'porcelain', steps=5, count=32)

    # The narrower inner lapel continues under the crossing outer lapel.
    collar_band(s, 'inner_cross_collar', [
        (35, 1541, 45, 1540), (30, 1511, 55, 1509),
        (14, 1477, 48, 1470), (-9, 1437, 21, 1421),
        (-34, 1399, -9, 1378), (-55, 1363, -38, 1350),
        (-73, 1338, -62, 1332),
    ], 'fold', 4, 6)
    collar_band(s, 'outer_cross_collar', [
        (-36, 1541, -46, 1540), (-31, 1511, -58, 1508),
        (-17, 1477, -51, 1469), (12, 1441, -23, 1424),
        (41, 1409, 7, 1386), (64, 1376, 37, 1350),
        (76, 1335, 58, 1316), (80, 1280, 67, 1261),
        (78, 1205, 68, 1195), (70, 1116, 60, 1114),
    ], 'edge', 8, 7)
    for sign, side in ((-1, 'R'), (1, 'L')):
        for i in range(2):
            path = [(sign*x, bodice_front(sign*x, z) - 1, z) for x, z in [
                (50+13*i, 1112), (72+16*i, 1177), (95+15*i, 1264),
                (111+15*i, 1343), (116+14*i, 1391),
            ]]
            s.wire(f'bodice_seam_{side}_{i}', path, 1.8, 'fold')


# Extent from the centreline, Y and Z of the arm, depth, rise and drop of the cloth.
SLEEVE_LEFT = [
    (125, 6, 1445, 60, 40, 49), (151, 4, 1449, 69, 46, 61),
    (199, -8, 1430, 76, 53, 89), (257, -39, 1390, 83, 54, 141),
    (306, -65, 1374, 81, 48, 178), (351, -76, 1390, 75, 39, 193),
    (386, -87, 1409, 59, 32, 165), (420, -98, 1423, 41, 27, 105),
]
SLEEVE_RIGHT = [
    (116, 6, 1438, 57, 35, 52), (144, 5, 1426, 67, 40, 74),
    (185, 8, 1391, 73, 53, 101), (227, 16, 1352, 81, 66, 142),
    (270, 27, 1305, 79, 72, 168), (305, 31, 1263, 67, 64, 184),
    (341, 38, 1226, 56, 57, 153), (375, 40, 1204, 39, 45, 94),
]


def sleeve_point(station, angle, sign, amount):
    x, y, z, depth, top, drop = station
    c, v = cos(angle), sin(angle)
    drape = sin(5*angle + 1.3*amount) + .38*cos(9*angle - 2.8*amount)
    amplitude = (3 + 5*amount) * (.5 - .5*c)**.7
    # The sleeve opening lifts into the reverse side of the cuff.
    lip = amount**3 * (14*sin(angle + .46) - 11*c)
    return (sign*(x + lip), y + (depth + amplitude*drape)*v,
            z + ((top if c >= 0 else drop) + amplitude*drape)*c)


def sleeve(s, side, stations, underarm, cuff):
    sign = 1 if side == 'L' else -1
    stations = interpolate(stations, 5)
    stations = [(i/(len(stations)-1), *station) for i, station in enumerate(stations)]
    angles = [1.19 + (2*pi - .11)*i/48 for i in range(49)]
    rows = [[sleeve_point(station, a, sign, t) for a in angles] for t, *station in stations]
    s.sheet('silk_sleeve_' + side, rows, 6, 'robe', 82)
    s.wire('sleeve_lip_' + side, rows[-1], 4, 'edge', 1)
    s.wire('sleeve_facing_' + side, rows[-3], 2.2, 'fold', 1)
    s.wire('sleeve_seam_' + side, [row[0] for row in rows], 2.5, 'fold', 1)
    s.spindle('fitted_sleeve_' + side, [(sign*x, y, z, h, d) for x, y, z, h, d in underarm],
              'fold', 'x', 4, 28, 80)
    s.spindle('turned_cuff_' + side, [(sign*x, y, z, h, d) for x, y, z, h, d in cuff],
              'edge', 'x', 3, 28, 75)

    for i, trace in enumerate([
        [(.37, 4.72), (.55, 4.53), (.68, 4.45), (.81, 4.50), (.89, 4.71), (.94, 4.86)],
        [(.55, 4.68), (.66, 4.57), (.76, 4.59), (.84, 4.74), (.86, 4.88)],
    ]):
        stitches = []
        for t, a in smooth_path(trace, 4):
            x, y, z = sleeve_point(ring_at(t, stations), a, sign, t)
            stitches.append((x, y-2.9, z))
        s.wire(f'sleeve_ridge_{side}_{i}', stitches, 1.65, 'fold', 1)


def sleeves(s):
    from hands import hand

    s.section('Dress/Wind sleeves')
    sleeve(s, 'L', SLEEVE_LEFT, [
        (159, 3, 1442, 45, 46), (217, -15, 1415, 41, 42),
        (289, -58, 1388, 36, 38), (344, -74, 1394, 31, 34),
        (395, -90, 1416, 26, 27), (435, -96, 1435, 20, 23),
        (462, -95, 1444, 18, 22),
    ], [
        (426, -96, 1430, 21, 24), (432, -96, 1434, 23, 26),
        (451, -95, 1441, 22, 25), (462, -95, 1445, 18, 23),
    ])
    sleeve(s, 'R', SLEEVE_RIGHT, [
        (145, 4, 1427, 47, 48), (200, 10, 1374, 39, 44),
        (257, 24, 1309, 36, 37), (314, 34, 1253, 31, 35),
        (359, 40, 1216, 27, 29), (390, 42, 1194, 21, 23),
        (417, 43, 1177, 18, 21),
    ], [
        (385, 41, 1198, 23, 26), (391, 42, 1194, 24, 26),
        (407, 42, 1184, 22, 24), (418, 43, 1177, 18, 22),
    ])
    hand(s, 'tingxue_L', (458, -95, 1444), (1, -.18, .18), (.12, -.39, .92),
         pose='open', scale=.88, side='L')
    hand(s, 'tingxue_R', (-413, 42, 1180), (-.66, .28, -.72), (.27, -.94, -.30),
         pose='relaxed', scale=.88, side='R')


# Depth down the gown, transverse width, front and back depth, wind drift in X/Y.
DRAPE = interpolate([
    (0, 108, 81, 86, -11, 8), (.08, 132, 93, 103, -13, 10),
    (.22, 171, 125, 137, -16, 21), (.42, 197, 149, 170, -29, 41),
    (.60, 226, 171, 192, -55, 70), (.76, 249, 178, 204, -94, 91),
    (.90, 250, 146, 214, -153, 128), (1, 243, 120, 220, -203, 169),
], 6)


def cloth_point(theta, z, layer=0):
    t = (1093-z)/978
    w, front, back, x, y = ring_at(t, DRAPE)
    a = theta + .08*sin(pi*t) - .14*t
    u, v = sin(a), cos(a)
    # Irregularly spaced gathers open and flatten as the panels stream in the wake.
    folds = .50*sin(13*a + 2.7*t + .45*sin(3*a - 3*t))
    folds += .30*sin(8*a - 3.4*t + .8) + .20*cos(19*a + 7*t)
    relief = (8 + 16*t) * folds
    emerge = max(0, min(1, (1031-z)/61))
    layer_fade = emerge*emerge*(3-2*emerge)
    relief += layer * layer_fade * (1 + .14*sin(3*a + 3*t))
    depth = front if v >= 0 else back
    flare = 65 * max(0, (t-.50)/.50) * max(0, u)**2 * (.65+.35*v)
    return (x + (w + relief)*u + flare - 27*t*t*max(0, -v),
            y - (depth + relief)*v + 25*t*t*max(0, -u), z)


def panel(s, name, bounds, hem, layer, mat, columns):
    rows = []
    for i in range(35):
        t = i/34
        low, high = bounds(t)
        row = []
        for j in range(columns):
            a = low + (high-low)*j/(columns-1)
            z = 1093 + (hem(a) - 1093)*t
            row.append(cloth_point(a, z, layer))
        rows.append(row)
    s.sheet(name, rows, 4 if layer else 5, mat, 77)
    s.wire(name + '_hem', rows[-1], 2.1, 'edge', 1)
    if layer:
        s.wire(name + '_facing', [row[-1] for row in rows], 2.5, 'edge', 1)
        s.wire(name + '_facing_inset', [row[-3] for row in rows], 1.7, 'fold', 1)


def gown(s):
    def windward_hem(a):
        return 299 + 59*cos(a + .2) + 49*sin(2*a + .42) - 70*exp(-((a + 2.06)/.26)**2)

    s.section('Dress/Pleated skirts')
    panel(s, 'foundation_skirt', lambda t: (.06 + .04*t, 2*pi + .015 - .045*t),
          lambda a: 173 + 103*max(0, cos(a))**2 + 49*max(0, sin(a))
          + 25*sin(3*a + .65) + 12*sin(7*a)
          + 124*exp(-((a - 1.10)/.66)**4), 0, 'fold', 105)
    panel(s, 'windward_wrap', lambda t: (-3.18 - .05*t, .34 - .70*t**1.5),
          windward_hem, 13, 'robe', 68)
    panel(s, 'leeward_wrap', lambda t: (-.16 + .68*t**1.3, 3.03 - .02*t),
          lambda a: 338 + 44*cos(a) + 28*sin(2*a - .5)
          - 27*exp(-((a - .79)/.31)**2) - 89*exp(-((a - 2.67)/.31)**2), 16, 'robe', 64)

    # Two narrow silk panels over the main skirt. Their folds share its radial fall.
    panel(s, 'overlapping_front_tail', lambda t: (-.56 - .32*t, .47 - .83*t**1.25),
          lambda a: 551 + 88*sin(2.75*a + .29) - 37*cos(6*a), 24, 'edge', 31)
    panel(s, 'trailing_side_tail', lambda t: (2.35 - .36*t, 3.22 + .17*t),
          lambda a: 304 + 105*cos(3.1*a) + 27*sin(7*a), 27, 'edge', 29)

    # A raised stitch follows the forward hem and lifts into a pair of ridge tips.
    for i, stations in enumerate([
        [(-1.29, 31), (-1.12, 24), (-.94, 23), (-.70, 29), (-.53, 52), (-.46, 78)],
        [(-1.18, 41), (-1.04, 37), (-.88, 36), (-.72, 45), (-.61, 56), (-.56, 73)],
    ]):
        lines = [cloth_point(a, windward_hem(a)+dz, 15.1) for a, dz in smooth_path(stations, 5)]
        s.wire('swallowtail_stitch_' + str(i), lines, 1.65, 'fold', 1)


def sash(s):
    s.section('Dress/Jade sash')
    belt = [(1022, -13, 9, 134, 102), (1030, -13, 9, 137, 105),
            (1056, -12, 7, 128, 99), (1087, -12, 7, 119, 93),
            (1114, -10, 6, 116, 90), (1124, -10, 6, 114, 88)]
    s.loft('silk_sash', [(z, ellipse(x, y, w, d, 64, -5))
                         for z, x, y, w, d in interpolate(belt, 4)], 'fold', 77)
    for name, z, x, y, w, d in [('top', 1116, -10, 6, 116, 90),
                                 ('bottom', 1031, -13, 9, 137, 105)]:
        loop = [(u, v, z + 5*sin(pi*i/32))
                for i, (u, v) in enumerate(ellipse(x, y, w, d, 64, -5))]
        s.wire('sash_' + name + '_cord', loop + loop[:1], 3.6, 'edge', 1)

    # Pendant in low relief. The upturned wing tips repeat the local swallowtail ridge.
    x, y, z = 4, -101, 1074
    s.orb('jade_seat', (x, y+5, z), (29, 14, 22), 'groove', count=28)
    s.orb('jade_centre', (x, y-6, z+1), (21, 8, 16), 'edge', count=28)
    for sign, side in ((-1, 'R'), (1, 'L')):
        s.wire('ridge_filigree_' + side, [
            (x+sign*u, y+v, z+w) for u, v, w in [
                (17, -9, 0), (29, -6, -5), (45, -3, -6), (57, 0, -3),
                (69, 5, 4), (78, 10, 14), (81, 12, 23),
            ]
        ], 2.3, 'edge')
    s.wire('pendant_cord', [(7, -100, 1053), (11, -105, 1030), (7, -111, 1007),
                           (-1, -116, 990)], 2.8, 'under')
    s.orb('pendant_drop', (-1, -120, 985), (9, 5, 14), 'edge', (10, 14, -9))

    s.section('Dress/Flying ribbons')
    s.orb('back_sash_knot', (-67, 96, 1069), (42, 26, 27), 'edge', (12, -21, 27))
    s.ribbon('upper_sash_ribbon', [
        (-74, 106, 1073, 0, 2, 15), (-120, 121, 1096, 4, 3, 24),
        (-224, 102, 1154, 7, 8, 32), (-324, 145, 1139, 11, 19, 25),
        (-431, 287, 1110, 14, 23, 14), (-503, 356, 1122, 12, 18, 7),
        (-554, 394, 1156, 3, 4, 1),
    ], 'edge', 4)
    s.ribbon('lower_sash_ribbon', [
        (-71, 117, 1070, 2, 4, 12), (-127, 167, 1007, 6, 8, 20),
        (-222, 278, 945, 12, 15, 31), (-338, 345, 921, 9, 20, 33),
        (-419, 369, 901, 15, 23, 21), (-552, 396, 919, 11, 16, 17),
        (-635, 429, 936, 9, 16, 8), (-681, 478, 969, 3, 7, 0),
    ], 'fold', 5)


def boot(s, side, x, turning, leg):
    c, v = cos(radians(turning)), sin(radians(turning))

    def profile(z, w, front, rear, offset):
        points = []
        for i in range(36):
            a = 2*pi*i/36
            u, p = cos(a), sin(a)
            px = w*u*(1-.18*p) + offset
            py = (front if p < 0 else rear)*p
            points.append((x + c*px - v*py, v*px + c*py))
        return z, points

    s.loft('sole_' + side, [profile(*station) for station in [
        (0, 44, 113, 67, 0), (6, 49, 120, 71, 0), (17, 49, 120, 71, 0),
        (23, 46, 116, 68, 0),
    ]], 'under', 46)
    s.loft('boot_' + side, [profile(*station) for station in interpolate([
        (14, 47, 119, 69, 0), (28, 47, 117, 68, 0), (43, 45, 107, 64, 0),
        (60, 40, 71, 60, -2), (80, 34, 50, 53, -2), (112, 33, 41, 44, -3),
        (148, 36, 43, 47, -4), (176, 40, 48, 54, -5), (207, 45, 47, 57, -6),
        (223, 44, 45, 54, -6),
    ], 3)], 'robe', 80)
    s.loft('boot_binding_' + side, [profile(*station) for station in [
        (197, 44, 48, 57, -6), (204, 47, 49, 60, -6),
        (219, 48, 48, 59, -6), (228, 45, 45, 55, -6),
    ]], 'fold', 73)
    for i, sign in enumerate((-1, 1)):
        s.wire(f'boot_seam_{side}_{i}', [(x+c*u-v*y, v*u+c*y, z) for u, y, z in [
            (sign*19, -111, 30), (sign*23, -94, 46), (sign*22, -53, 69),
            (sign*19, -37, 102), (sign*20, -37, 149), (sign*24, -42, 203),
        ]], 2.15, 'fold')
    s.spindle('riding_trouser_' + side, leg, 'under', steps=4, count=24)


def dress(s):
    """Add the dressed body to the shared female Sculpture."""
    bodice(s)
    sleeves(s)
    gown(s)
    sash(s)
    s.section('Dress/Planted boots')
    boot(s, 'L', 122, 23, [
        (117, 0, 177, 35, 40), (117, 2, 214, 39, 44),
        (101, 21, 323, 45, 48), (94, 35, 459, 48, 51),
        (85, 42, 562, 50, 55), (74, 26, 738, 59, 63),
        (60, 15, 870, 66, 66), (50, 12, 1004, 65, 65),
    ])
    boot(s, 'R', -122, 9, [
        (-127, 0, 178, 36, 41), (-127, 1, 214, 39, 43),
        (-119, 16, 333, 46, 48), (-109, 38, 461, 49, 50),
        (-101, 39, 561, 51, 56), (-90, 23, 721, 58, 61),
        (-81, 18, 867, 64, 65), (-68, 12, 1001, 60, 62),
    ])
