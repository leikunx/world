"""Qingxian, a light flight pilot with a compact twin-jet pack."""

from math import cos, pi, sin

from forms import tup
from hair import base, lock
from hands import hand
from pilot import Cut, fitting


SIDES = ((-1, 'R'), (1, 'L'))


def dress(s):
    jacket, underlayer = _jacket(s)
    _limbs(s, underlayer)
    s.section('Flight/Clothing')
    s.part('qingxian_fitted_flight_layer', '_qingxian_trouser_R | add(_qingxian_trouser_L)',
           'under', 86)
    _pack(s, jacket)
    _hair(s)
    _goggles(s)


def _side_panel(rows, sign):
    return [(z, min(a*sign, b*sign), max(a*sign, b*sign), swell)
            for z, a, b, swell in rows]


def _jacket(s):
    s.section('Flight/Clothing')
    underlayer = Cut([
        (920, 0, 5, 58, 51, 58, .96), (948, 0, 5, 130, 79, 86, .89),
        (976, 0, 5, 149, 85, 94, .87),
        (1007, 0, 5, 149, 86, 99, .86), (1060, 0, 5, 133, 81, 91, .85),
        (1124, 0, 4, 114, 71, 78, .84), (1182, 0, 5, 115, 74, 82, .84),
        (1250, 0, 4, 128, 91, 87, .84), (1325, 0, 1, 151, 103, 96, .85),
        (1414, 0, 5, 164, 86, 90, .87), (1464, 0, 10, 139, 57, 77, .9),
        (1514, 0, 12, 49, 46, 53, .96),
    ])
    _band(s, underlayer, 'qingxian_high_rise_trouser_waistband', 'fold',
          [(1115, -1), (1118, 2.5), (1142, 2.5), (1145, -1)])
    underlayer.line(s, 'qingxian_trouser_fly', [(1005, 6), (1041, 8), (1083, 3), (1115, 3)],
                    2.0, 'under', .5)
    s.spindle('qingxian_neck', [
        (0, 12, 1459, 62, 56), (0, 12, 1497, 49, 49),
        (0, 13, 1530, 42, 43), (0, 13, 1566, 40, 42),
        (0, 15, 1606, 42, 44), (0, 12, 1639, 35, 34),
    ], 'porcelain', steps=5, count=40, soft=82)
    jacket = Cut([
        (1188, 0, 5, 125, 82, 88, .86), (1200, 0, 5, 133, 87, 94, .86),
        (1245, 0, 4, 148, 98, 98, .84), (1293, 0, 3, 161, 115, 106, .84),
        (1345, 0, 0, 170, 119, 112, .85), (1404, 0, 3, 180, 103, 103, .86),
        (1444, 0, 6, 179, 87, 95, .87), (1470, 0, 10, 153, 74, 82, .89),
        (1499, 0, 12, 87, 54, 64, .94), (1515, 0, 12, 54, 48, 56, .96),
    ], [(1219, 40, 14, 4, -.46), (1227, -59, 13, 4, .53),
        (1280, 69, 20, 4, .29), (1351, -22, 42, 3, -.49)])
    jacket.loft(s, 'qingxian_cropped_aviator_jacket', 'robe')
    for sign, tag in SIDES:
        rows = _side_panel([
            (1254, 54, 67, .5), (1290, 47, 92, 1), (1353, 45, 109, 1),
            (1420, 49, 120, 2), (1461, 54, 123, 2),
            (1485, 65, 119, 1), (1505, 76, 102, 0),
        ], sign)
        jacket.panel(s, f'qingxian_jacket_colour_block_{tag}', rows, 'fold', 1.65, 5)
        jacket.line(s, f'qingxian_jacket_colour_block_welt_{tag}',
                    [(z, a if sign == 1 else b) for z, a, b, _ in rows], 1.8, 'edge', 3.1)
        jacket.line(s, f'qingxian_jacket_pocket_zip_{tag}',
                    [(1230, 25*sign), (1246, 29*sign), (1267, 34*sign)], 2.4, 'groove', 1.9)
        x, y, z = jacket.point(1263, 33*sign, 3)
        fitting(s, f'qingxian_jacket_pocket_pull_{tag}', (x, y, z), (7, 8, 16), 'tool', -18*sign)
        for i in range(2):
            jacket.line(s, f'qingxian_jacket_collar_stitch_{i}_{tag}',
                        [(1466+i*3, sign*27), (1477+i*3, sign*36), (1486+i*3, sign*46)],
                        1.35, 'edge', 1.3)
    _band(s, jacket, 'qingxian_jacket_banded_hem', 'fold',
          [(1190, 1), (1194, 5), (1212, 5), (1215, 1)])
    _band(s, jacket, 'qingxian_jacket_hem_piping', 'edge',
          [(1195, 3.5), (1198, 6.8), (1201, 3.5)])
    jacket.panel(s, 'qingxian_jacket_zip_casing',
                 [(1198, -5, 3, 0), (1280, -5, 3, 0),
                  (1390, -6, 2, 0), (1503, -8, 0, 0)], 'under', 1.7, 5)
    jacket.line(s, 'qingxian_jacket_zip_teeth',
                [(1199, -1), (1280, -1), (1390, -2), (1461, -3), (1504, -4)], 2.2, 'edge', 4)
    x, y, z = jacket.point(1477, -4, 5)
    fitting(s, 'qingxian_jacket_zip_pull', (x+1, y, z), (12, 10, 21), 'tool', -9)
    x, y, z = jacket.point(1386, -21, 1)
    fitting(s, 'qingxian_jacket_wing_pin', (x, y, z), (35, 7, 12), 'edge', 13)
    fitting(s, 'qingxian_jacket_wing_pin_enamel', (x+1, y-4, z), (13, 5, 7), 'tool', 13)

    s.section('Flight/Collar')
    collar = Cut([
        (1480, 0, 12, 63, 52, 66, .93), (1505, 0, 12, 57, 45, 59, .95),
        (1531, 0, 12, 51, 43, 55, .98), (1553, 0, 12, 48, 43, 53, .99),
    ])
    grid = []
    for i in range(7):
        row = []
        for j in range(37):
            angle = 28 + 304*j/36
            height = 1497 + 4*(1-cos(angle*pi/180))
            depth = 17 + 10*(1-cos(angle*pi/180))
            row.append(collar.point(height + depth*i/6, angle, 2))
        grid.append(row)
    s.sheet('qingxian_jacket_raised_collar', grid, 6, 'fold', 74)
    s.wire('qingxian_jacket_raised_collar_welt', grid[-1], 2.35, 'edge', 1)
    return jacket, underlayer


