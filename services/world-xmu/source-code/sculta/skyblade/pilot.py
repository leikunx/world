"""Lanyu's flight suit, compact twin-jet pack and relaxed standing pose."""

from math import cos, exp, pi, radians, sin

from forms import interpolate, ring_at, tup


class Cut:
    """Smooth fitted sections with optional cloth relief below the topstitching."""

    def __init__(self, sections, folds=()):
        self.sections = interpolate(sections, 4)
        self.folds = folds

    def point(self, z, angle, allowance=0):
        x, y, width, front, back, power = ring_at(z, self.sections)
        a = radians(angle)
        sa, ca = sin(a), cos(a)
        depth = front if ca >= 0 else back
        for height, direction, span, amplitude, rise in self.folds:
            delta = (angle - direction + 180) % 360 - 180
            offset = z - height - rise * delta
            allowance += amplitude * exp(-(delta / 36)**2) * exp(-(offset / span)**2)
        return (
            x + (width + allowance) * (1 if sa >= 0 else -1) * abs(sa)**power,
            y - (depth + allowance) * (1 if ca >= 0 else -1) * abs(ca)**power,
            z,
        )

    def loft(self, s, name, material, count=48):
        s.loft(name, [(z, [self.point(z, angle * 360 / count)[:2]
                          for angle in range(count)]) for z, *_ in self.sections], material, 82)

    def panel(self, s, name, rows, material, lift=2.5, thickness=5, edging=False):
        count = max(8, int(max(high - low for _, low, high, _ in rows) / 9))
        grid = [[self.point(z, low + (high - low) * i / count, lift + swell * sin(pi * i / count))
                 for i in range(count + 1)] for z, low, high, swell in interpolate(rows, 4)]
        s.sheet(name, grid, thickness, material, 70)
        if edging:
            for index, edge in ((0, 'inner'), (-1, 'outer')):
                s.wire(f'{name}_{edge}', [row[index] for row in grid], 2.04, 'edge', 1)

    def line(self, s, name, nodes, radius, material, lift=2.5):
        s.wire(name, [self.point(z, angle, lift) for z, angle in nodes], radius, material)


def fitting(s, name, center, size, material, roll=0):
    """A radiused trim piece with tapered ends, presenting its face along Y."""
    x, y, z = center
    w, d, h = (length / 2 for length in size)
    s.spindle(name, [
        (0, -d, 0, w * .88, h * .52), (0, -.62 * d, 0, w, h * .91),
        (0, .44 * d, 0, w, h), (0, d, 0, w * .87, h * .65),
    ], material, 'y', 2, 24, transform=f'rot{tup((0, roll, 0))} | move{tup((x, y, z))}')


