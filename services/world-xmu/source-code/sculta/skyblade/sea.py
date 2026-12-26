"""Lin Yu and Xia Zhiqing. Summer clothing and hair for the Baicheng coast."""

from math import cos, pi, sin

from forms import TAU
from hair import base, lock
from hands import hand
from pilot import Cut, fitting


def short_curls(s):
    base(s)
    s.section('Head/Short Curls')
    # The crest wraps above one eyebrow. Shorter strands turn back in the
    # opposite direction and reduce the visual weight over the far temple.
    waves = (
        ((-87,-38,1736,1.1,1.2), (-71,-61,1750,13,12), (-45,-86,1761,19,14),
         (-20,-98,1776,21,16), (4,-85,1796,20,15), (22,-52,1812,13,13), (35,-22,1814,2,2.5)),
        ((-73,-64,1724,1.1,1.2), (-55,-82,1732,8,8), (-29,-101,1742,10,11),
         (-6,-110,1758,12,12), (12,-92,1779,12,12), (23,-68,1795,9,8), (32,-48,1810,2.5,2.9)),
        ((-86,-27,1750,1.1,1.2), (-68,-53,1766,8,10), (-45,-70,1792,14,15),
         (-21,-69,1812,16,15), (4,-47,1822,12,12), (24,-23,1826,5,6), (35,1,1819,1.5,2)),
        ((8,-65,1790,2,2.3), (24,-90,1781,16,14), (44,-87,1766,19,16),
         (63,-67,1748,16,13), (79,-45,1743,9,12), (89,-32,1748,1.2,1.5)),
        ((21,-69,1813,1.8,2), (36,-66,1803,14,14), (55,-62,1788,17,16),
         (72,-45,1781,13,13), (88,-24,1785,6,7), (93,-2,1783,1.2,1.5)),
    )
    for i, stations in enumerate(waves):
        lock(s, f'linyu_HairFrontalCurl_{i}', stations, 'x', 'hair', ridges=1, steps=4)
    s.sweep('linyu_HairLooseCurl_L', [
        (24,-80,1781), (43,-120,1754), (68,-86,1712), (74,-59,1733),
    ], 6, 4.5, 'hair', tip=.12, segs=20)
    s.sweep('linyu_HairLooseCurl_R', [
        (-16,-92,1767), (-41,-104,1743), (-64,-98,1733), (-68,-84,1740),
    ], 5, 4, 'hair', tip=.12, segs=20)
    for i, (x, z, tilt, start, finish) in enumerate((
        (-69, 1763, -7, -39, 92), (-48, 1799, -6, -58, 87),
        (-25, 1812, 9, -45, 84), (1, 1820, 11, -71, 95),
        (29, 1812, 12, -56, 95), (58, 1788, 18, -68, 105),
    )):
        lock(s, f'linyu_HairCrownCurl_{i}', [
            (x+tilt*.30, start, z-22, 5, 4),
            (x+tilt*.70, start+17, z-5, 14, 13, 22),
            (x+tilt, -12, z+3, 19, 15, 14),
            (x+tilt*.53, 25, z+4, 19, 16, -12),
            (x+tilt*.18, 60, z-7, 16, 13, -11),
            (x-tilt*.40, finish-4, z-23, 10, 10, 16),
            (x-tilt*.46, finish, z-29, 2, 3),
        ], 'y', 'hair', ridges=1, steps=4)
    for sign, side in ((1, 'L'), (-1, 'R')):
        for i in range(3):
            z = 1700 + 21 * i
            x = sign * (78 + (i == 1) * 3)
            lock(s, f'linyu_HairTempleWave_{i}_{side}', [
                (x-sign*10, -48+i*2, z-4, 2, 2, 23*sign),
                (x-sign*5, -22, z+9, 10, 12, 14*sign),
                (x+sign*3, 13+i*5, z+14, 11, 11, 19*sign),
                (x-sign*1, 43, z+10, 11, 9, -12*sign),
                (x-sign*8, 65+i*4, z-3, 8, 8, -15*sign),
                (x-sign*15, 83+i*4, z-12, 2, 3),
            ], 'y', 'hair', ridges=1, steps=3)
    for index in range(-2, 3):
        x = index * 23
        lock(s, f'linyu_HairNape_{index+2}', [
            (x*.79, 82-abs(index)*6, 1618+4*abs(index), 2, 3),
            (x*.94, 95-abs(index)*7, 1639, 13, 12, 9*index),
            (x, 108-abs(index)*5, 1674, 19, 17, 11*index),
            (x-4, 104-abs(index)*4, 1714, 18, 16),
        ], mat='hair', ridges=1, steps=3)


