"""Two detachable fantasy flying-sword props for the Siming riders."""

from math import cos, sin, tau

from forms import interpolate, ring_at


# X, negative/positive edge widths, flat crown half-width, crown Z, depth, Y drift.
LINGCHUAN_BLADE = (
    (-855, 72, 72, 42, -9, 27, 0),
    (-809, 112, 112, 64, -2, 38, 0),
    (-733, 131, 131, 76, 0, 39, 0),
    (-565, 128, 128, 74, 0, 37, 0),
    (-400, 126, 126, 85, 0, 36, 0),
    (400, 126, 121, 84, 0, 33, 0),
    (542, 120, 120, 69, 0, 32, 0),
    (780, 116, 116, 64, -1, 30, 0),
    (1020, 108, 108, 49, -2, 26, 0),
    (1175, 94, 94, 37, -3, 21, 0),
    (1295, 68, 68, 26, -4, 16, 0),
    (1418, 32, 32, 13, -7, 9, 0),
    (1490, 1.2, 1.2, .52, -11, 1.6, 0),
)

TINGXUE_BLADE = (
    (-855, 60, 62, 37, -8, 22, -3),
    (-795, 94, 88, 56, -3, 34, -4),
    (-700, 126, 113, 71, 0, 36, -2),
    (-560, 127, 125, 73, 0, 34, 0),
    (-400, 115, 127, 83, 0, 33, 0),
    (400, 113, 123, 81, 0, 29, 0),
    (535, 107, 115, 66, 0, 28, 0),
    (690, 100, 106, 59, -1, 26, -2),
    (860, 91, 107, 51, -3, 23, -3),
    (1040, 77, 94, 43, -5, 20, 2),
    (1190, 61, 69, 30, -7, 16, 10),
    (1330, 43, 40, 18, -8, 12, 22),
    (1422, 26, 18, 10, -10, 8, 32),
    (1490, 1.2, 1.2, .52, -12, 1.6, 42),
)


def _edge_stations(width, crown, height, depth):
    """Pairs of distance from the centerline and elevation on the upper bevel."""
    return (
        (crown, height),
        (crown + .74 * (width - crown), height - .28 * depth),
        (width, height - .50 * depth),
    )


def _blade_section(left, right, crown, height, depth, drift):
    near = _edge_stations(left, crown, height, depth)
    far = _edge_stations(right, crown, height, depth)
    perimeter = [(drift - y, z) for y, z in reversed(near)]
    perimeter += [(drift + y, z) for y, z in far]
    perimeter += [
        (drift + right, height - .54 * depth),
        (drift + .63 * right, height - .84 * depth),
        (drift + .24 * right, height - depth),
        (drift - .24 * left, height - depth),
        (drift - .63 * left, height - .84 * depth),
        (drift - left, height - .54 * depth),
    ]
    return [(-z, y) for y, z in perimeter]


def _blade_relief(s, name, blade, side, keys, material):
    rows = []
    for x, offset, half_width, half_depth in interpolate(keys, 5):
        left, right, crown, height, depth, drift = ring_at(x, blade)
        bevel = _edge_stations(right if side > 0 else left, crown, height, depth)
        face, = ring_at(offset, [(0, height), *bevel])
        rows.append((x, drift + side * offset, face, half_depth, half_width))
    s.spindle(name, rows, material, axis='x', steps=1, count=12)


