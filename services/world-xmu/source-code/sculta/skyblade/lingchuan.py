"""Xie Lingchuan's wind-shaped court robe, narrow sleeves and riding boots."""

from math import cos, exp, pi, radians, sin, sqrt

from forms import TAU, interpolate, n, ring_at, smooth_path, tup
from hands import hand


def bell(value, width):
    return exp(-(value / width) ** 2)


def direction(vector):
    length = sqrt(sum(value * value for value in vector))
    return tuple(value / length for value in vector)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0])


def along(point, axis, distance):
    return tuple(value + distance * step for value, step in zip(point, axis))


def textile_roll(s, name, grid, thickness, material):
    """Seal both faces and the edge of an open-ended garment tube."""
    rows = ',\n'.join('  [' + ','.join(tup(pt) for pt in row) + ']' for row in grid)
    s.part(name, 'sheet([\n' + rows + f'\n],t={n(thickness)},closed=true)', material, 84)


BODY = interpolate([
    (1019, 11, 17, 118, 87), (1036, 10, 17, 139, 102),
    (1053, 8, 15, 138, 101), (1102, 2, 13, 128, 99),
    (1164, -2, 11, 136, 102), (1244, -4, 7, 161, 108),
    (1342, -4, 6, 182, 118), (1414, -2, 8, 200, 115),
    (1454, 0, 12, 207, 96), (1475, 1, 14, 178, 84),
    (1490, 2, 15, 128, 76), (1502, 2, 15, 92, 64),
    (1515, 2, 14, 56, 49), (1523, 2, 12, 40, 42),
], 4)


def bodice_depth(x, z, sine, depth):
    # Local compression around the belt and a continuous breast and shoulder plane.
    wrinkle = 3.3 * bell(z - 1158 + .33*x, 25) - 2.7 * bell(z - 1140 + .32*x, 12)
    wrinkle += 2.6 * bell(z - 1295 - .53*x, 22) - 2.9 * bell(z - 1282 - .52*x, 9)
    wrinkle += 3.9 * bell(z - 1404 + .071*abs(x), 35)
    wrinkle += (4.9*bell(z - 1125 + .13*x, 13) -
                2.8*bell(z - 1138 + .13*x, 13))*bell(x+37, 96)
    back = 1.9 * bell(x, 46) * bell(z - 1375, 135)
    return sine * (depth + (wrinkle if sine < 0 else back))


def front(x, z, offset=0):
    cx, cy, width, depth = ring_at(z, BODY)
    side = -sqrt(max(.002, 1 - ((x-cx)/width)**2))
    return cy + bodice_depth(x, z, side, depth) - offset


def upper_robe(s):
    s.section('Body/Neck')
    s.spindle('ling_neck', [
        (3, 12, 1459, 62, 56), (2, 10, 1490, 54, 52),
        (2, 8, 1529, 47, 44), (1, 7, 1554, 44, 40),
        (0, 9, 1587, 44, 43), (0, 10, 1622, 42, 43),
        (0, 11, 1641, 37, 37), (0, 12, 1650, 25, 26),
    ], 'porcelain', count=36)

    s.section('Clothes/Bodice')
    rings = []
    for z, cx, cy, width, depth in BODY:
        ring = []
        for i in range(64):
            a = TAU * i / 64
            x = cx + width * cos(a)
            ring.append((x, cy + bodice_depth(x, z, sin(a), depth)))
        rings.append((z, ring))
    s.loft('ling_bodice', rings, 'robe', 83)

    inner = []
    for k in range(9):
        t = k / 8
        pts = []
        for i in range(56):
            a = TAU * i / 56
            fore = max(0, -sin(a)) ** 2
            w, d = 60 - 11*t, 56 - 7*t
            z = 1492 + 43*t - fore*(17 + 9*t)
            pts.append((2 + w*cos(a), 10 + d*sin(a), z))
        inner.append(pts)
    textile_roll(s, 'ling_standing_collar', inner, 4.5, 'under')
    s.wire('ling_standing_collar_binding', inner[-1] + inner[-1][:1], 2.2, 'edge', 1)

    lapels = [
        ('underlap', 'edge', [
            (-51, 1509, 10, 5), (-61, 1483, 13, 9), (-49, 1450, 16, 12),
            (-23, 1412, 17, 13), (8, 1378, 17, 14), (30, 1350, 13, 13),
        ]),
        ('overlap', 'fold', [
            (48, 1511, 10, 4), (68, 1482, 18, 10), (55, 1448, 21, 14),
            (30, 1410, 22, 16), (-8, 1371, 23, 16), (-43, 1333, 22, 15),
            (-79, 1293, 22, 13), (-112, 1250, 18, 11), (-127, 1216, 10, 7),
            (-128, 1187, 5, 1),
        ]),
    ]
    for name, material, keys in lapels:
        grid = []
        path = smooth_path(keys, 5)
        for i, (x, z, wx, wz) in enumerate(path):
            row = []
            for q in (-1, -.82, -.52, 0, .52, .82, 1):
                u, v = x+q*wx, z+q*wz
                height = (8 if name == 'overlap' else 5) * sin(pi * i/(len(path)-1))**.6
                row.append((u, front(u, v, 1.5 + height*(1-.47*q*q)), v))
            grid.append(row)
        s.sheet('ling_'+name, grid, 4.7, material, 81)
        if name == 'overlap':
            for q, suffix in ((1, 'binding'), (5, 'topstitch')):
                s.wire('ling_lapel_'+suffix, [row[q] for row in grid],
                       2.25 if q == 1 else 1.05, 'edge', 1)

    crest = [(54, 1353), (77, 1353), (94, 1356), (103, 1363), (100, 1372),
             (92, 1374), (86, 1372), (84, 1367), (89, 1364), (95, 1366)]
    tail = [(101, 1354), (116, 1352), (128, 1355), (133, 1363),
            (129, 1369), (122, 1369), (118, 1365)]
    for i, path in enumerate((crest, tail)):
        xyz = [(x, front(x, z, .6), z) for x, z in path]
        s.wire('ling_cloud_stitch_'+str(i), xyz, 1.65, 'fold', 2)