def low_ponytail(s):
    base(s)
    s.section('Head/Parted Hair')
    for sign, side in ((1, 'L'), (-1, 'R')):
        for i in range(4):
            length = 14 if sign == 1 else 0
            lock(s, f'zhiqing_HairCombed_{i}_{side}', [
                (-13+sign*(8+i*12), -84+i*9, 1778-i*13, 3, 3, sign*14),
                (sign*(29+i*16), -63+i*7, 1794-i*17, 17, 16, sign*18),
                (sign*(38+i*13), -18+i*5, 1805-i*20, 21-i*2, 15, sign*17),
                (sign*(41+i*13), 45, 1800-i*26, 18, 14, -sign*19),
                (sign*(25+i*10), 84, 1769-i*23, 16, 12, -sign*21),
                (sign*(11+i*4), 111-i*2, 1716-i*24+length, 6, 7, -sign*28),
            ], 'y', 'hair', ridges=1, steps=4)
        lock(s, f'zhiqing_HairSideLock_{side}', [
            (sign*69, -32, 1622-(sign == 1)*22, .6, .75),
            (sign*74, -42, 1648, 3.4, 4.5),
            (sign*72, -50, 1682, 6.5, 7, sign*10),
            (sign*63, -68, 1720, 9, 11, sign*20),
            (sign*42-5, -87, 1756, 16, 13, sign*25),
            (-9+sign*13, -80, 1776, 13, 12, sign*10),
        ], ridges=1)
        s.sweep(f'zhiqing_HairCheekWisp_{side}', [
            (sign*42-6, -80, 1754), (sign*79, -73, 1720),
            (sign*81, -42, 1660), (sign*68, -45, 1626-(sign == 1)*29),
        ], 2.5, 2.8, 'combed', tip=.22, segs=19)
        s.orb(f'zhiqing_HeadShellStud_{side}', (sign*77, -11, 1648), (4.7, 5.5, 5.8), 'tool')
    s.section('Head/Gathered Nape')
    for i in range(-3, 4):
        x = i * 18
        spread = abs(i)
        lock(s, f'zhiqing_HairRearPanel_{i+3}', [
            (5+x*.45, 108-spread*2, 1629, 5, 6, 14*i),
            (8+x*.82, 119-spread*2, 1658, 13, 11, 11*i),
            (7+x*1.13, 124-spread*5, 1691, 17, 10, 8*i),
            (8+x*1.18, 124-spread*7, 1727, 17, 11, -8*i),
            (7+x*1.17, 108-spread*5, 1766-spread*3, 15, 11, -5*i),
            (4+x*.84, 77-spread*3, 1804-spread*5, 9, 11, -3*i),
            (3+x*.70, 50-spread*3, 1817-spread*8, 3, 4),
        ], mat='hair', ridges=1, steps=4)
    s.section('Head/Low Ponytail')
    # The wrapped knot sits under the occiput. The tail falls back clear of the collar.
    s.orb('zhiqing_HairLowGather', (4, 90, 1638), (45, 46, 34), 'hair', rot=(27, 8, -9))
    for i in range(-2, 3):
        lock(s, f'zhiqing_HairPonyLock_{i+2}', [
            (10 + i*9, 106, 1645+i*2, 13, 10, 9*i),
            (5 + i*13, 132-abs(i)*2, 1609, 17, 16, -13+4*i),
            (-21 + i*15, 150-abs(i)*4, 1566, 20, 18, -13+6*i),
            (-43 + i*14, 162+i*4, 1519, 17, 19, -8+5*i),
            (-56+i*12, 169+i*4, 1469+i*2, 15, 14, 6*i),
            (-70+i*10, 184+i*5, 1426+abs(i)*8, 10, 11, 5*i),
            (-95+i*9, 203+i*5, 1391+abs(i)*13+i*5, .9, 1.2),
        ], mat='hair' if i % 2 == 0 else 'combed', ridges=1, steps=4)
    s.orb('zhiqing_HeadPonyRibbonKnot', (4, 132, 1618), (38, 24, 12), 'fold', rot=(21, -8, -11))
    for sign, side in ((1, 'L'), (-1, 'R')):
        s.ribbon(f'zhiqing_HeadPonyRibbonFold_{side}', [
            (sign*18, 143, 1617, 2, 2, 10),
            (sign*31, 153, 1624, 2*sign, 1.5, 12),
            (sign*46, 160, 1629-sign*3, 2*sign, 2, 12),
            (sign*60, 159, 1628-sign*5, 2*sign, 2, 8),
            (sign*67, 156, 1624-sign*6, 1*sign, 1.5, 3.5),
        ], 'fold', 3.5, False, 4)
        s.ribbon(f'zhiqing_HeadPonyRibbonTail_{side}', [
            (sign*19, 148, 1618, sign*5, 3, 3),
            (sign*29, 162, 1587, sign*8, 2, 3),
            (sign*48-8, 172, 1555, sign*10, 2.5, 5),
            (sign*63-22, 185-sign*7, 1528-sign*14, sign*9, 4, 5),
            (sign*69-34, 203-sign*8, 1507-sign*26, sign*5, 4, 3),
        ], 'fold', 3.8, False, 4)


