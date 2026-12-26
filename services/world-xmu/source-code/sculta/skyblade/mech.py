"""Linling's open-face egret flight armour with a folded wing assembly."""

from math import cos, sin, tau

from forms import interpolate, tup
from hair import base, lock
from hands import hand
from pilot import Cut

__all__ = ('dress',)

SIDES = ((-1, 'R'), (1, 'L'))
JET_OUTLET = (108, 170, 1080)


def _shell(s, name, sign, keys, material, thickness):
    """A solid panel with beveled shoulders and a raised longitudinal crease."""
    sections = []
    for z, x, y, width, crest in interpolate(keys, 4):
        sections.append([(sign * (x + width * u), y + crest * (1 - abs(u) ** 1.65), z)
                         for u in (-1, -.82, -.42, 0, .42, .82, 1)])
    s.sheet(name, sections, thickness, material, 47)
    return sections


def _seam(s, name, panel, column, radius=2.5, material='edge'):
    s.wire(name, [row[column] for row in panel], radius, material, 1)


def _sided(rows, side):
    return [(z, min(a * side, b * side), max(a * side, b * side), relief)
            for z, a, b, relief in rows]


def _head(s):
    base(s)
    s.section('Head/Asymmetric bob')
    # The short side tucks behind the ear. The longer side ends at the jaw.
    for i, (x, z) in enumerate(((-62, 1757), (-41, 1795), (-15, 1813),
                                (11, 1816), (37, 1809), (61, 1793))):
        roll = 24 if x < 0 else -21
        lock(s, f'Linling_Bob_Crown_{i}', [
            (x*.67+13, -87+abs(x)*.28, z-22, 14, 13, roll),
            (x*.79+6, -58, z-5, 23, 18, roll),
            (x, 2, z+2, 21, 19, roll),
            (x*1.08, 48, z-8, 21, 18, roll),
            (x*1.11, 85, z-33, 17, 16, roll),
            (x*1.08, 107+abs(x)*.08, z-69, 10, 10, roll),
            (x*.95+3, 115+abs(x)*.1, z-93, .7, .85, roll),
        ], 'y', 'hair' if i != 3 else 'combed', 1)
    for i in range(6):
        x = -65 + i * 26
        hem = 1629 + 4*i + 6*(i % 2)
        lock(s, f'Linling_Bob_Nape_{i}', [
            (x*.96, 82-abs(x)*.32, hem, .72, .8, -17),
            (x*1.02, 95-abs(x)*.24, hem+17, 9, 8, -14),
            (x*1.12, 105-abs(x)*.29, hem+41, 16, 12, -10),
            (x*1.14, 108-abs(x)*.14, 1731, 18, 16, -9),
            (x*.87, 84-abs(x)*.13, 1763, 15, 11, -9),
        ], ridges=1)
    for i in range(4):
        k = 6*i
        lock(s, f'Linling_Fringe_Wave_{i}', [
            (-78-k*.32, -31+k*.67, 1701+k, 1, 1, -22),
            (-74-k*.18, -56+k*.65, 1723+k, 8, 11, -22),
            (-55-k*.44, -82+k*.43, 1743+k, 14, 14, -20),
            (-24-k*.44, -98+k*.28, 1757+k, 15, 15, -12),
            (6-k*.19, -95+k*.39, 1771+k, 13, 15, -7),
            (28-k*.17, -63+k*.46, 1790+k*.73, 8, 12, -7),
        ], mat='hair' if i != 1 else 'combed', ridges=1)
    lock(s, 'Linling_Bob_Jaw_R', [
        (-69, -14, 1629, .7, .8, 20), (-81, -11, 1656, 8, 13, 19),
        (-87, -15, 1689, 10.7, 16, 17), (-88, -21, 1732, 13.5, 18, 12),
        (-61, -17, 1779, 12, 18, 8),
    ], ridges=1)
    lock(s, 'Linling_Bob_Tuck_L', [
        (79, 39, 1654, .85, .8, 15), (88, 27, 1688, 7, 9, 15),
        (90, 12, 1714, 9, 12, 14), (82, -29, 1747, 12, 13, 18),
        (62, -52, 1770, 14, 13, 16), (34, -59, 1789, 12, 12, 14),
    ], mat='combed', ridges=1)
    s.section('Head/Flight communications')
    s.orb('Linling_Receiver_L', (79, 24, 1684), (10, 16, 19), 'tool', (0, -11, 7))
    s.orb('Linling_Receiver_Inlay_L', (87, 23, 1684), (4.5, 10, 12), 'groove')
    for i in range(2):
        s.wire(f'Linling_Silver_Feather_Pin{i}_L', [
            (79+3*i, -33+7*i, 1755-i*11), (89+2*i, -14+6*i, 1764-i*9),
            (89+2*i, 7+6*i, 1770-i*6), (84+2*i, 25+7*i, 1774-i*5),
        ], 2.4, 'edge')