RIGHT_WRIST = (-306, -182, 1276)
RIGHT_FINGERS = (.23, -.49, .84)
RIGHT_PALM = (.8, -.6, -.16)
LEFT_WRIST = (155, 201, 1114)
LEFT_FINGERS = (-.83, -.04, -.556)
LEFT_PALM = (-.14, -.93, .45)


def sleeve_stations(keys):
    """Uniform cubic spline through sleeve controls, with explicit end tangents."""
    before = tuple(2*x-y for x, y in zip(keys[0], keys[1]))
    after = tuple(2*y-x for x, y in zip(keys[-2], keys[-1]))
    guide = [before, *keys, after]
    stations = []
    for i in range(len(keys)-1):
        for j in range(6):
            t = j/6
            weights = ((1-t)**3, 4-6*t*t+3*t**3, 1+3*t+3*t*t-3*t**3, t**3)
            stations.append(tuple(sum(w*v for w, v in zip(weights, values))/6
                                  for values in zip(*guide[i:i+4])))
    return stations + [keys[-1]]


def sleeves(s):
    plans = [
        ('right', 'R', RIGHT_WRIST, RIGHT_FINGERS, RIGHT_PALM, 'sword', [
            (-133, 8, 1451, 21, 28), (-180, 7, 1424, 57, 60),
            (-215, 1, 1372, 61, 61), (-246, -8, 1311, 54, 55),
            (-266, -16, 1235, 46, 43), (-279, -44, 1190, 33, 29),
            (-292, -87, 1183, 31, 26), (-303, -132, 1216, 34, 30),
            (-312, -159, 1244, 32, 28), (-310, -174, 1263, 28, 22),
        ]),
        ('left', 'L', LEFT_WRIST, LEFT_FINGERS, LEFT_PALM, 'relaxed', [
            (131, 10, 1448, 21, 28), (180, 27, 1418, 56, 59),
            (219, 48, 1368, 60, 60), (247, 75, 1312, 53, 52),
            (255, 111, 1250, 46, 46), (240, 154, 1196, 39, 42),
            (212, 189, 1161, 35, 35), (180, 202, 1131, 30, 25),
        ]),
    ]
    for name, side, wrist, finger_axis, palm_normal, pose, keys in plans:
        s.section('Clothes/Sleeves/'+name.title())
        forward = direction(finger_axis)
        horizontal = direction(cross(palm_normal, forward))
        stations = sleeve_stations(keys + [
            (*along(wrist, forward, -6), 28, 20), (*along(wrist, forward, -1), 27, 19),
        ])
        rows = []
        frames = []
        for i, (*xyz, width, depth) in enumerate(stations):
            source, target = stations[max(0, i-1)], stations[min(len(stations)-1, i+1)]
            tangent = direction(tuple(b-a for a, b in zip(source[:3], target[:3])))
            projection = sum(a*b for a, b in zip(horizontal, tangent))
            lateral = direction(along(horizontal, tangent, -projection))
            vertical = cross(tangent, lateral)
            roll = []
            for j in range(44):
                angle = TAU*j/44
                t = i/(len(stations)-1)
                bunch = bell(t-.46, .19) + .27*bell(t-.16, .12)
                crease = bunch * (1.85*sin(9*pi*t + 1.75*sin(angle)) + .85*cos(5*angle+12*t))
                roll.append(along(along(xyz, lateral, (width+crease)*cos(angle)),
                                  vertical, (depth+crease)*sin(angle)))
            rows.append(roll)
            frames.append(xyz)
        textile_roll(s, 'ling_'+name+'_sleeve', rows, 5.5, 'robe')
        tail = [0]
        for a, b in zip(frames[:0:-1], frames[-2::-1]):
            tail.append(tail[-1]+sqrt(sum((u-v)**2 for u,v in zip(a,b))))
        cuff = []
        for distance, center, roll in zip(reversed(tail), frames, rows):
            if distance < 42:
                lip = 1.65 + 1.6*bell(distance-2, 4) + 1.35*bell(distance-33, 4)
                cuff.append([along(point, direction(tuple(a-b for a,b in zip(point,center))), lip)
                             for point in roll])
        textile_roll(s, 'ling_'+name+'_cuff', cuff, 4.3, 'fold')
        for k in (2, len(cuff)-3):
            edge = cuff[k]
            s.wire('ling_'+name+'_cuff_edge_'+str(k), edge+edge[:1], 1.75, 'edge', 1)

        # The cuff shell laps the proximal wrist, whose skin begins 9 mm inside it.
        s.section('Body/Hands/'+name.title())
        hand(s, 'ling_'+name+'_hand', wrist, finger_axis, palm_normal,
             pose=pose, scale=.98, side=side)