def neckline(s, name):
    s.section('Body/Neck')
    s.spindle(name+'_Neck', [
        (0, 10, 1459, 57, 51), (0, 10, 1490, 54, 48),
        (0, 9, 1517, 43, 42), (0, 8, 1555, 38, 37),
        (0, 12, 1590, 41, 40), (0, 12, 1623, 40, 39),
        (0, 12, 1647, 27, 28),
    ], 'porcelain', steps=4, count=32)
    collar_rows = []
    for i in range(8):
        t = i / 7
        row = []
        for j in range(38):
            a = .16 + (TAU-.32)*j/37
            back = (1-cos(a))*.5
            if s.female:
                z = 1485 + (t*(15+26*back)) + 8*back
            else:
                z = 1490 + (t*(17+43*back)) + 5*back
            w = 67 - 19*t
            d = 58 - 11*t
            row.append((w*sin(a), 10-d*cos(a), z))
        collar_rows.append(row)
    s.section('Clothes/Collar')
    s.sheet(name+'_TorsoStandCollar', collar_rows, 6, 'fold', 76)
    s.wire(name+'_TorsoCollarBinding', collar_rows[-1], 1.95, 'edge', 1)


def windbreaker(s):
    name = 'linyu'
    s.section('Clothes/Windbreaker')
    coat = Cut([
        (1032, 0, 9, 150, 88, 99, .86), (1043, 0, 9, 156, 91, 101, .88),
        (1083, 0, 8, 162, 98, 104, .87), (1155, 0, 8, 147, 94, 98, .87),
        (1220, 0, 6, 156, 101, 96, .87), (1293, 0, 2, 172, 110, 102, .89),
        (1374, 0, 2, 192, 109, 105, .89), (1432, 0, 5, 198, 97, 106, .91),
        (1466, 0, 7, 178, 90, 98, .93), (1491, 0, 9, 108, 71, 84, .96),
        (1510, 0, 11, 57, 54, 62, .98),
    ], [(1069, 29, 18, 6, -.61), (1090, -65, 17, 7, .68), (1167, -81, 25, -3, -.49),
        (1201, 73, 15, 4, .54), (1267, -65, 41, 4, -.25), (1390, 49, 27, 4, .38)])
    coat.loft(s, name+'_TorsoWindbreaker', 'robe')
    for sign, side in ((1, 'L'), (-1, 'R')):
        def half(rows):
            return [(z, min(a*sign, b*sign), max(a*sign, b*sign), swell)
                    for z, a, b, swell in rows]

        coat.panel(s, f'{name}_TorsoRaglanYoke_{side}', half([
            (1320, 69, 98, .6), (1358, 52, 110, 2), (1428, 38, 119, 2),
            (1464, 29, 127, 2), (1485, 17, 140, .75), (1505, 12, 78, 0),
        ]), 'fold', lift=1.25, thickness=5)
        coat.line(s, f'{name}_TorsoRaglanSeam_{side}',
                  [(z, sign*a) for z, a in [(1320, 70), (1358, 53), (1428, 39), (1464, 30), (1490, 17)]],
                  1.55, 'edge', lift=2.6)
        coat.panel(s, f'{name}_TorsoPocket_{side}', half([
            (1082, 50, 57, .3), (1109, 42, 50, .6), (1138, 37, 44, .67),
            (1169, 32, 37, .35),
        ]), 'under', lift=1.5, thickness=5)
        coat.line(s, f'{name}_TorsoPocketSeam_{side}',
                  [(1082, 54*sign), (1109, 47*sign), (1138, 41*sign), (1169, 35*sign)],
                  1.45, 'edge', lift=3.2)
    coat.panel(s, name+'_TorsoZipTape', [
        (1038, -3, 4, 0), (1136, -4, 4, 0), (1320, -2.7, 2.7, 0),
        (1418, -3, 3, .2), (1509, -5, 5, 0),
    ], 'under', lift=1.5, thickness=5)
    coat.line(s, name+'_TorsoZipChain', [(1039, 0), (1120, .1), (1310, 0), (1420, 0), (1506, 0)],
              2.0, 'edge', lift=3.8)
    fitting(s, name+'_TorsoZipSlider', coat.point(1471, 1.2, 4), (12, 7, 29), 'tool', -8)
    s.loft(name+'_TorsoElasticHemming', [
        (z, [coat.point(z, i * 7.5, lift)[:2] for i in range(48)])
        for z, lift in [(1029, -.5), (1035, 3.7), (1046, 4.6), (1058, 2.0), (1060, -.7)]
    ], 'fold', 74)
    # Raised thread crest on the heart side, drawn as two short tide lines.
    for j in range(2):
        coat.line(s, f'{name}_TorsoWaveEmbroidery_{j}_L',
                  [(1360+j*9, 13), (1363+j*9, 16), (1362+j*9, 19),
                   (1357+j*9, 22), (1357+j*9, 25), (1360+j*9, 28)], 1.45, 'edge', lift=.8)