def _band(s, cut, name, material, stations):
    s.loft(name, [(height, [cut.point(height, 10*i, lift)[:2] for i in range(36)])
                  for height, lift in stations], material, 72)


def _trouser_half(s, thigh, underlayer, sign, tag):
    """Keep the leg's full section below the hip and a half-body section above it."""
    leg_angles = [-32.5 + 245*i/26 for i in range(27)]
    leg_angles.extend(212.5 + 115*i/22 for i in range(1, 22))
    stations = sorted({row[0] for row in thigh.sections if row[0] < 980} |
                      {row[0] for row in underlayer.sections if row[0] >= 980} |
                      {780, 980})
    rings = []
    for z in stations:
        blend = max(0, min(1, (z-780)/200))
        blend = blend*blend*(3-2*blend)
        pelvis_z = max(z, 980)
        pelvis = [underlayer.point(pelvis_z, (-7.5+7.5*i)*sign)[:2] for i in range(27)]
        front, back = pelvis[0], pelvis[-1]
        for i in range(1, 22):
            t = i/22
            pelvis.append((back[0]*(1-t) + front[0]*t - sign*3*sin(t*pi),
                           back[1]*(1-t) + front[1]*t))
        section = []
        for angle, (px, py) in zip(leg_angles, pelvis):
            lx, ly, _ = thigh.point(z, angle*sign)
            section.append((lx*(1-blend) + px*blend,
                            ly*(1-blend) + py*blend + (.17*blend if sign == -1 else 0)))
        if sign == -1:
            section.reverse()
        rings.append((z + (.29*blend if sign == -1 else 0), section))
    # Apply the figure scale to the joined solid instead of to both operands.
    scale = s.scale
    s.scale = 1
    try:
        s.loft(f'_qingxian_trouser_{tag}', rings, 'under', 72)
    finally:
        s.scale = scale