def torso(s):
    s.section('Pilot/Clothing')
    undersuit = Cut([
        (919,  4, 19, 28, 49, 54, .94), (947,  4, 17, 104, 79, 92, .92),
        (982,  3, 12, 146, 94, 106, .89), (1028, 1, 8, 159, 94, 108, .87),
        (1074, 0, 5, 145, 86, 97, .86), (1118, -3, 4, 131, 80, 90, .86),
        (1173, -7, 6, 137, 82, 88, .86), (1235, -8, 6, 154, 93, 90, .86),
        (1302, -7, 5, 166, 100, 98, .87), (1376, -5, 1, 180, 103, 100, .87),
        (1438, -3, 3, 188, 87, 94, .90), (1472, -2, 7, 154, 76, 80, .92),
        (1497, -1, 12, 94, 60, 70, .95), (1517, 0, 13, 52, 46, 50, 1),
    ], [(1159, 67, 19, 6, .48), (1127, -51, 12, 5, -.38), (1232, -75, 20, 5, .42)])
    undersuit.loft(s, '_pilot_flight_underlayer', 'under')
    s.spindle('pilot_neck', [
        (0, 11, 1455, 66, 55), (0, 11, 1486, 62, 56),
        (1, 12, 1516, 48, 44), (0, 13, 1552, 43, 42),
        (0, 14, 1587, 46, 41), (0, 15, 1625, 40, 37),
        (0, 14, 1650, 30, 29),
    ], 'porcelain', steps=5, count=40, soft=82)

    overjacket = Cut([
        (1186, -6, 6, 143, 88, 91, .86), (1194, -7, 6, 151, 93, 97, .86),
        (1220, -8, 6, 158, 98, 98, .85), (1273, -8, 5, 172, 106, 103, .85),
        (1327, -7, 4, 183, 115, 106, .84), (1382, -5, 2, 193, 114, 111, .87),
        (1430, -4, 3, 197, 99, 107, .89), (1463, -3, 7, 181, 89, 97, .91),
        (1492, -1, 10, 114, 69, 84, .91), (1512, 0, 12, 63, 57, 66, .94),
    ], [(1217, -55, 14, 6.5, .34), (1235, 65, 17, 5, -.34),
        (1271, -73, 25, -3, .65), (1392, 33, 55, 5, -.5), (1402, -29, 48, 5, .4)])
    overjacket.loft(s, 'pilot_cropped_flight_jacket', 'robe')
    s.loft('pilot_jacket_waistband', [
        (z, [overjacket.point(z, i * 7.5, lift)[:2] for i in range(48)])
        for z, lift in [(1189, 2), (1199, 6), (1213, 6), (1216, 1)]
    ], 'fold', 70)
    s.loft('pilot_waistband_welt', [
        (z, [overjacket.point(z, i * 7.5, lift)[:2] for i in range(48)])
        for z, lift in [(1188, 1), (1191, 7), (1195, 9), (1198, 6)]
    ], 'edge', 70)
    overjacket.panel(s, 'pilot_main_zip_tape', [
        (1190, 1, 5, 0), (1260, 1, 4, 0), (1400, -1, 2, 0), (1509, -4, 4, 0),
    ], 'under', 3, 4)
    overjacket.line(s, 'pilot_main_zip_chain', [(1202, 3), (1280, 2.5), (1400, .5), (1507, 0)], 2.2, 'edge', 5.6)
    for i in range(8):
        x, y, z = overjacket.point(1436 + i * 6, i * -.18, 5.5)
        fitting(s, f'pilot_zip_tooth_{i}', (x, y, z), (7, 2.6, 2.4), 'edge')
    x, y, z = overjacket.point(1471, -.5, 8)
    fitting(s, 'pilot_zipper_pull', (x+5, y, z), (12, 8, 30), 'tool', -15)

    for sign, tag in ((-1, 'R'), (1, 'L')):
        def side(rows):
            return [(z, min(a*sign, b*sign), max(a*sign, b*sign), relief) for z, a, b, relief in rows]

        overjacket.panel(s, 'pilot_tailored_chest_' + tag, side([
            (1210, 18, 55, 1), (1265, 16, 66, 4), (1365, 13, 63, 7),
            (1432, 15, 56, 5), (1472, 26, 51, 3), (1493, 37, 44, 0),
        ]), 'edge', 2.3, 5)
        overjacket.panel(s, 'pilot_side_gusset_' + tag, side([
            (1205, 57, 102, 1), (1270, 65, 112, 2), (1350, 68, 115, 2),
            (1401, 61, 111, 1),
        ]), 'fold', 2.5, 4)
        for i in range(3):
            z = 1333 + 16 * i
            start, end = (19 + 2 * i) * sign, (30 + 4 * i) * sign
            overjacket.line(s, f'pilot_chest_vent_{tag}_{i}',
                            [(z, start), (z + 1, (start + end) / 2), (z + 6, end)], 2.55, 'groove', 10.5)
        undersuit.line(s, 'pilot_waist_flatlock_' + tag,
                       [(1100, 38 * sign), (1130, 38 * sign), (1160, 39 * sign), (1190, 46 * sign)],
                       1.6, 'edge', 1.75)

    s.section('Pilot/Collar')
    collar = Cut([
        (1482, 0, 12, 70, 64, 73, .93), (1502, 0, 12, 65, 54, 64, .96),
        (1525, 0, 12, 60, 49, 59, .98), (1553, 0, 12, 59, 47, 55, 1),
        (1570, 0, 12, 56, 46, 54, 1),
    ])
    # The jacket's front falls away from the chin. The upstand protects the nape.
    collar_grid = []
    for i in range(10):
        depth = i / 9
        row = []
        for j in range(45):
            angle = 15 + 330 * j / 44
            floor = 1492 + 8 * (1-cos(radians(angle)))
            rim = 1515 + 26 * (1-cos(radians(angle))) + 3*sin(radians(angle))
            row.append(collar.point(floor * (1-depth) + rim*depth, angle, 2.8))
        collar_grid.append(row)
    s.sheet('pilot_stand_collar', collar_grid, 7, 'fold', 75)
    s.wire('pilot_rolled_collar_edge', collar_grid[-1], 2.9, 'edge', 1)
    s.wire('pilot_collar_facing_right', [row[0] for row in collar_grid], 2, 'edge', 1)
    s.wire('pilot_collar_facing_left', [row[-1] for row in collar_grid], 2, 'edge', 1)
    return undersuit, overjacket