def short_jacket(s):
    name = 'zhiqing'
    s.section('Clothes/Cropped Jacket')
    top = Cut([
        (1080, 0, 9, 136, 80, 89, .90), (1101, 0, 8, 137, 80, 91, .89),
        (1172, 0, 10, 128, 76, 84, .89), (1222, 0, 8, 132, 85, 86, .91),
        (1300, 0, 4, 153, 99, 93, .90), (1353, 0, 1, 169, 111, 101, .90),
        (1413, 0, 4, 175, 103, 104, .91), (1459, 0, 9, 153, 87, 97, .94),
        (1487, 0, 11, 108, 72, 85, .96), (1510, 0, 11, 55, 49, 61, .97),
    ])
    top.loft(s, name+'_TorsoCottonUnderlayer', 'under')
    coat = Cut([
        (1173, 0, 8, 133, 81, 89, .88), (1182, 0, 8, 145, 86, 92, .89),
        (1218, 0, 8, 140, 90, 94, .90), (1277, 0, 6, 153, 104, 101, .88),
        (1327, 0, 3, 174, 117, 110, .87), (1369, 0, 2, 178, 116, 111, .88),
        (1420, 0, 5, 184, 104, 108, .90), (1458, 0, 8, 171, 90, 98, .94),
        (1485, 0, 10, 113, 75, 87, .95), (1512, 0, 10, 58, 48, 62, .96),
    ], [(1205, -45, 16, 4.5, -.51), (1224, 58, 17, 4.5, .38),
        (1266, 99, 29, 6.2, -.22), (1335, -74, 31, -3, .28)])
    coat.loft(s, name+'_TorsoCroppedJacket', 'robe')
    s.loft(name+'_TorsoCroppedHem', [
        (z, [coat.point(z, i*7.5, lift)[:2] for i in range(48)])
        for z, lift in [(1171, 0), (1176, 4.5), (1184, 4.6), (1190, 1.3), (1194, -.6)]
    ], 'edge', 73)
    coat.panel(s, name+'_TorsoAsymmetricPlacket', [
        (1178, -16, -7, 0), (1216, -8, 2, .4), (1312, 2, 12, 1.1),
        (1380, 14, 23, 1.5), (1445, 28, 39, .4), (1484, 20, 34, 0),
        (1505, 5, 19, .0),
    ], 'fold', lift=2, thickness=6)
    coat.line(s, name+'_TorsoPlacketEdging',
              [(1179, -7), (1216, 2), (1312, 12), (1380, 23), (1445, 39), (1484, 34), (1505, 19)],
              1.6, 'edge', lift=3.0)
    for z, a in ((1206, -7), (1302, 5), (1403, 27), (1462, 29), (1493, 20)):
        x, y, _ = coat.point(z, a, 2.4)
        fitting(s, f'{name}_TorsoShellSnap_{z}', (x, y, z), (15, 7.6, 14), 'tool', 4)
    for sign, side in ((1, 'L'), (-1, 'R')):
        coat.line(s, f'{name}_TorsoTopstitch_{side}', [
            (1189, sign*72), (1241, sign*67), (1287, sign*60),
            (1351, sign*61), (1416, sign*57), (1457, sign*52),
        ], 1.35, 'edge', lift=1.0)
    # Small facing and stamped shell on the left patch pocket.
    coat.panel(s, name+'_TorsoPatchPocket_L', [
        (1254, 33, 43, .6), (1260, 28, 48, 1), (1301, 24, 50, 2.4),
        (1317, 23, 51, .8),
    ], 'edge', lift=1.45, thickness=5)
    coat.line(s, name+'_TorsoPatchPocketBinding_L', [(1313, 24), (1317, 35), (1317, 50)],
              2.0, 'fold', lift=3.0)