def leg_form(clearance):
    bounds = []
    for sign in (-1, 1):
        boots = [tuple(row[:5]) for row in boot_stations(sign) if row[0] < 427]
        leg = [(z, x, y, w, d) for x, y, z, w, d in trouser_stations(sign) if z > 427]
        bounds.append(interpolate(boots[::4]+leg, 3))
    return bounds, clearance


def clear_leg(x, y, z, forms):
    bounds, gap = forms
    for profile in bounds:
        cx, cy, width, depth = ring_at(z, profile)
        width += gap + 22
        offset = abs(x-cx)/width
        if offset < 1:
            slope = max(0, 1-offset*offset)
            clearance = cy-(depth+gap)*slope**.68
            pull = min(1, (1-offset)*5)
            y -= max(0, y-clearance)*pull*pull*(3-2*pull)
    return y


def skirt_panel(s, name, material, flare, phase, piping, keys):
    """Skewed open cloth panel. Curved gathers release toward the irregular hem."""
    rows = []
    base = keys[0]
    def waist_row(t, z, width, depth):
        return (t, z, 9, 15, width, depth, *base[-3:])
    keys = [base,
            waist_row(.061, 1030, 143, 104),
            waist_row(.135, 976, 165, 122), *keys[1:]]
    back = 'back_panel' in name
    forms = leg_form(17 if material == 'under' else 32)
    for t, z, cx, cy, width, depth, first, last, hem in interpolate(keys, 5):
        row = []
        for j in range(33):
            u = j / 32
            a = radians(first+(last-first)*u)
            fold = (5.2+flare*t) * (.59*sin(TAU*(2.85*u+.48*t + phase)) +
                                      .28*sin(TAU*(5.25*u-.28*t)) +
                                      .13*sin(TAU*(8*u+.90*t)))
            swell = (7+15*t) * sin(pi*u)**2
            fullness = min(1, t/.20)*(fold+swell)
            curved = z + hem*(u-.5) + t**6 * (19*sin(pi*u) - 8*sin(TAU*u))
            x = cx + (width + .20*fullness*sin(pi*u)**2)*cos(a)
            y = cy + (depth+fullness)*sin(a)
            exposure = max(0, min(1, (1031-curved)/32))
            exposure = exposure*exposure*(3-2*exposure)
            if back:
                # Offset the overlapping parts of the back seam below the sash.
                y += exposure*(13*bell(u, .39) if material == 'robe'
                               else -6*bell(1-u, .39))
            else:
                if material == 'robe':
                    y -= exposure*(17 + (7*bell(u, .39) if name.endswith('left') else 0))
                else:
                    y += 8*exposure
                if t > .11:
                    y -= min(1, (t-.11)/.3)*(13*sin(pi*t)+35*t**1.45)
                    outer = clear_leg(x, y, curved, forms)
                    fall = min(1, (t-.11)/.10)
                    y += (outer-y)*fall*fall*(3-2*fall)
            row.append((x, y, curved))
        rows.append(row)
    s.sheet('ling_'+name, rows, 3.8 if material == 'under' else 5, material, 74)
    if piping:
        left = [row[0] for row in rows]
        right = [row[-1] for row in reversed(rows)]
        edge = []
        for point in left+rows[-1][1:-1]+right:
            if not edge or sum((a-b)**2 for a,b in zip(point,edge[-1])) > 5**2:
                edge.append(point)
        s.wire('ling_'+name+'_binding', edge, 2.1, 'edge', 1)