def _limbs(s, underlayer):
    for sign, tag in SIDES:
        s.section('Flight/Upper arm')
        elbow = 1184 if sign == 1 else 1176
        arm = Cut([
            (elbow-32, sign*247, -2, 36, 38, 40, .92),
            (elbow+13, sign*244, -2, 40, 41, 45, .93),
            (1238, sign*235, -5, 45, 46, 47, .94),
            (1296, sign*224, -5, 50, 52, 53, .93),
            (1360, sign*209, -5, 55, 55, 56, .91),
            (1416, sign*191, 0, 62, 52, 60, .88),
            (1456, sign*176, 4, 53, 52, 56, .9),
            (1482, sign*164, 10, 31, 34, 46, .98),
        ], [(1230, -12*sign, 17, 4, .47*sign), (1322, 58*sign, 22, 3, -.30*sign)])
        arm.loft(s, f'qingxian_upper_arm_flight_sleeve_{tag}', 'robe')
        arm.panel(s, f'qingxian_upper_arm_shoulder_insert_{tag}',
                  _side_panel([(1261, 75, 132, 1), (1310, 51, 155, 2), (1382, 38, 170, 4),
                               (1434, 37, 173, 5), (1474, 60, 151, 1)], sign),
                  'fold', 1.9, 6)
        for i in range(2):
            arm.line(s, f'qingxian_upper_arm_flight_chevron_{i}_{tag}',
                     [(1336+i*16, sign*52), (1340+i*16, sign*76),
                      (1347+i*16, sign*104), (1343+i*16, sign*132)],
                     2.8, 'edge', 4.5)
        s.section('Flight/Forearm')
        wrist = (sign*287, -22 if sign == 1 else -8, 956 if sign == 1 else 943)
        wx, wy, wz = wrist
        forearm = Cut([
            (wz-3, wx, wy, 26, 27, 29, .95),
            (wz+22, wx-3*sign, wy+1, 30, 29, 32, .95),
            (wz+61, wx-10*sign, wy+8, 34, 33, 36, .94),
            (wz+123, wx-22*sign, wy+13, 41, 40, 42, .93),
            (elbow-20, sign*248, -3, 41, 41, 43, .94),
            (elbow+19, sign*243, -2, 36, 36, 39, .95),
        ], [(elbow-25, sign*20, 11, 3, .3*sign), (wz+53, sign*37, 12, 2.7, -.4*sign)])
        forearm.loft(s, f'qingxian_forearm_flight_sleeve_{tag}', 'robe')
        _band(s, forearm, f'qingxian_forearm_knit_cuff_{tag}', 'fold', [
            (wz-2, 1), (wz+1, 4), (wz+22, 6), (wz+32, 2),
        ])
        _band(s, forearm, f'qingxian_forearm_cuff_welt_{tag}', 'edge',
              [(wz+17, 5), (wz+21, 7.5), (wz+25, 4.5)])
        forearm.panel(s, f'qingxian_forearm_colour_block_{tag}',
                      [(wz+37, -44, 56, .5), (wz+75, -49, 64, 3),
                       (wz+112, -27, 43, 2.2), (wz+147, -10, 17, .4)], 'fold', 1.4, 5)
        s.section('Flight/Gloves')
        hand(s, f'qingxian_hand_{tag}', wrist, (sign*.1, -.12, -1), (-sign, -.22, 0),
             scale=.91, side=tag, mat='under')
        _leg(s, underlayer, sign, tag)