def _torso(s):
    s.section('Armour/Torso')
    suit = Cut([
        (901, 0, 12, 31, 46, 60, .96), (925, 0, 12, 92, 75, 91, .92),
        (973, 0, 13, 140, 87, 100, .87), (1031, 0, 12, 146, 85, 102, .87),
        (1078, 0, 9, 139, 77, 94, .9), (1142, 0, 8, 118, 69, 80, .92),
        (1207, 0, 9, 122, 75, 82, .91), (1268, 0, 8, 138, 93, 89, .88),
        (1326, 0, 8, 158, 103, 93, .88), (1390, 0, 8, 172, 99, 97, .89),
        (1445, 0, 7, 174, 87, 94, .91), (1481, 0, 9, 145, 75, 85, .93),
        (1518, 0, 12, 56, 46, 56, .98),
    ])
    suit.loft(s, 'Torso_Compression_Suit', 'under')
    s.spindle('Neck_Linling', [
        (0, 12, 1458, 63, 57), (0, 13, 1498, 58, 53),
        (0, 11, 1522, 47, 44), (0, 12, 1560, 44, 41),
        (0, 14, 1606, 41, 41), (0, 13, 1648, 35, 34),
    ], 'porcelain', steps=5, count=36)
    s.spindle('Collar_Flexible_Seal', [
        (0, 10, 1475, 64, 64), (0, 12, 1490, 62, 57),
        (0, 13, 1511, 57, 51), (0, 14, 1530, 53, 46),
        (0, 14, 1541, 49, 44),
    ], 'groove', count=36)
    s.spindle('Collar_Porcelain_Band', [
        (0, 13, 1524, 53, 48), (0, 13, 1529, 55, 49),
        (0, 14, 1535, 54, 48), (0, 14, 1538, 50, 45),
    ], 'edge', count=36)
    for side, tag in SIDES:
        suit.panel(s, f'Torso_Chest_Shell_{tag}', _sided([
            (1253, 11, 16, .7), (1273, 10, 42, 7), (1314, 8, 66, 13),
            (1360, 8, 80, 16), (1410, 7, 83, 14), (1458, 11, 75, 8),
            (1490, 22, 69, 4), (1509, 44, 61, .8),
        ], side), 'robe', 1.2, 13.5, True)
        suit.panel(s, f'Torso_Clavicle_Spar_{tag}', _sided([
            (1410, 50, 61, .5), (1431, 48, 79, 4), (1453, 36, 81, 7),
            (1478, 26, 70, 6), (1501, 27, 58, 4), (1514, 36, 49, .6),
        ], side), 'tool', 2.5, 8)
        for i in range(2):
            suit.line(s, f'Torso_Chest_Louver_{i}_{tag}',
                      [(1305+19*i, side*47), (1320+17*i, side*56), (1335+17*i, side*62)],
                      2.6, 'groove', 13.25)
    for i, z in enumerate((1130, 1172, 1216)):
        suit.panel(s, f'Torso_Abdominal_Plate_{i}', [
            (z-24, -58+i*6, 58-i*6, 3), (z-13, -62, 62, 7),
            (z+13, -59, 59, 5), (z+24, -48+i*5, 48-i*5, 1),
        ], 'tool' if i == 1 else 'fold', 1.5, 11)
    s.spindle('Torso_Egret_Insignia', [
        (0, -87, 1355, 3.4, 2.4), (0, -93, 1373, 10, 8),
        (0, -94, 1407, 16, 10.5), (0, -90, 1430, 17, 8.7),
        (0, -86, 1451, 8, 5.5), (0, -79, 1461, 2.7, 2.8),
    ], 'edge', count=10, soft=42)
    s.section('Armour/Pelvis')
    suit.panel(s, 'Pelvis_Ceramic_Belt', [
        (1032, -171, 171, 2), (1041, -174, 174, 7),
        (1074, -174, 174, 7), (1086, -171, 171, 2),
    ], 'edge', 1.8, 11.5)
    suit.panel(s, 'Pelvis_Articulated_Front_Plate', [
        (922, -19, 19, 1), (941, -34, 34, 5), (980, -44, 44, 8),
        (1015, -41, 41, 6), (1046, -30, 30, 2),
    ], 'robe', 1.5, 12.5, True)
    for side, tag in SIDES:
        suit.panel(s, f'Pelvis_Scale_Outer_{tag}', _sided([
            (942, 60, 83, .7), (960, 46, 100, 8), (1000, 37, 105, 9),
            (1029, 34, 99, 4), (1048, 34, 82, 1.0),
        ], side), 'tool', 2, 13, True)
    s.orb('Pelvis_Belt_Clasp', (0, -83, 1059), (23, 9, 17), 'groove')
    s.orb('Pelvis_Belt_Inset', (0, -90, 1060), (14, 5, 9), 'edge')