def _blade(s):
    blade = interpolate(TINGXUE_BLADE if s.female else LINGCHUAN_BLADE, 5)
    s.section('Sword/Blade')
    s.loft('blade', [(x, _blade_section(*profile)) for x, *profile in blade],
           'tool', soft=12, axis='x')
    for side, tag in ((-1, 'front'), (1, 'back')):
        if s.female:
            # Offset feather vanes sweep across the bevel, clear of the deck.
            _blade_relief(s, f'sword_feather_long_{tag}', blade, side, [
                (476, 79, 1, .8), (572, 87, 4, 2.4), (677, 82, 5.5, 3.4),
                (790, 69, 4.5, 2.9), (909, 47, 2.8, 1.8), (1005, 31, .65, .6),
            ], 'edge')
            _blade_relief(s, f'sword_feather_short_{tag}', blade, side, [
                (557, 100, .6, .6), (649, 97, 4, 2), (733, 86, 4.4, 3),
                (812, 64, 3.8, 2.3), (865, 44, .65, .7),
            ], 'porcelain')
            _blade_relief(s, f'sword_feather_heel_{tag}', blade, side, [
                (-740, 47, .9, .7), (-667, 71, 8, 4), (-595, 91, 6.5, 3.5),
                (-527, 102, 4, 2.2), (-452, 106, .65, .6),
            ], 'edge')
        else:
            _blade_relief(s, f'sword_celadon_heel_{tag}', blade, side, [
                (-793, 70, 1, 1), (-709, 86, 6, 3.7), (-527, 89, 6, 3.4),
                (-424, 92, .8, .8),
            ], 'edge')
            _blade_relief(s, f'sword_celadon_tip_{tag}', blade, side, [
                (434, 92, .8, .8), (544, 87, 5.1, 3.7), (686, 78, 4.7, 2.7),
                (949, 67, 4.5, 2.4), (1167, 52, 3, 1.9), (1270, 42, 1, .8),
            ], 'edge')
    if not s.female:
        _blade_relief(s, 'sword_celadon_inset', blade, 1, [
            (558, 0, 1, .55), (599, 0, 11, 2.3), (673, 0, 13, 3.7),
            (750, 0, 10, 2.1), (822, 0, .8, .55),
        ], 'fold')


def _guard(s):
    s.section('Sword/Guard')
    if s.female:
        hub = [(-920, 0, -19, 15, 25), (-894, 0, -16, 21, 44),
               (-863, 0, -13, 22, 51), (-825, 0, -14, 18, 37),
               (-797, 0, -14, 12, 20)]
        outer = [(-914, 21, -17, 10, 14), (-891, 52, -4, 11, 13),
                 (-859, 88, 9, 9, 14), (-819, 118, 13, 8, 11),
                 (-770, 132, 10, 5.8, 7.5), (-712, 128, 5, 3.5, 4.7),
                 (-677, 117, 0, 1.5, 1.8)]
        inner = [(-903, 18, -22, 10, 15), (-861, 43, -16, 9, 16),
                 (-816, 61, -10, 7.9, 12), (-770, 90, -5, 6.5, 10),
                 (-733, 115, 1, 5.4, 8), (-713, 128, 5, 2.1, 4)]
    else:
        hub = [(-929, 0, -22, 15, 30), (-905, 0, -19, 22, 50),
               (-868, 0, -16, 28, 62), (-834, 0, -15, 22, 56),
               (-804, 0, -16, 15, 43), (-779, 0, -18, 8, 28)]
        outer = [(-925, 20, -17, 12, 18), (-902, 65, -7, 11, 14),
                 (-878, 112, 3, 9, 12), (-858, 132, 7, 8, 11),
                 (-826, 135, 8, 7.5, 8), (-790, 135, 1, 4.5, 6),
                 (-759, 128, -6, 2, 2.2)]
        inner = [(-919, 22, -25, 11, 20), (-875, 42, -24, 10, 13),
                 (-838, 68, -20, 9, 12), (-814, 104, -13, 8, 11),
                 (-789, 130, -5, 6.5, 8), (-777, 137, 0, 3, 4)]

    s.spindle('sword_guard_hub', hub, 'under', axis='x')
    if s.female:
        s.orb('sword_jade_seat', (-859, 0, 4), (47, 22, 9), 'edge', (0, -3, 9))
        s.orb('sword_jade_boss', (-858, 0, 10), (34, 14, 9), 'porcelain', (0, -3, 9))
    else:
        s.orb('sword_jade_seat', (-867, 0, 6), (37, 32, 10), 'edge')
        s.orb('sword_jade_boss', (-866, 0, 12), (24, 23, 11), 'fold')
    for side, tag in ((-1, 'front'), (1, 'back')):
        for name, keys, material in [('crown', outer, 'porcelain'), ('return', inner, 'fold')]:
            s.spindle(f'sword_guard_{name}_{tag}',
                      [(x, side * y, z, depth, width) for x, y, z, depth, width in keys],
                      material, axis='x', steps=5, soft=75)