def sleeves(s):
    from hands import hand

    for tag, sign, wrist, direction, normal, elbow_y, elbow_z in [
        ('R', -1, (-282, 9, 940), (-.09, -.05, -1), (.98, -.2, 0), 25, 1170),
        ('L',  1, (292, -34, 970), (.05, -.15, -1), (-.98, -.15, 0), 7, 1183),
    ]:
        s.section('Pilot/Sleeves')
        x, y, z = wrist
        sleeve = Cut([
            (z + 4, x, y, 28, 31, 30, .93), (z + 27, x - sign * 3, y+3, 32, 35, 34, .94),
            (z + 91, x - sign * 1, elbow_y, 44, 42, 43, .94),
            (elbow_z - 63, sign*268, elbow_y+7, 47, 46, 46, .92),
            (elbow_z - 15, sign*255, elbow_y+14, 41, 45, 49, .90),
            (elbow_z + 19, sign*250, elbow_y+11, 43, 48, 49, .89),
            (elbow_z + 74, sign*244, elbow_y+3, 48, 52, 51, .91),
            (1321, sign*227, elbow_y-1, 56, 64, 58, .88),
            (1383, sign*211, elbow_y-12, 63, 65, 68, .90),
            (1425, sign*203, elbow_y-12, 65, 64, 69, .91),
            (1457, sign*190, elbow_y-13, 57, 59, 64, .94),
            (1482, sign*177, elbow_y-16, 35, 42, 55, .98),
            (1490, sign*166, elbow_y-17, 15, 24, 35, 1),
        ], [(elbow_z - 24, 10 * sign, 13, 5, -.24 * sign),
            (elbow_z + 10, -4 * sign, 11, 4, -.19 * sign),
            (1281, 110 * sign, 20, 5, .24 * sign)])
        sleeve.loft(s, f'pilot_sleeve_{tag}', 'under' if tag == 'L' else 'fold')
        shoulder_rows = [(z, low*sign, high*sign, swell) for z, low, high, swell in [
            (1278, -43, 168, .8), (1302, -57, 176, 4), (1340, -75, 181, 4),
            (1408, -93, 205, 7), (1465, -110, 227, 4), (1489, -112, 230, 1),
        ]]
        # The sleeve's removable short outer shell is nearly a full wrap.
        sleeve.panel(s, 'pilot_shoulder_shell_' + tag,
                     [(height, min(a,b), max(a,b), swell) for height,a,b,swell in shoulder_rows],
                     'robe', 4, 8)
        for level, mat, lift in [(1282, 'edge', 6), (1293, 'fold', 5)]:
            s.loft(f'pilot_sleeve_welt_{tag}_{level}', [
                (height, [sleeve.point(height, i*7.5, lift)[:2] for i in range(48)])
                for height in (level, level+5)
            ], mat, 76)
        s.spindle('pilot_glove_cuff_' + tag, [
            (x, y, z-8, 21, 28), (x, y, z-4, 29, 35), (x, y, z+3, 34, 38),
            (x-sign*2, y+2, z+15, 34, 38), (x-sign*2, y+3, z+23, 33, 37),
        ], 'under', count=36)
        sleeve.line(s, 'pilot_forearm_welt_' + tag,
                    [(z+30, 72*sign), (z+62, 72*sign), (elbow_z-35, 54*sign), (elbow_z-8, 51*sign)],
                    2.7, 'edge', 5)
        if tag == 'R':
            sleeve.panel(s, 'pilot_braced_forearm', [(z+33, -55, -8, 1), (z+56, -64, 9, 7),
                         (z+117, -56, 17, 9), (z+141, -38, -6, 1)], 'robe', 3.5, 6, True)
            sleeve.line(s, 'pilot_forearm_indicator', [(z+57,-24),(z+81,-24),(z+114,-24)], 2.8, 'groove', 16)
        s.section('Pilot/Shoulder insignia')
        for i in range(3):
            sleeve.line(s, f'pilot_shoulder_feather_{tag}_{i}',
                        [(1383+i*12, sign*91), (1389+i*11, sign*102), (1400+i*8, sign*(125+i*4))],
                        3.75, 'groove', 13)
        s.section('Pilot/Gloves')
        hand(s, 'pilot_glove_' + tag, wrist, direction, normal, pose='relaxed', side=tag, mat='under')