def _leg(s, underlayer, sign, tag):
    shift = -17 if sign == 1 else 13
    knee_x = sign*99
    ank_x = sign*102
    s.section('Flight/Thigh')
    thigh = Cut([
        (548, knee_x, shift-24, 44, 52, 54, .95),
        (605, knee_x, shift-23, 52, 56, 59, .94),
        (663, sign*99, shift-13, 59, 63, 66, .91),
        (740, sign*94, shift-9, 65, 67, 74, .90),
        (827, sign*86, shift-4, 75, 75, 85, .89),
        (921, sign*78, 0, 78, 83, 91, .89),
        (989, sign*69, 4, 75, 81, 90, .87),
        (1032, sign*61, 5, 63, 73, 79, .91),
    ], [(618, 58*sign, 14, 3, .26*sign), (815, -18*sign, 20, 3, -.35*sign)])
    _trouser_half(s, thigh, underlayer, sign, tag)
    for i, mat in enumerate(('fold', 'edge')):
        angle = (68+7*i)*sign
        thigh.line(s, f'qingxian_thigh_outseam_{i}_{tag}',
                   [(z, angle+a*sign) for z, a in [(618, 17), (680, 12), (780, 6), (830, 2)]],
                   2.25 if i else 3.0, mat, .3)
    s.section('Flight/Shin')
    shin = Cut([
        (181, ank_x, shift, 35, 39, 42, .97), (238, ank_x, shift, 39, 43, 49, .95),
        (316, sign*102, shift+1, 42, 47, 51, .95), (414, sign*101, shift+7, 52, 59, 61, .93),
        (485, sign*99, shift-3, 52, 58, 60, .93), (553, knee_x, shift-24, 46, 54, 56, .92),
        (604, knee_x, shift-23, 48, 53, 55, .92),
    ], [(464, 26*sign, 16, 2.5, .26*sign), (546, 42*sign, 19, 3, -.4*sign)])
    shin.loft(s, f'qingxian_shin_flight_trouser_{tag}', 'under')
    shin.panel(s, f'qingxian_shin_knee_wear_panel_{tag}',
              [(492, -12, 22, 1), (526, -39, 39, 2), (557, -39, 39, 3), (586, -17, 18, 1)],
              'fold', 1.5, 5)
    shin.line(s, f'qingxian_shin_outseam_{tag}',
              [(244, 85*sign), (324, 85*sign), (433, 82*sign), (547, 80*sign)], 1.8, 'edge', .85)

    s.section('Flight/Boot', f'rot{tup((0, 0, 8*sign))} | move{tup((ank_x, shift, 0))}')
    sole = Cut([
        (0, 0, -19, 43, 105, 62, .66), (5, 0, -20, 51, 115, 65, .64),
        (16, 0, -21, 54, 117, 67, .65), (27, 0, -20, 54, 115, 67, .68),
        (33, 0, -19, 50, 110, 64, .69),
    ])
    sole.loft(s, f'qingxian_boot_rubber_sole_{tag}', 'groove', 36)
    _band(s, sole, f'qingxian_boot_midsole_{tag}', 'edge', [(15, -1), (18, 2.2), (26, 2), (30, -.5)])
    boot = Cut([
        (26, 0, -20, 51, 113, 65, .66), (46, 0, -18, 49, 110, 64, .68),
        (66, 0, -16, 48, 96, 59, .72), (89, 0, -10, 45, 63, 53, .81),
        (126, 0, -2, 42, 49, 50, .89), (171, 0, 1, 42, 47, 51, .93),
        (211, 0, 2, 47, 52, 55, .93), (231, 0, 4, 46, 50, 53, .94),
    ], [(143, 16*sign, 9, 2, .21*sign)])
    boot.loft(s, f'qingxian_boot_leather_upper_{tag}', 'fold', 36)
    boot.panel(s, f'qingxian_boot_toe_insert_{tag}', [
        (32, -82, 82, 1), (46, -72, 76, 3), (66, -49, 51, 1), (79, -23, 24, 0),
    ], 'robe', 1.85, 6)
    _band(s, boot, f'qingxian_boot_collar_{tag}', 'under', [(200, 1), (208, 4), (227, 4), (231, 1)])
    for i in range(3):
        z = 106 + 24*i
        boot.line(s, f'qingxian_boot_flex_fastener_{i}_{tag}',
                  [(z-2, -28), (z+1, 0), (z-2, 28)], 3.1, 'edge', 1.6)