def sleeves(s, name):
    for sign, side in ((1, 'L'), (-1, 'R')):
        # Keep the hands a palm away from the hip. The elbows bend slightly forward.
        if s.female:
            wrist = (265*sign, -24, 971)
            sleeve = Cut([
                (1263, sign*224, 1, 40, 39, 43, .94), (1284, sign*223, 1, 48, 44, 48, .91),
                (1325, sign*214, 1, 50, 49, 50, .93), (1380, sign*199, 3, 53, 52, 55, .91),
                (1431, sign*182, 6, 60, 55, 61, .90), (1462, sign*169, 9, 51, 49, 54, .94),
                (1483, sign*142, 11, 20, 27, 29, .98),
            ], [(1291, sign*29, 13, 3, .22), (1345, -60*sign, 19, 3, -.21)])
            cuff_range = ((1261, -.5), (1267, 2.4), (1280, 2.5), (1288, -.5))
            fore = Cut([
                (973, wrist[0], -24, 22, 23, 21, 1), (1006, sign*262, -20, 23, 24, 22, .96),
                (1061, sign*255, -13, 30, 28, 28, .94), (1121, sign*247, -2, 37, 32, 35, .95),
                (1168, sign*239, 4, 36, 33, 36, .95), (1200, sign*232, 5, 36, 31, 34, .94),
                (1241, sign*226, 5, 37, 32, 36, .95), (1286, sign*222, 4, 39, 35, 39, .95),
                (1314, sign*215, 4, 41, 37, 41, .94),
            ])
        else:
            wrist = (287*sign, -18, 945)
            sleeve = Cut([
                (1177, sign*251, 6, 41, 43, 43, .93), (1215, sign*245, 10, 48, 45, 50, .92),
                (1272, sign*232, 9, 55, 51, 55, .91), (1332, sign*214, 6, 59, 58, 60, .90),
                (1385, sign*202, 5, 62, 63, 63, .91), (1432, sign*190, 7, 65, 63, 68, .92),
                (1473, sign*170, 10, 54, 54, 60, .96), (1489, sign*149, 10, 24, 31, 34, .97),
            ], [(1219, 31*sign, 17, 4.2, .25), (1243, -52*sign, 19, 3.6, -.31)])
            fore = Cut([
                (948, wrist[0], -18, 27, 28, 27, .96), (978, sign*284, -11, 32, 34, 33, .94),
                (1020, sign*278, -8, 40, 38, 40, .92), (1090, sign*267, -1, 46, 43, 47, .94),
                (1148, sign*258, 5, 44, 43, 47, .93), (1177, sign*251, 6, 41, 43, 43, .93),
                (1215, sign*245, 10, 47.5, 44.5, 49.5, .92),
            ], [(977, -37*sign, 13, 3.9, -.21), (1142, 22*sign, 18, 3.7, .26)])
            cuff_range = ((942, -.5), (948, 1.9), (957, 4.1), (972, 3.9), (982, -1))
        s.section('Clothes/Sleeves/'+side)
        if s.female:
            sleeve.loft(s, f'{name}_UpperArmSleeve_{side}', 'robe', count=36)
            fore.loft(s, f'{name}_ForearmSkin_{side}', 'porcelain', count=36)
        else:
            sleeve.sections = [row for row in fore.sections if row[0] < sleeve.sections[0][0]] + sleeve.sections
            sleeve.folds = (*fore.folds, *sleeve.folds)
            sleeve.loft(s, f'{name}_UpperArmWindbreakerSleeve_{side}', 'robe', count=36)
            sleeve.panel(s, f'{name}_UpperArmShoulderPanel_{side}', [
                (1261, -28, 26, .5), (1327, -39, 44, 1.4), (1390, -51, 56, 1.8),
                (1437, -65, 69, 1.5), (1470, -55, 58, 0),
            ], 'fold', lift=1, thickness=5)
        base_cut = sleeve if s.female else fore
        arm = 'UpperArm' if s.female else 'Forearm'
        s.loft(f'{name}_{arm}SleeveCuff_{side}', [
            (z, [base_cut.point(z, j*10, lift)[:2] for j in range(36)])
            for z, lift in cuff_range
        ], 'edge' if s.female else 'fold', 72)
        hand(s, f'{name}_Hand_{side}', wrist, (sign*.055, -.057, -1),
             (sign*-.93, -.35, 0), pose='relaxed', scale=.92 if s.female else .995, side=side)
        if side == 'L' and not s.female:
            s.section('Clothes/Kite Cord')
            loop = [fore.point(950 + 3*sin(TAU*j/40), j*9, 1.5) for j in range(41)]
            s.wire(name+'_ForearmKiteCord_L', loop, 2.25, 'edge', 1)
            x, y, z = loop[0]
            s.orb(name+'_ForearmKiteCordKnot_L', (x+2, y-1, z), (7, 5, 5), 'edge')
            for i in range(2):
                s.sweep(f'{name}_ForearmKiteCordEnd_{i}_L', [
                    (x+2, y-1, z), (x+10+i*4, y-9, z-13),
                    (x+13+i*11, y-7-i*5, z-24+i*4), (x+12+i*17, y-4-i*6, z-30+i*7),
                ], 2.05, 1.7, 'edge', tip=.65, segs=12)