def _hilt(s):
    s.section('Sword/Hilt')
    center = -23 if s.female else -27
    width, depth = (24, 18) if s.female else (27, 21)
    s.spindle('sword_grip', [
        (-1114, 0, center, depth - 2, width - 2), (-1089, 0, center, depth, width),
        (-948, 0, center, depth, width), (-914, 0, center, depth + 2, width + 3),
        (-892, 0, center, depth - 2, width),
    ], 'groove', axis='x')
    s.wire('sword_grip_wrap', [
        (-1092 + 167 * i / 144, width * cos(tau * i / 24), center + depth * sin(tau * i / 24))
        for i in range(145)
    ], 3.8, 'fold', steps=1)
    s.spindle('sword_pommel', [
        (-1158, 0, center - 3, 8, 12), (-1146, 0, center - 1, 19, 24),
        (-1126, 0, center, depth + 4, width + 6), (-1105, 0, center, depth + 1, width + 2),
        (-1094, 0, center, depth - 1, width),
    ], 'porcelain', axis='x')
    for name, x in [('pommel_band', -1107), ('guard_band', -926)]:
        s.spindle(f'sword_{name}', [
            (x - 7, 0, center, depth + 1, width + 2),
            (x - 4, 0, center, depth + 3, width + 4),
            (x + 4, 0, center, depth + 3, width + 4),
            (x + 7, 0, center, depth + 1, width + 2),
        ], 'edge', axis='x')


def _tassel(s):
    s.section('Sword/Tassel')
    s.wire('sword_pommel_eye', [
        (-1159 + 19 * cos(angle), 17 * sin(angle), -32 + 7 * sin(angle))
        for angle in (.39 + (tau - .78) * i / 30 for i in range(31))
    ], 4.3, 'fold', steps=1)
    s.orb('sword_tassel_knot', (-1178, -3, -37), (12, 10, 10), 'edge')
    if s.female:
        streams = (
            [(-1180, -4, -42, 3, 6, 1), (-1194, -31, -58, -5, 9, 5),
             (-1234, -54, -76, -9, 15, 10), (-1280, -87, -95, -7, 11, 12),
             (-1306, -116, -112, -1, 2.3, 3)],
            [(-1182, 3, -43, 5, 4, 0), (-1199, 20, -65, 8, 9, 4),
             (-1248, 13, -100, 5, 13, 5), (-1270, -9, -131, -8, 11, 9),
             (-1297, -26, -155, 2, 3, 3)],
        )
    else:
        streams = (
            [(-1180, -4, -42, 3, 5, 0), (-1190, -14, -57, -4, 7, 6),
             (-1223, -33, -76, -7, 10, 11), (-1267, -51, -90, -5, 9, 9),
             (-1300, -72, -99, -1, 2.4, 2)],
            [(-1180, 3, -42, 4, 5, 1), (-1193, 10, -63, 6, 7, 1),
             (-1210, 3, -101, -5, 9, 4), (-1238, -14, -131, -6, 9, 6),
             (-1274, -25, -151, -2, 3, 2)],
        )
    for name, material, points in zip(('lead', 'trail'), ('fold', 'under'), streams):
        s.ribbon(f'sword_tassel_{name}', points, material, thickness=2.7, trim=False)


def sword(s):
    """Add the rider's sword at the Z=0 sole plane in the shared Sculta scene."""
    _blade(s)
    _guard(s)
    _hilt(s)
    _tassel(s)