def robes(s):
    s.section('Clothes/Skirts')
    panels = [
        ('undercoat_right', 'under', 4, .42, False, [
            (0, 1074, 9, 15, 130, 96, -170, -83, 0),
            (.28, 831, -8, 40, 196, 131, -170, -76, -15),
            (.60, 562, -38, 70, 231, 153, -170, -77, -29),
            (.85, 347, -88, 123, 250, 169, -170, -83, -57),
            (1, 211, -139, 171, 253, 170, -170, -94, -91),
        ]),
        ('undercoat_left', 'under', 5, .13, False, [
            (0, 1074, 9, 15, 130, 96, -97, -9, 0),
            (.28, 819, 11, 40, 203, 146, -99, -9, 20),
            (.60, 560, -10, 77, 245, 167, -91, -9, 40),
            (.85, 343, -41, 115, 265, 185, -86, -9, 56),
            (1, 188, -69, 170, 278, 185, -82, -9, 86),
        ]),
        ('front_panel_right', 'robe', 6, .18, True, [
            (0, 1074, 9, 15, 130, 96, -166, -75, 0),
            (.24, 908, -8, 28, 181, 134, -166, -70, -25),
            (.53, 666, -29, 56, 214, 165, -170, -78, -29),
            (.79, 432, -71, 98, 252, 187, -170, -96, -31),
            (1, 292, -128, 157, 282, 203, -170, -106, -103),
        ]),
        ('front_panel_left', 'robe', 7, .61, True, [
            (0, 1074, 9, 15, 130, 96, -99, -9, 0),
            (.25, 898, 8, 22, 177, 133, -89, -9, 17),
            (.52, 649, -7, 44, 217, 164, -84, -9, 27),
            (.78, 430, -26, 94, 251, 193, -75, -9, 45),
            (1, 267, -53, 148, 292, 198, -67, -9, 111),
        ]),
        ('windward_back_panel', 'fold', 11, .52, True, [
            (0, 1074, 9, 15, 130, 96, 24, 108, 0),
            (.25, 888, -5, 43, 189, 141, 27, 119, 27),
            (.52, 663, -41, 122, 229, 171, 30, 121, 41),
            (.78, 485, -100, 199, 262, 181, 36, 121, 69),
            (1, 391, -180, 262, 276, 184, 48, 125, 114),
        ]),
        ('leeward_back_panel', 'robe', 13, .83, True, [
            (0, 1074, 9, 15, 130, 96, 101, 206, 0),
            (.25, 911, -15, 70, 196, 141, 108, 202, -43),
            (.52, 706, -70, 145, 237, 157, 115, 202, -72),
            (.78, 539, -128, 221, 277, 163, 118, 202, -86),
            (1, 448, -188, 295, 312, 171, 117, 197, -139),
        ]),
    ]
    for panel in panels:
        skirt_panel(s, *panel)