def _arms(s):
    for side, tag in SIDES:
        s.section(f'Armour/UpperArm_{tag}')
        s.spindle(f'UpperArm_Inner_Suit_{tag}', [
            (side*216, 9, 1190, 34, 39), (side*213, 9, 1220, 41, 44),
            (side*204, 10, 1311, 44, 48), (side*192, 8, 1390, 52, 54),
            (side*171, 5, 1450, 56, 57), (side*153, 4, 1482, 27, 42),
            (side*139, 5, 1493, 15, 22),
        ], 'under', count=28)
        shell = _shell(s, f'UpperArm_Egret_Pauldron_{tag}', side, [
            (1345, 217, -28, 13, -6), (1369, 225, -34, 31, -20),
            (1407, 222, -39, 49, -36), (1445, 218, -36, 56, -43),
            (1479, 222, -31, 60, -32), (1504, 241, -15, 40, -18),
            (1520, 265, 1, 12, -3),
        ], 'robe', 15.1)
        _seam(s, f'UpperArm_Shoulder_Ceramic_Edge_{tag}', shell, 0, 3)
        _seam(s, f'UpperArm_Shoulder_Spar_{tag}', shell[3:-4], 3, 4, 'tool')
        for i, row in enumerate(shell[13:20:3]):
            s.wire(f'UpperArm_Outer_Vent_{i}_{tag}', row[4:7], 2.3, 'groove', 1)
        _shell(s, f'UpperArm_Sub_Pauldron_{tag}', side, [
            (1297, 222, -28, 10, -8), (1322, 225, -27, 28, -14),
            (1354, 230, -26, 36, -25), (1386, 221, -19, 43, -22),
            (1415, 203, -13, 24, -14),
        ], 'fold', 13.6)
        s.orb(f'UpperArm_Hinge_{tag}', (side*247, 11, 1205), (22, 32, 32), 'tool')
        s.orb(f'UpperArm_Hinge_Socket_{tag}', (side*266, 10, 1205), (5, 19, 19), 'groove')
        s.section(f'Armour/Forearm_{tag}')
        s.spindle(f'Forearm_Inner_Suit_{tag}', [
            (side*249, -10, 979, 24, 27), (side*248, -7, 1001, 28, 31),
            (side*243, 1, 1064, 34, 39), (side*232, 6, 1120, 39, 43),
            (side*224, 9, 1174, 39, 43), (side*215, 9, 1211, 35, 38),
            (side*214, 10, 1223, 25, 28),
        ], 'under', count=28)
        bracer = _shell(s, f'Forearm_Swept_Bracer_{tag}', side, [
            (999, 249, -26, 14, -7), (1031, 246, -30, 22, -13),
            (1079, 244, -31, 33, -20), (1130, 238, -24, 38, -24),
            (1171, 236, -20, 36, -21), (1192, 227, -13, 12, -9),
        ], 'robe', 13.2)
        _seam(s, f'Forearm_Bracer_Spline_{tag}', bracer[2:-3], 4, 3.2, 'tool')
        s.spindle(f'Forearm_Wrist_Collar_{tag}', [
            (side*249, -10, 972, 24, 25), (side*249, -10, 980, 29, 31),
            (side*248, -8, 1006, 31, 33), (side*246, -6, 1013, 29, 30),
        ], 'tool', count=24)
        hand(s, f'Hand_Linling_{tag}', (side*249, -10, 980), (side*.11, -.07, -1),
             (-side*.93, -.35, .0), 'relaxed', .86, tag, mat='fold')