def legs(s, undersuit):
    for sign, tag, shift, spread in ((-1, 'R', 43, -17), (1, 'L', -49, 9)):
        s.section('Pilot/Trousers')
        ankle = sign * 104
        trouser = Cut([
            (209, ankle, shift, 43, 47, 48, .97), (257, ankle, shift, 46, 50, 49, .95),
            (334, sign*103, shift+5, 48, 55, 59, .95), (424, sign*101, shift+9, 61, 66, 73, .92),
            (483, sign*101, shift+3, 60, 68, 71, .93), (535, sign*103, shift-15, 55, 59, 66, .94),
            (594, sign*106, shift-24, 58, 63, 65, .91), (640, sign*105, shift-21, 61, 64, 68, .88),
            (692, sign*103, shift-16, 66, 70, 76, .89), (782, sign*96, shift-7, 77, 77, 90, .92),
            (860, sign*89, shift*.56, 84, 83, 99, .90), (936, sign*79, shift*.23, 84, 87, 102, .91),
            (992, sign*72, shift*.18, 78, 87, 100, .92), (1044, sign*61, shift*.16, 71, 77, 88, .94),
        ], [(304, sign*48, 17, 5, .4*sign), (526, sign*121, 18, 7, -.33*sign),
            (605, sign*45, 17, 6, .43*sign), (661, sign*64, 16, 7, .52*sign),
            (723, sign*10, 21, 5, -.49*sign), (898, sign*58, 19, 6, .34*sign),
            (956, sign*60, 22, -4, -.37*sign)])
        trouser.loft(s, '_pilot_technical_trouser_' + tag, 'under')
        trouser.panel(s, 'pilot_articulated_knee_' + tag, [
            (537, -18, 16, 1), (562, -38, 36, 2), (612, -42, 44, 4),
            (660, -32, 34, 2), (678, -15, 19, 0),
        ], 'fold', 2, 5, True)
        trouser.panel(s, 'pilot_trouser_outseam_' + tag, [
            (z, sign*angle-3.75, sign*angle+3.75, 0)
            for z, angle in [(265, 74), (436, 80), (585, 81), (720, 78), (852, 68), (963, 67)]
        ], 'fold', -2.65, 7.5)
        if tag == 'R':
            trouser.panel(s, 'pilot_map_pocket', [(770,-79,-37,1), (790,-90,-31,5),
                         (861,-93,-27,7), (882,-88,-32,1)], 'fold', 3, 6, True)
            trouser.line(s, 'pilot_map_pocket_zip', [(857,-91), (862,-61), (862,-31)], 2.7, 'groove', 11)
            x,y,z = trouser.point(853, -39, 10)
            fitting(s, 'pilot_map_pocket_pull', (x, y, z), (8, 6, 21), 'edge', -18)
        s.section('Pilot/Boots')
        sole = Cut([
            (0, 0, -19, 51, 120, 75, .59), (4, 0, -20, 59, 126, 79, .61),
            (13, 0, -19, 64, 130, 81, .62), (29, 0, -20, 65, 130, 82, .63),
            (40, 0, -19, 59, 124, 78, .63),
        ])
        boot = Cut([
            (29, 0, -20, 60, 125, 81, .61), (43, 0, -19, 61, 126, 79, .62),
            (57, 0, -18, 60, 120, 76, .66), (74, 0, -16, 56, 105, 72, .69),
            (95, 0, -9, 53, 80, 66, .73), (127, 0, 1, 47, 57, 61, .81),
            (163, 0, 2, 46, 51, 56, .90), (211, 0, 3, 51, 56, 54, .93),
            (252, 0, 4, 55, 56, 54, .93), (267, 0, 4, 54, 53, 54, .93),
        ], [(141, -20, 11, 4, .38), (177, 24, 10, 4, -.24)])
        s.section('Pilot/Boots', f'rot{tup((0, 0, spread))} | move{tup((ankle, shift, 0))}')
        sole.loft(s, 'pilot_contoured_tread_' + tag, 'groove')
        s.loft('pilot_midsole_' + tag, [
            (height, [sole.point(height, i*7.5, lift)[:2] for i in range(48)])
            for height, lift in [(14, -.5), (18, 2), (28, 2), (33, 0)]
        ], 'edge', 66)
        boot.loft(s, 'pilot_flight_boot_' + tag, 'under')
        boot.panel(s, 'pilot_toe_bumper_' + tag, [(31,-109,109,1), (46,-102,102,5),
                   (67,-73,73,7), (84,-31,31,2)], 'robe', 2.6, 6, True)
        boot.panel(s, 'pilot_boot_tongue_' + tag, [(83,-33,34,0), (104,-38,37,3),
                   (151,-36,35,7), (190,-30,30,9), (211,-24,23,1)], 'fold', 4, 7)
        for i in range(4):
            z = 101 + 18*i
            boot.line(s, f'pilot_boot_fastener_{tag}_{i}', [(z-2,-27), (z,0), (z-2,27)],
                      2.75, 'edge', 12)
        s.loft('pilot_boot_collar_' + tag, [
            (height, [boot.point(height, i*7.5, lift)[:2] for i in range(48)])
            for height,lift in [(242,1), (247,6), (260,7), (266,4)]
        ], 'fold', 68)
    s.section('Pilot/Clothing')
    # Join the stretch fabric at the hip. A 4 mm remesh softens the loft joins.
    s.part('pilot_flight_suit', '_pilot_flight_underlayer | add(_pilot_technical_trouser_R)'
           ' | add(_pilot_technical_trouser_L) | remesh(voxel_size=4)',
           'under', 88)
    s.section('Pilot/Harness')
    s.loft('pilot_harness_waist_belt', [
        (height, [undersuit.point(height, i*7.5, lift)[:2] for i in range(48)])
        for height, lift in [(1083,4), (1087,9), (1113,9), (1117,4)]
    ], 'under', 66)
    x, y, z = undersuit.point(1101, 4, 10)
    fitting(s, 'pilot_belt_quick_release', (x, y-3, z), (58, 17, 32), 'tool', 4)
    fitting(s, 'pilot_belt_inset', (x, y-13, z), (28, 8, 13), 'groove', 4)
    fitting(s, 'pilot_belt_release_button', (x, y-18, z), (12, 3, 6), 'edge', 4)