def pant_leg(s, name, sign, cut, hips):
    """Ease the upper leg into one half of the shared waist profile."""
    start, join = (826, 967) if s.female else (811, 958)

    def point(z, angle):
        x, y, _ = cut.point(z, angle * sign)
        t = max(0, min(1, (z-start) / (join-start)))
        t = t*t*(3-2*t)
        if angle <= 180:
            hx, hy, _ = hips.point(z, angle * sign)
            hx -= sign * .45
        else:
            _, hy, _ = hips.point(z, angle * sign)
            hx = -sign*(.45 + .42*abs(sin(angle*TAU/360)))
        return (x+(hx-x)*t, y+(hy-y)*t, z)

    heights = {row[0] for row in cut.sections if row[0] < join}
    heights.update(row[0] for row in hips.sections if row[0] >= start)
    s.loft(name, [(z, [point(z, i*9)[:2] for i in range(40)]) for z in sorted(heights)], 'fold')
    return point


def legs(s, name):
    s.section('Clothes/Waist')
    hips = Cut([
        (850, 0, 8, 155, 75, 81, .89), (908, 0, 8, 158, 82, 89, .88),
        (955, 0, 8, 164, 86, 94, .90), (998, 0, 9, 167, 87, 96, .92),
        (1032, 0, 8, 161, 86, 96, .93), (1074, 0, 9, 149, 81, 92, .93),
        (1099, 0, 8, 139, 77, 89, .92), (1118, 0, 8, 133, 74, 85, .92),
    ] if s.female else [
        (830, 0, 9, 173, 72, 83, .88), (900, 0, 9, 168, 85, 94, .88),
        (950, 0, 8, 166, 93, 102, .90), (981, 0, 8, 163, 95, 102, .92),
        (1014, 0, 9, 156, 91, 102, .91), (1051, 0, 9, 149, 90, 99, .91),
    ], [(1022, 40, 18, 4, .3), (1008, -56, 14, 4.7, -.27)])
    pant_legs = []
    if s.female:
        s.loft(name+'_PelvisWaistband', [
            (z, [hips.point(z, j*7.5, lift)[:2] for j in range(48)])
            for z, lift in [(1090, -.2), (1094, 3.2), (1112, 4.0), (1117, .5)]
        ], 'edge', 68)
        for sign, side in ((1, 'L'), (-1, 'R')):
            hips.line(s, f'{name}_PelvisSlashPocket_{side}', [
                (982, 64*sign), (1010, 58*sign), (1037, 52*sign), (1070, 45*sign),
            ], 2.3, 'groove', lift=1)

    for sign, side in ((1, 'L'), (-1, 'R')):
        s.section('Clothes/Legs/'+side)
        # Same centre at the matching thigh/shin stations so the bent knee stays covered.
        if s.female:
            thigh = Cut([
                (483, sign*106, -12, 47, 44, 49, .95), (524, sign*104, -13, 50, 47, 53, .94),
                (583, sign*100, -9, 53, 51, 54, .93), (676, sign*97, -4, 60, 56, 62, .93),
                (754, sign*90, 4, 67, 63, 71, .93), (869, sign*83, 7, 76, 74, 82, .93),
                (942, sign*78, 9, 77, 77, 83, .92), (989, sign*73, 9, 77, 72, 78, .93),
                (1038, sign*65, 9, 62, 64, 73, .93),
            ], [(809, 62*sign, 26, 4.6, .37), (902, -58*sign, 23, 4.5, .53)])
            shin = Cut([
                (209, sign*116, 7, 36, 32, 34, .96), (262, sign*112, 8, 42, 38, 43, .94),
                (336, sign*110, 7, 47, 42, 50, .94), (399, sign*108, 1, 48, 44, 54, .95),
                (483, sign*106, -12, 47, 44, 49, .95), (524, sign*104, -13, 50, 47, 53, .94),
            ], [(273, 43*sign, 14, 3.7, -.31), (393, 39*sign, 19, 3.2, .32)])
            thigh.sections = [row for row in shin.sections if row[0] < thigh.sections[0][0]] + thigh.sections
            thigh.folds = (*shin.folds, *thigh.folds)
            leg = f'_{name}_pants_leg_{side}'
            point = pant_leg(s, leg, sign, thigh, hips)
            pant_legs.append(leg)
            s.loft(f'{name}_ShinTrouserTurnup_{side}', [
                (z, [shin.point(z, j*9, lift)[:2] for j in range(40)])
                for z, lift in [(205, -.6), (210, 2), (217, 4), (234, 4), (243, 1.1), (249, -.6)]
            ], 'edge', 70)
            s.wire(f'{name}_ThighTrouserOutseam_{side}', [
                point(z, a) for z, a in [(223, 117), (315, 112), (420, 108), (510, 112),
                                        (610, 107), (739, 102), (888, 98), (967, 95)]
            ], 1.65, 'edge', 3)
            s.spindle(f'{name}_ShinAnkle_{side}', [
                (sign*118, 9, 67, 39, 37), (sign*117, 9, 100, 34, 37),
                (sign*117, 9, 124, 32, 34), (sign*116, 9, 168, 32, 33),
                (sign*116, 8, 213, 36.5, 36), (sign*114, 8, 246, 34, 34),
            ], 'porcelain', count=32)
        else:
            thigh = Cut([
                (555, sign*118, -15, 58, 50, 55, .91), (574, sign*117, -15, 62, 54, 58, .93),
                (640, sign*112, -10, 64, 62, 65, .92), (714, sign*107, -4, 67, 69, 74, .93),
                (788, sign*99, 3, 74, 77, 79, .93), (856, sign*92, 7, 81, 81, 86, .93),
                (923, sign*83, 9, 85, 86, 89, .91), (964, sign*80, 8, 82, 83, 89, .91),
                (988, sign*69, 8, 77, 73, 79, .91), (1010, sign*66, 8, 64, 63, 70, .91),
            ], [(576, 33*sign, 12, 4.6, .30), (712, 66*sign, 19, 4.7, .29),
                (801, 98*sign, 23, 5.5, -.28), (885, -33*sign, 21, 6, -.53)])
            leg = f'_{name}_pants_leg_{side}'
            pant_leg(s, leg, sign, thigh, hips)
            pant_legs.append(leg)
            thigh.panel(s, f'{name}_ThighVentPanel_{side}', [
                (561, 78 * sign, 112 * sign, 0), (583, 76 * sign, 112 * sign, .6),
                (669, 82 * sign, 116 * sign, .75), (751, 88 * sign, 115 * sign, .8),
                (811, 91 * sign, 111 * sign, 0),
            ], 'under', lift=1.4, thickness=5)
            s.loft(f'{name}_ThighHemFacing_{side}', [
                (z, [thigh.point(z, j*9, lift)[:2] for j in range(40)])
                for z, lift in [(552, -.6), (556, 2.1), (562, 2.6), (567, 1.1), (571, -.5)]
            ], 'edge', 70)
            s.spindle(f'{name}_ShinCalf_{side}', [
                (sign*129, 10, 72, 39, 38), (sign*128, 10, 113, 35, 38),
                (sign*127, 9, 156, 35, 37), (sign*126, 7, 213, 39, 39),
                (sign*125, 7, 279, 44, 45), (sign*123, 9, 346, 53, 51),
                (sign*121, 7, 399, 53, 54), (sign*120, 3, 454, 48, 49),
                (sign*120, -9, 510, 49, 47), (sign*119, -15, 549, 51, 48),
                (sign*118, -13, 585, 55, 53), (sign*116, -12, 607, 55, 53),
            ], 'porcelain', count=36)
        shoe(s, name, sign, side)

    s.section('Clothes/Legs')
    style = 'Trouser' if s.female else 'BoardShort'
    # The operands are already in scaled source coordinates.
    scale = s.scale
    try:
        s.scale = 1.
        first, second = pant_legs
        s.part(name+'_Pelvis'+style, f'{first} | add({second})', 'fold', 82)
    finally:
        s.scale = scale