def _pack(s, jacket):
    s.section('Flight/Pack')
    Cut([
        (1190, 0, 117, 44, 28, 39, .80), (1216, 0, 118, 69, 38, 44, .77),
        (1280, 0, 122, 86, 41, 52, .72), (1352, 0, 119, 91, 41, 44, .74),
        (1406, 0, 116, 69, 37, 42, .78), (1432, 0, 109, 43, 30, 29, .84),
    ]).loft(s, 'qingxian_pack_load_spreader', 'under', 36)
    fairing = Cut([
        (1202, 0, 146, 34, 24, 35, .64), (1229, 0, 147, 59, 27, 45, .62),
        (1288, 0, 151, 69, 28, 59, .64), (1350, 0, 150, 62, 27, 53, .65),
        (1386, 0, 139, 40, 18, 49, .68), (1401, 0, 131, 22, 13, 39, .72),
    ])
    fairing.loft(s, 'qingxian_pack_dorsal_fairing', 'fold', 36)
    fairing.panel(s, 'qingxian_pack_dorsal_inlay',
                  [(1214, 171, 189, 0), (1260, 159, 201, 1), (1310, 160, 200, 2),
                   (1357, 167, 193, 1), (1382, 173, 187, 0)], 'robe', 1.9, 6)
    for i, width in enumerate((42, 48, 44)):
        z = 1273+i*19
        _, y, _ = fairing.point(z, 180, 3.5)
        fitting(s, f'qingxian_pack_radiator_slot_{i}', (0, y+1, z), (width, 8, 6), 'groove')

    for sign, tag in SIDES:
        s.section('Flight/Harness')
        keys = []
        for z, angle, half_width in [(1220, 49, 4), (1287, 46, 4.5), (1373, 45, 5),
                                     (1437, 49, 6), (1470, 53, 7)]:
            x, y, _ = jacket.point(z, sign*angle, 4)
            a = jacket.point(z, sign*angle-half_width, 4)
            b = jacket.point(z, sign*angle+half_width, 4)
            keys.append((x, y, z, (b[0]-a[0])/2, (b[1]-a[1])/2, -4*sign))
        s.ribbon(f'qingxian_pack_shoulder_harness_{tag}', keys + [
            (sign*94, -33, 1489, 14, 2*sign, -8*sign),
            (sign*83, 8, 1501, 13, 0, -7*sign),
            (sign*80, 41, 1493, 14, 0, -7*sign),
            (sign*86, 78, 1471, 15, 0, -5*sign),
            (sign*91, 102, 1425, 15, 0, -5*sign),
            (sign*78, 123, 1378, 14, 0, -5*sign),
        ], 'under', 7, False)
        x, y, z = jacket.point(1278, sign*47, 7.7)
        fitting(s, f'qingxian_pack_harness_buckle_{tag}', (x, y, z), (23, 10, 17), 'tool', -15*sign)

        s.section('Flight/Jet')
        s.spindle(f'qingxian_jet_pylon_{tag}', [
            (sign*63, 126, 1324, 35, 52), (sign*83, 138, 1320, 36, 45),
            (sign*118, 152, 1313, 31, 40), (sign*139, 157, 1306, 22, 33),
        ], 'under', axis='x', count=24)
        nacelle = Cut([
            (1156, sign*151, 172, 28, 28, 30, .76),
            (1181, sign*150, 172, 36, 32, 35, .72),
            (1238, sign*144, 168, 40, 34, 37, .71),
            (1300, sign*136, 161, 38, 34, 37, .74),
            (1351, sign*127, 155, 29, 27, 29, .81),
            (1383, sign*119, 150, 14, 15, 17, .92),
            (1393, sign*116, 148, 7, 8, 10, .98),
        ])
        nacelle.loft(s, f'qingxian_jet_nacelle_{tag}', 'robe', 36)
        nacelle.panel(s, f'qingxian_jet_thermal_jacket_{tag}',
                      [(1180, 85, 277, 0), (1200, 65, 295, 1), (1250, 69, 291, 3),
                       (1296, 80, 280, 1), (1335, 114, 247, 0)], 'fold', 2, 6)
        for i in range(3):
            z = 1268+i*14
            nacelle.line(s, f'qingxian_jet_cooling_vent_{i}_{tag}',
                         [(z+3, 149), (z, 180), (z+3, 211)], 2.65, 'groove', 7.25)
        _band(s, nacelle, f'qingxian_jet_coupling_{tag}', 'tool',
              [(1162, 1), (1167, 5), (1179, 5), (1182, 1)])
        profile = [(25, 1134), (33, 1134), (36, 1139), (36, 1152), (32, 1172),
                   (26, 1173), (27, 1152), (25, 1140), (25, 1134)]
        shift = f'scale(1,1.025,1) | move({151*sign},172,0)'
        s.part(f'qingxian_jet_exhaust_{tag}',
               'revolve([' + ','.join(tup(p) for p in profile) + '],segs=36) | ' + shift,
               'groove', 52)
        s.part(f'qingxian_jet_exhaust_rim_{tag}',
               'torus(32,2.8,segs=36,rings=12) | move(0,0,1136) | ' + shift,
               'edge', 77)