def sash(s):
    s.section('Clothes/Sash')
    belt = [(1026, 11, 17, 153, 116), (1039, 10, 14, 154, 118),
            (1056, 9, 14, 148, 119), (1076, 7, 13, 143, 116),
            (1092, 5, 13, 138, 112), (1101, 4, 13, 134, 108)]
    belt_grid = []
    for z, x, y, w, d in interpolate(belt, 4):
        ring = []
        for j in range(64):
            a = TAU*j/64
            tuck = 2.5*sin((z-1028)/10 + 2.5*sin(a)) + 1.5*cos(2*a)
            ring.append((x+(w+tuck)*cos(a), y+(d+tuck)*sin(a),
                         z + 5*sin(a-.32) + 2*sin(2*a+.42)))
        belt_grid.append(ring)
    textile_roll(s, 'ling_sash', belt_grid, 5.5, 'under')
    for i, row in enumerate([belt_grid[2], belt_grid[-3]]):
        s.wire('ling_sash_binding_'+str(i), row+row[:1], 2.15, 'edge', 1)

    def clasp_outline(multiplier):
        return [(23+multiplier*dx, 1061+multiplier*dz) for dx, dz in
                [(0, 20), (14, 13), (32, 10), (43, 0), (32, -10),
                 (14, -13), (0, -20), (-14, -13), (-32, -10), (-43, 0),
                 (-32, 10), (-14, 13)]]

    # The clasp is raised from the sash, so its edges read in the clay render.
    for label, scale, y, depth, material in [
        ('base', 1, -101, 9, 'groove'), ('relief', .83, -106, 7, 'tool'),
    ]:
        rim = clasp_outline(scale)
        s.loft('ling_clasp_'+label, [
            (y-depth, [(23+(x-23)*.95, -1061-(z-1061)*.95) for x,z in rim]),
            (y-depth*.57, [(x, -z) for x,z in rim]),
            (y, [(x, -z) for x,z in rim]),
        ], material, 60, 'y')
    s.orb('ling_clasp_stone', (23, -113, 1061), (13, 6, 10.7), 'edge')
    for sign, tag in [(-1, 'r'), (1, 'l')]:
        points = [(23+sign*x, -113, 1061+z) for x,z in
                  [(14, -4), (20, -6), (30, -2), (32, 0), (27, 4), (21, 4), (18, 2)]]
        s.wire('ling_clasp_scroll_'+tag, points, 1.05, 'edge', 1)

    s.wire('ling_pendant_tie', [(33, -109, 1048), (31, -118, 1027),
                                (22, -126, 1007), (12, -132, 989)], 3.1, 'edge')
    s.spindle('ling_pendant', [(7, -138, 939, 3.3, 4), (10, -139, 945, 10, 4),
                               (12, -139, 960, 14, 5), (13, -137, 977, 11, 5),
                               (13, -133, 987, 5, 3)], 'tool', count=24)
    s.wire('ling_pendant_skein', [(7, -138, 944), (1, -144, 932),
                                  (-7, -150, 909), (-22, -153, 869)], 2.7, 'edge')
    s.sweep('ling_pendant_tassel', [(-5, -146, 919), (-13, -152, 892),
                                    (-19, -157, 874), (-33, -161, 850)], 9, 4, 'fold', .18)

    s.section('Clothes/Windblown Sash Ends')
    s.ribbon('ling_long_sash_end', [
        (-80, 99, 1053, -11, -9, 11), (-133, 124, 1030, -17, -9, 14),
        (-212, 161, 1000, -18, -11, 15), (-303, 239, 982, -18, -9, 16),
        (-401, 318, 971, -17, -10, 13), (-502, 372, 912, -12, -10, 13),
        (-581, 345, 844, -7, -5, 5), (-602, 335, 829, -.8, -.6, .4),
    ], 'robe', 4.9, True, 6)
    s.ribbon('ling_short_sash_end', [
        (-76, 102, 1063, -11, -9, 10), (-131, 132, 1081, -16, -9, 12),
        (-212, 194, 1090, -18, -8, 13), (-302, 267, 1110, -13, -9, 16),
        (-396, 310, 1139, -9, -9, 13), (-466, 314, 1122, -5, -5, 9),
        (-514, 339, 1103, -.8, -.6, .7),
    ], 'fold', 4.5, True, 6)


def trouser_stations(sign):
    forward = -28 if sign < 0 else 13
    return [
        (sign*160, forward, 392, 47, 60), (sign*154, forward, 451, 50, 59),
        (sign*144, forward-2, 513, 56, 71), (sign*128, forward+7, 582, 59, 75),
        (sign*110, forward+21, 667, 68, 84), (sign*88, forward+27, 785, 78, 92),
        (sign*78+5, forward+29, 897, 82, 100), (sign*72+13, 21, 999, 82, 94),
        (sign*66+14, 18, 1024, 76, 83),
    ]