def _legs(s):
    for side, tag in SIDES:
        y = -14 * side
        s.section(f'Armour/Thigh_{tag}')
        s.spindle(f'Thigh_Inner_Suit_{tag}', [
            (side*103, y-5, 550, 43, 50), (side*103, y-6, 588, 50, 57),
            (side*101, y-1, 648, 53, 58), (side*96, y+9, 750, 66, 73),
            (side*88, y+14, 859, 72, 83), (side*79, y+14, 937, 73, 85),
            (side*68, y*.4+14, 1004, 66, 75),
        ], 'under', count=32)
        thigh = _shell(s, f'Thigh_Tapered_Armour_{tag}', side, [
            (625, 112, y-40, 20, -9), (671, 111, y-38, 35, -19),
            (762, 106, y-39, 50, -23), (849, 97, y-47, 58, -31),
            (906, 89, y-46, 56, -29), (950, 93, y-36, 40, -18),
            (971, 102, y-29, 23, -5),
        ], 'robe', 15.5)
        _seam(s, f'Thigh_Outer_Vane_{tag}', thigh[3:-7], 4, 3.1, 'tool')
        s.section(f'Armour/Shin_{tag}')
        s.spindle(f'Shin_Inner_Suit_{tag}', [
            (side*112, y+3, 146, 36, 43), (side*111, y+3, 186, 37, 43),
            (side*108, y+9, 247, 39, 45), (side*107, y+13, 317, 44, 50),
            (side*104, y+15, 418, 54, 62), (side*104, y+6, 498, 47, 56),
            (side*103, y-1, 556, 44, 52), (side*103, y-4, 597, 44, 50),
        ], 'under', count=32)
        knee = _shell(s, f'Shin_Articulated_Knee_{tag}', side, [
            (508, 103, y-24, 24, -15), (540, 103, y-33, 39, -27),
            (572, 103, y-39, 44, -37), (604, 104, y-31, 41, -29),
            (630, 105, y-21, 23, -18), (647, 104, y-17, 9, -9),
        ], 'fold', 14.3)
        _seam(s, f'Shin_Knee_Center_Spar_{tag}', knee[2:-2], 3, 4, 'tool')
        shin = _shell(s, f'Shin_Swept_Greave_{tag}', side, [
            (171, 112, y-26, 16, -8), (203, 112, y-29, 28, -13),
            (262, 109, y-26, 37, -19), (340, 106, y-21, 46, -24),
            (416, 104, y-26, 51, -22), (489, 104, y-25, 38, -21),
            (534, 104, y-26, 19, -11),
        ], 'robe', 13.8)
        _seam(s, f'Shin_Spar_{tag}', shin[2:-1], 3, 3.1, 'edge')
        for i, row in enumerate(shin[13:20:3]):
            s.wire(f'Shin_External_Seam_{i}_{tag}', row[4:7], 2.2, 'tool', 1)
        s.section(f'Armour/Boot_{tag}')
        boot = Cut([
            (0, side*115, y-31, 51, 91, 65, .71), (8, side*115, y-31, 53, 93, 66, .71),
            (22, side*115, y-31, 53, 93, 66, .71), (37, side*115, y-31, 51, 90, 65, .76),
            (55, side*115, y-34, 48, 86, 64, .81), (74, side*114, y-27, 46, 72, 57, .86),
            (102, side*113, y-12, 43, 52, 50, .89), (130, side*112, y+1, 43, 46, 46, .92),
            (176, side*111, y+3, 41, 45, 46, .93), (211, side*110, y+2, 39, 42, 41, .95),
        ])
        boot.loft(s, f'Boot_Gypsum_Chassis_{tag}', 'fold', 40)
        s.loft(f'Boot_Impact_Sole_{tag}', [
            (z, [boot.point(z, i*9, 3)[:2] for i in range(40)])
            for z in (0, 5, 13, 21, 27)
        ], 'groove', 54)
        boot.panel(s, f'Boot_Toe_Shell_{tag}', [
            (32, -74, 74, 2), (44, -79, 79, 5), (66, -71, 71, 6),
            (98, -61, 61, 4), (115, -37, 37, 1),
        ], 'robe', 1.2, 11, True)
        s.orb(f'Boot_Ankle_Hinge_{tag}', (side*150, y+8, 136), (9, 21, 24), 'tool')


def _vane(s, name, sign, keys, material):
    rows, crease = [], []
    for z, x, y, width, camber in interpolate(keys, 4):
        thickness = min(8.5, width * .44 + .6)
        ring = []
        for i in range(20):
            angle = tau * i / 20
            u = cos(angle)
            ring.append((sign*x + width*u, y + camber*(1-u*u) + thickness*sin(angle)))
        rows.append((z, ring))
        crease.append((sign*x, y + camber + thickness, z))
    s.loft(name, rows, material, 52)
    return crease