def _hair(s):
    base(s)
    s.section('Head/Flight hairstyle')
    for sign, tag in SIDES:
        for i in range(4):
            x = 11 + 17*i
            lock(s, f'qingxian_hair_combed_fan_{i}_{tag}', [
                (sign*(x+3), -86+i*10, 1770-4*i, 12, 11, sign*17),
                (sign*(x+9), -49+i*7, 1800-12*i, 17, 14, sign*20),
                (sign*(x+9), 9, 1818-17*i, 16, 12, sign*27),
                (sign*(x+8), 53, 1816-20*i, 15, 13, sign*30),
                (sign*(x*.59)+4, 89, 1807-12*i, 13, 13, sign*22),
                (10+sign*(10-i), 117, 1804-7*i, 7, 8, sign*12),
            ], 'y', 'combed' if i == 0 else 'hair', 1)
        lock(s, f'qingxian_hair_temple_sweep_{tag}', [
            (sign*77, -29, 1728, 8, 10), (sign*83, 0, 1722, 10, 17, sign*19),
            (sign*79, 30, 1722, 12, 17, sign*20), (sign*69, 62, 1731, 15, 20, sign*30),
            (sign*45, 93, 1754, 12, 18, sign*26), (12+sign*12, 115, 1788, 9, 12),
        ], 'y', 'hair', 1)
        lock(s, f'qingxian_hair_nape_panel_{tag}', [
            (sign*33, 65, 1611, 8, 10), (sign*52, 66, 1641, 13, 17),
            (sign*61, 79, 1690, 14, 20), (sign*57, 94, 1724, 16, 19),
            (sign*34, 104, 1756, 15, 17), (14+sign*11, 114, 1784, 10, 11),
        ], mat='hair', ridges=1)
        lock(s, f'qingxian_hair_face_framing_wisp_{tag}', [
            (sign*59, -49, 1763, 10, 8, sign*8), (sign*73, -48, 1734, 10, 12, sign*18),
            (sign*78, -33, 1709, 8, 13, sign*16), (sign*79, -26, 1687, 6, 8, sign*14),
            (sign*76, -39, 1660+(12 if sign == 1 else 0), 4, 5, sign*14),
            (sign*72, -52, 1645+(14 if sign == 1 else 0), .65, .62, 0),
        ], mat='combed', ridges=1)
    lock(s, 'qingxian_hair_off_centre_swept_fringe', [
        (41, -63, 1793, 7, 7), (26, -81, 1795, 17, 13),
        (4, -93, 1785, 19, 15), (-23, -95, 1766, 17, 13),
        (-48, -87, 1745, 14, 13), (-66, -71, 1732, 9, 10),
        (-80, -43, 1728, 5, 7), (-86, -27, 1735, .62, .66),
    ], 'x', 'hair', 1)

    s.section('Head/High ponytail')
    s.spindle('qingxian_hair_ponytail_root', [
        (4, 91, 1789, 27, 23), (9, 108, 1798, 28, 24),
        (15, 128, 1807, 25, 24), (26, 148, 1814, 28, 25),
        (43, 171, 1814, 24, 28), (57, 189, 1799, 12, 20),
    ], 'hair', 'y', count=28)
    s.part('qingxian_hair_pale_ponytail_band',
           'torus(25,3.6,segs=36,rings=12) | scale(1,.94,1) | rot(74,0,-16) | move(17,129,1807)',
           'fold', 79)
    for i in range(5):
        gap = (i-2)*8
        lock(s, f'qingxian_hair_ponytail_lock_{i}', [
            (36+gap*.48, 151+gap*.31, 1826-abs(gap)*.35, 8, 10),
            (56+gap*.76, 174+gap*.43, 1808, 17, 16, -12),
            (73+gap, 185+gap*.52, 1778, 20, 18, -10),
            (82+gap*.92, 189+gap*.62, 1735, 17, 17, -15),
            (96+gap*.72, 185+gap*.64, 1686, 14, 14, -17),
            (114+gap*.77, 175+gap*.59, 1641-abs(gap)*.32, 9, 10, -20),
            (132+gap, 165+gap*.84, 1613-abs(gap)*.91, 4.5, 5, -29),
            (146+gap*1.19, 162+gap*.84, 1599-abs(gap)*.73, .56, .65),
        ], mat='combed' if i in (1, 4) else 'hair', ridges=1)
    s.sweep('qingxian_hair_ponytail_flyaway', [
        (68, 200, 1783), (107, 224, 1763), (115, 214, 1696), (131, 190, 1661),
    ], 3.0, 2.6, 'combed')