def boot_stations(sign):
    forward = -28 if sign < 0 else 13
    lean = 16 if sign > 0 else -21
    return interpolate([
        (0, sign*185, -29, 56, 95, lean), (7, sign*185, -29, 58, 96, lean),
        (17, sign*185, -30, 58, 96, lean), (27, sign*185, -30, 55, 94, lean),
        (43, sign*185, -31, 54, 91, lean), (57, sign*185, -29, 53, 85, lean),
        (74, sign*183, -20, 51, 77, lean), (97, sign*183, -4, 47, 61, lean*.86),
        (127, sign*181, 2, 44, 55, lean*.68), (161, sign*178, 4, 44, 57, lean*.49),
        (218, sign*173, 4, 50, 57, lean*.41), (290, sign*168, forward*.39, 54, 64, lean*.32),
        (351, sign*164, forward*.68, 53, 65, lean*.19),
        (404, sign*160, forward, 52, 63, lean*.14),
        (422, sign*158, forward, 54, 65, lean*.1),
        (445, sign*156, forward, 55, 64, 0), (455, sign*156, forward, 54, 63, 0),
    ], 4)


def boots(s):
    for sign, tag in [(-1, 'right'), (1, 'left')]:
        s.section('Clothes/Legs/'+tag.title())
        # The knees yield individually, while both sole datum planes share the sword ridge.
        s.spindle('ling_'+tag+'_trouser', trouser_stations(sign), 'under', count=36)
        profile = boot_stations(sign)

        def boot_point(z, a, offset=0):
            x, y, w, d, angle = ring_at(z, profile)
            c, sine = cos(a), sin(a)
            squared = .77 if z < 56 else 1 - .23*bell(z-56, 36)
            shrink = 1 - .106*max(0, sine) - .067*max(0, -sine)
            fold = (3*bell(z-155+12*sine, 11) - 2.8*bell(z-168+12*sine, 13)
                    + 2*bell(z-199-13*sine, 11)) * max(0, -sine)
            u = (w+offset+fold) * (1 if c >= 0 else -1) * abs(c)**squared * shrink
            v = (d+offset+fold) * (1 if sine >= 0 else -1) * abs(sine)**squared
            angle = radians(angle)
            return (x+u*cos(angle)-v*sin(angle), y+u*sin(angle)+v*cos(angle), z)

        angles = [TAU*j/56 for j in range(56)]
        s.loft('ling_'+tag+'_sole', [(z, [boot_point(z, a)[:2] for a in angles])
                                    for z in (0, 3, 7, 12, 17, 23, 26)], 'groove', 53)
        s.loft('ling_'+tag+'_boot', [(key[0], [boot_point(key[0], a)[:2] for a in angles])
                                    for key in profile if key[0] >= 23], 'fold', 78)
        s.wire('ling_'+tag+'_sole_welt', [boot_point(24, a, .4) for a in angles+[TAU]], 1.9, 'edge', 1)

        turn = []
        for z, inset in [(420, -.5), (424, 2.7), (431, 4), (444, 4.3),
                         (454, 4.7), (461, 3.6), (465, 1.9)]:
            row = []
            for a in angles:
                u, v, _ = boot_point(z, a, inset)
                row.append((u, v, z + 9*max(0, -sin(a))**3 + 2*sin(2*a)))
            turn.append(row)
        textile_roll(s, 'ling_'+tag+'_boot_turnover', turn, 5.4, 'robe')
        s.wire('ling_'+tag+'_boot_turnover_seam', turn[-2]+turn[-2][:1], 1.6, 'edge', 1)
        vamp = []
        for i in range(25):
            t = i/24
            z = 36+212*t
            arch = (.15+.41*sin(pi*t)**.86)
            vamp.append([boot_point(z, -pi/2+sign*.055+arch*k/7,
                                    1+1.9*(1-(k/7)**2)*sin(pi*t)) for k in range(-7, 8)])
        s.sheet('ling_'+tag+'_boot_vamp', vamp, 2.3, 'robe', 65)
        for k, suffix in [(0, 'medial'), (-1, 'lateral')]:
            s.wire('ling_'+tag+'_boot_seam_'+suffix, [r[k] for r in vamp], 1.3, 'edge', 1)


def dress(s):
    """Add the male figure below the portrait in common millimetre coordinates."""
    upper_robe(s)
    sleeves(s)
    boots(s)
    robes(s)
    sash(s)