def _wings(s):
    s.section('Flight/Backpack')
    s.spindle('Flight_Compression_Mount', [
        (0, 94, 1055, 51, 24), (0, 110, 1114, 82, 43), (0, 110, 1225, 131, 48),
        (0, 112, 1332, 140, 50), (0, 115, 1403, 119, 53),
        (0, 101, 1449, 91, 41), (0, 89, 1470, 47, 27),
    ], 'under', count=32)
    s.spindle('Flight_Spine_Armour', [
        (0, 148, 1090, 30, 21), (0, 155, 1151, 58, 34),
        (0, 158, 1280, 68, 38), (0, 149, 1406, 67, 36),
        (0, 128, 1453, 53, 27), (0, 105, 1472, 24, 18),
    ], 'robe', count=22, soft=43)
    for i, (z, width, depth) in enumerate(((1278, 28, 196), (1300, 25, 195), (1322, 21, 194))):
        s.wire(f'Flight_Spine_Vent_{i}', [(-width, depth-5, z+7), (0, depth, z),
                                          (width, depth-5, z+7)], 3, 'tool')
    for side, tag in SIDES:
        s.section(f'Flight/FoldedWing_{tag}')
        s.spindle(f'Wing_Shoulder_Pivot_{tag}', [
            (side*154, 152, 1266, 28, 30), (side*165, 158, 1316, 42, 33),
            (side*157, 156, 1391, 50, 42), (side*135, 133, 1450, 39, 36),
            (side*111, 122, 1481, 20, 18),
        ], 'tool', count=24)
        s.orb(f'Wing_Bearing_{tag}', (side*157, 186, 1375), (31, 15, 34), 'groove')
        s.orb(f'Wing_Ceramic_Cover_{tag}', (side*156, 196, 1376), (22, 10, 23), 'edge')
        vanes = (
            ('Primary', 'robe', [
                (949, 268, 195, 2, 2), (1006, 272, 198, 12, 4), (1137, 259, 191, 26, 13),
                (1251, 239, 175, 32, 16), (1378, 209, 161, 38, 19),
                (1451, 175, 144, 29, 23), (1489, 139, 138, 12, 11),
            ]),
            ('Secondary', 'edge', [
                (994, 222, 215, 2.2, 2.2), (1080, 233, 213, 17, 7), (1176, 223, 210, 26, 11),
                (1289, 204, 194, 28, 12), (1370, 187, 181, 31, 16),
                (1428, 153, 158, 27, 17), (1457, 129, 144, 13, 8),
            ]),
            ('Covert', 'fold', [
                (1044, 173, 222, 2.4, 2), (1112, 190, 220, 11, 5), (1219, 184, 214, 22, 11),
                (1308, 174, 206, 22, 14), (1373, 155, 193, 27, 19),
                (1422, 122, 165, 20, 13),
            ]),
        )
        for name, material, profile in vanes:
            crease = _vane(s, f'Wing_Folded_{name}_{tag}', side, profile, material)
            s.wire(f'Wing_{name}_Leading_Spar_{tag}', crease[2:-4], 2.6, 'tool', 1)
        s.section(f'Flight/Jet_{tag}')
        x, outlet_y, outlet_z = JET_OUTLET
        s.spindle(f'Jet_Nacelle_{tag}', [
            (side*x, outlet_y, 1097, 43, 44), (side*106, 174, 1124, 53, 50),
            (side*102, 165, 1204, 52, 60), (side*101, 153, 1287, 48, 54),
            (side*95, 132, 1346, 44, 39), (side*91, 122, 1377, 24, 25),
        ], 'fold', count=28, soft=55)
        profile = [(22, 0), (34, 0), (41, 8), (45, 22), (44, 37), (39, 53),
                   (29, 61), (28, 43), (29, 23), (25, 13)]
        s.part(f'Jet_Exit_Rim_{tag}', 'revolve([' + ','.join(tup(v) for v in profile) +
               '],segs=36)', 'groove', 62, 'move' + tup((side*x, outlet_y, outlet_z)))
        s.orb(f'Jet_Recess_{tag}', (side*x, outlet_y, outlet_z+28), (26, 26, 11), 'recess')
        for i in range(3):
            z = 1154 + i*22
            s.wire(f'Jet_Vane_{i}_{tag}', [
                (side*91, 222-i*1.8, z+8), (side*107, 226-i*1.8, z+4),
                (side*127, 219-i*1.8, z-2),
            ], 3.7, 'tool')


def dress(s):
    """Assemble Linling's short bob, segmented equipment and folded wings."""
    _head(s)
    _torso(s)
    _arms(s)
    _legs(s)
    _wings(s)