def _goggles(s):
    s.section('Head/Aviator goggles')
    s.wire('qingxian_goggles_forehead_bridge',
           [(-12, -103, 1769), (-6, -106, 1773), (0, -107, 1774),
            (6, -106, 1773), (12, -103, 1769)], 3.6, 'tool', 4)
    for sign, tag in SIDES:
        transform = f'rot{tup((0, -7*sign, 11*sign))} | move{tup((39*sign, -91, 1767))}'
        s.section('Head/Aviator goggles', transform)
        fitting(s, f'qingxian_goggles_eyecup_{tag}', (0, 0, 0), (63, 24, 43), 'under')
        fitting(s, f'qingxian_goggles_bezel_{tag}', (0, -9, 0), (66, 13, 46), 'tool')
        fitting(s, f'qingxian_goggles_lens_{tag}', (0, -14.6, 0), (53, 8, 34), 'groove')
        fitting(s, f'qingxian_goggles_lens_index_{tag}', (-sign*9, -17.7, 5),
                (15, 3.4, 2), 'edge', sign*18)
        s.section('Head/Aviator goggles')
        s.ribbon(f'qingxian_goggles_sport_band_{tag}', [
            (sign*62, -82, 1768, 0, -2*sign, 8),
            (sign*77, -63, 1771, 0, -2*sign, 8),
            (sign*83, -42, 1775, 0, -1*sign, 8),
            (sign*87, 2, 1778, 0, 0, 8),
            (sign*85, 45, 1769, 0, 0, 8),
            (sign*62, 85, 1757, 0, 0, 8),
            (sign*24, 104, 1747, 0, 2*sign, 8),
            (0, 111, 1743, 0, 2*sign, 8),
        ], 'under', 8, False)
        fitting(s, f'qingxian_goggles_band_slider_{tag}', (sign*76, -62, 1771),
                (13, 15, 20), 'tool', sign*9)
        s.section('Head/Jewellery')
        s.orb(f'qingxian_ear_stud_{tag}', (sign*85, -7, 1657), (4.2, 5.5, 4.7),
              'edge', count=20)