def shoe(s, name, sign, side):
    s.section('Clothes/Shoes/'+side)
    # The first stations are squared canvas or foam toe boxes, tapering into the vamp.
    x = (118 if s.female else 129) * sign
    w = 46 if s.female else 51
    d = 101 if s.female else 111
    trainer = Cut([
        (0, x+sign*3, -39, w*.93, d*.95, 65, .72),
        (3, x+sign*3, -40, w, d, 68, .72),
        (13, x+sign*3, -40, w*1.02, d*1.015, 68, .74),
        (23, x+sign*3, -40, w, d, 67, .75),
        (35, x+sign*3, -41, w*.95, d*.98, 65, .76),
        (48, x+sign*2, -37, w*.92, d*.95, 61, .76),
        (61, x+sign*2, -28, w*.87, d*.89, 55, .79),
        (76, x+sign*1.7, -16, w*.82, d*.76, 48, .85),
        (91, x+sign*.8, -2, w*.72, d*.59, 44, .90),
        (105, x, 7, w*.70, d*.47, 42, .94),
        (115, x, 9, w*.71, d*.35, 40, .95),
        (120, x, 9, w*.70, d*.32, 36, .96),
    ])
    # The mesh rests on the sole plane. Mild toe turnout matches the ankle.
    a = sign*.145
    def turn(point):
        u, v, z = point
        u -= x
        return (u*cos(a)-v*sin(a)+x, u*sin(a)+v*cos(a), z)

    def ring(z, lift=0):
        return [turn(trainer.point(z, i * 7.5, lift)) for i in range(48)]

    def sole(name_, zs, material):
        s.loft(f'{name}_Boot{name_}_{side}', [
            (z, [p[:2] for p in ring(z)]) for z in zs
        ], material, 72)

    sole('Outsole', (0, 2, 4, 8, 13, 16), 'groove')
    sole('Midsole', (14, 16, 20, 24, 29, 32), 'edge')
    sole('Canvas' if s.female else 'ReinforcedUpper',
         [z for z, *_ in trainer.sections if z >= 29], 'robe' if s.female else 'fold')
    s.wire(f'{name}_BootMidsoleBinding_{side}', ring(26, .45) + ring(26, .45)[:1], 1.7, 'fold', 1)
    s.sheet(f'{name}_BootToeBumper_{side}', [
        [turn(trainer.point(z, angle, 1)) for angle in range(-68, 69, 8)]
        for z in (32, 35, 41, 46, 49)
    ], 4.2, 'edge', 74)
    for edge_sign, edge in ((1, 'Outer'), (-1, 'Inner')):
        s.wire(f'{name}_Boot{edge}QuarterSeam_{side}',
               [turn(trainer.point(z, sign*edge_sign*t, .9))
                for z, t in ((45, 72), (55, 65), (69, 56), (88, 51), (108, 57))],
               1.4, 'edge')
    for i, z in enumerate((69, 77, 86, 95, 104)):
        angle = 29 - 1.5*i
        s.wire(f'{name}_BootLace_{i}_{side}', [
            turn(trainer.point(z+offset, theta, 1.6))
            for offset, theta in ((1, -angle), (0, -angle/2), (0, 0), (0, angle/2), (1, angle))
        ], 2.5, 'edge', 2)
    sock = Cut([
        (109, x, 9, w*.695, 36, 38, .98), (118, x, 9, w*.741, 38, 41, .98),
        (135, x, 10, w*.745, 39, 41, .99), (146 if s.female else 159, x, 10, w*.704, 39, 40, .99),
    ])
    sock.loft(s, f'{name}_BootAnkleSock_{side}', 'edge' if s.female else 'under', count=36)


def dress(s):
    """Add the independent summer silhouette to the shared adult portrait."""
    if s.female:
        low_ponytail(s)
        short_jacket(s)
    else:
        short_curls(s)
        windbreaker(s)
    neckline(s, s.name)
    sleeves(s, s.name)
    legs(s, s.name)