def pack(s, jacket):
    s.section('Pilot/Harness')
    for sign, tag in ((-1, 'R'), (1, 'L')):
        front = []
        for z, angle, half_width, lift in [(1213, 63, 7, 7.5), (1267, 56, 6, 9.5), (1335, 50, 6, 10),
                                          (1390, 45, 7, 10), (1430, 43, 7, 10), (1464, 44, 8, 10)]:
            x, y, _ = jacket.point(z, sign*angle, lift)
            right = jacket.point(z, sign*angle+half_width, lift)
            left = jacket.point(z, sign*angle-half_width, lift)
            front.append((x, y, z, (right[0]-left[0])/2, (right[1]-left[1])/2, -4*sign))
        s.ribbon('pilot_harness_shoulder_loop_' + tag, front + [
            (sign*121,-44,1487,18,4*sign,-8*sign), (sign*109,2,1495,19,0,-9*sign),
            (sign*104,44,1495,18,0,-8*sign), (sign*100,81,1473,18,0,-5*sign),
            (sign*96,110,1428,17,0,-4*sign), (sign*87,117,1387,16,0,-4*sign),
        ], 'under', 7, False)
        a, b, z = jacket.point(1267, sign*56, 15)
        fitting(s, 'pilot_harness_slider_' + tag, (a,b,z), (31, 17, 37), 'tool', 12*sign)
        fitting(s, 'pilot_harness_slider_return_' + tag, (a,b-9,z), (21, 6, 18), 'under', 12*sign)

    s.section('Pilot/Jet pack')
    # Concave padding, orange-equivalent perimeter, and the light outer fairing.
    Cut([
        (1084, 0, 117, 50, 25, 40, .70), (1109, 0, 120, 93, 33, 53, .68),
        (1179, 0, 125, 117, 47, 67, .62), (1280, 0, 120, 121, 50, 67, .65),
        (1373, 0, 125, 113, 43, 57, .68), (1428, 0, 128, 76, 36, 48, .72),
        (1444, 0, 124, 51, 26, 31, .75),
    ]).loft(s, 'pilot_pack_backplate', 'under')
    Cut([
        (1096, 0, 142, 56, 27, 45, .64), (1122, 0, 151, 101, 31, 74, .61),
        (1196, 0, 146, 125, 37, 98, .58), (1277, 0, 147, 129, 41, 107, .62),
        (1361, 0, 148, 114, 42, 93, .65), (1419, 0, 145, 82, 40, 75, .62),
        (1436, 0, 143, 48, 26, 48, .65),
    ]).loft(s, 'pilot_pack_outer_case', 'fold')
    fairing = Cut([
        (1152, 0, 193, 48, 29, 50, .54), (1179, 0, 197, 81, 31, 65, .57),
        (1251, 0, 206, 96, 32, 69, .62), (1329, 0, 193, 84, 27, 70, .59),
        (1380, 0, 181, 64, 25, 56, .55), (1400, 0, 182, 42, 23, 41, .55),
    ])
    fairing.loft(s, 'pilot_pack_ridge_fairing', 'edge')
    fitting(s, 'pilot_pack_rear_vent_recess', (0, 267, 1285), (103, 23, 106), 'under')
    for i, width in enumerate((49, 65, 76)):
        fitting(s, f'pilot_pack_heat_exchange_fin_{i}', (0, 279, 1257+26*i), (width, 11, 8), 'tool')
    for sign, tag in ((-1,'R'), (1,'L')):
        # The bracket and return hose are in body coordinates on both sides.
        s.section('Pilot/Jet pack')
        s.spindle('pilot_pack_mount_' + tag, [
            (sign*91, 176, 1313, 34, 39), (sign*120, 183, 1307, 43, 43),
            (sign*158, 189, 1303, 29, 40), (sign*173, 191, 1300, 21, 33),
        ], 'groove', 'x', 3, 32)
        s.wire('pilot_pack_return_line_' + tag, [
            (sign*42, 236, 1177), (sign*75, 233, 1185),
            (sign*106, 226, 1213), (sign*128, 226, 1231),
        ], 7, 'edge')
        s.section('Pilot/Jet pack/Engine ' + tag,
                  f'rot{tup((7, sign * -8, 0))} | move{tup((156*sign, 182, 1230))}')
        s.spindle('pilot_engine_nacelle_' + tag, [
            (0,0,-101,34,37), (0,0,-84,46,48), (0,0,-49,51,53),
            (0,0,10,52,54), (0,0,66,49,51), (0,0,105,41,43),
            (0,0,125,24,27), (0,0,132,16,18),
        ], 'tool', count=40)
        for key, material, radius, loft_height, z in [
            ('equator', 'fold', 54, 27, 15), ('seal', 'groove', 55, 8, 5),
            ('index', 'edge', 56, 5, 21), ('upper', 'edge', 49, 11, 82),
        ]:
            s.part(f'pilot_engine_{key}_{tag}', f'cyl({radius},{loft_height},segs=40) | scale(1,1.043,1) | move(0,0,{z})', material, 54)
        nozzle_profile = [(35,-141),(41,-139),(46,-133),(50,-114),(49,-100),
                          (44,-94),(36,-94),(35,-112),(29,-125),(29,-139),(35,-141)]
        s.part('pilot_engine_exhaust_' + tag,
               'revolve([' + ','.join(tup(p) for p in nozzle_profile) + '],segs=40) | scale(1,1.043,1)', 'groove', 62)
        s.part('pilot_engine_exhaust_rim_' + tag,
               'torus(38,3,segs=40,rings=12) | scale(1,1.043,1) | move(0,0,-138)', 'edge', 77)
        for i in range(7):
            y = 25 + 20*cos(i*pi/6)
            x = 21*sin(i*pi/6)*sign
            s.orb(f'pilot_engine_intake_{tag}_{i}', (x,y,105+i*.3), (3.4,3.4,16), 'under', count=12)


def pilot(s):
    undersuit, jacket = torso(s)
    sleeves(s)
    legs(s, undersuit)
    pack(s, jacket)
