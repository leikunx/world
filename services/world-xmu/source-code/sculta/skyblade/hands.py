"""Anatomical hand forms in millimetres for the Sculta character studies."""

from math import atan2, cos, degrees, dist, hypot, isfinite, sin, sqrt, tau
import re

from forms import interpolate, n, smooth_path, tup


# Each centreline starts inside the palm before crossing the knuckles.
# Local +X points to the thumb, +Y toward the palm and +Z along the hand.
_DIGITS = {
    'open': {
        'thumb': ((14, 2, 21), (27, 5, 39), (45, 8, 57), (55, 11, 78), (64, 17, 102)),
        'index': ((25, 0, 73), (27, -1, 95), (34, -3, 128), (39, -2, 151), (41, 1, 174)),
        'middle': ((6, -1, 79), (6, -3, 101), (7, -5, 141), (8, -4, 165), (8, 0, 185)),
        'ring': ((-12, 0, 74), (-14, -1, 95), (-18, -4, 132), (-23, -3, 154), (-26, 2, 172)),
        'little': ((-28, 2, 64), (-31, 1, 84), (-39, 1, 109), (-44, 3, 128), (-49, 8, 142)),
    },
    'relaxed': {
        'thumb': ((14, 2, 21), (27, 7, 39), (42, 15, 58), (44, 23, 77), (42, 34, 99)),
        'index': ((25, 0, 73), (27, -1, 95), (29, 6, 130), (29, 16, 150), (29, 31, 164)),
        'middle': ((6, -1, 79), (6, -3, 101), (7, 9, 137), (8, 23, 156), (8, 41, 168)),
        'ring': ((-12, 0, 74), (-14, -1, 95), (-15, 12, 127), (-15, 28, 142), (-14, 45, 148)),
        'little': ((-28, 2, 64), (-31, 2, 84), (-33, 15, 108), (-33, 29, 120), (-30, 44, 124)),
    },
    'sword': {
        'thumb': ((14, 2, 21), (27, 8, 39), (39, 21, 58), (25, 34, 79), (1, 39, 97)),
        'index': ((25, 0, 73), (26, -1, 95), (26, -4, 129), (25, -5, 152), (24, -2, 174)),
        'middle': ((6, -1, 79), (6, -3, 101), (6, -4, 141), (7, -4, 165), (7, -1, 185)),
        'ring': ((-12, 0, 74), (-13, 1, 95), (-14, 20, 116), (-12, 40, 114), (-9, 40, 94)),
        'little': ((-28, 2, 64), (-32, 4, 84), (-35, 18, 101), (-33, 34, 97), (-30, 35, 81)),
    },
}

# Half-width and thickness at the root, knuckles and distal pad.
_RADII = {
    'thumb': ((9, 10), (14, 12.3), (11.3, 10.7), (9.9, 8.7), (9.2, 8.5)),
    'index': ((10.8, 11.9), (10.1, 10.7), (9.2, 8.9), (7.6, 7.6), (7.4, 7.5)),
    'middle': ((11, 12.3), (10.3, 11.2), (9.7, 9.1), (8.1, 7.9), (7.7, 7.7)),
    'ring': ((10, 11.5), (9.8, 10.1), (8.6, 8.3), (7.6, 7.2), (7.3, 7.1)),
    'little': ((9, 10.2), (8.7, 9.1), (7.6, 7.5), (6.6, 6.3), (6.2, 6.5)),
}

# Station, lateral centre, lateral half-width, dorsal depth, palmar depth.
_PALM = (
    (-9, 0, 23.4, 15.6, 17),
    (0, 0, 24, 15, 17),
    (14, 0, 26.5, 14.2, 17.5),
    (30, 0, 32, 14, 20),
    (48, .4, 39, 14.3, 21),
    (64, 1, 41, 14.2, 18),
    (76, 1.5, 39, 13.5, 14.2),
    (87, 4, 34.5, 10, 10.4),
    (96, 9, 22, 6.8, 7),
    (100, 8, 11, 3.4, 4),
)


def _cross(a, b):
    ax, ay, az = a
    bx, by, bz = b
    return ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx


def _unit(vector):
    magnitude = sqrt(sum(component * component for component in vector))
    if not isfinite(magnitude) or magnitude < 1e-8:
        raise ValueError('A hand needs a nonzero direction and a distinct palm normal')
    return tuple(component / magnitude for component in vector)


def _placement(wrist, direction, normal, side, scale):
    forward = _unit(direction)
    across = _unit(_cross(_unit(normal), forward))
    palmar = _cross(forward, across)

    horizontal = hypot(*across[:2])
    pitch = atan2(-across[2], horizontal)
    if horizontal < 1e-8:
        roll, yaw = 0, atan2(-palmar[0], palmar[1])
    else:
        roll = atan2(palmar[2], forward[2])
        yaw = atan2(across[1], across[0])

    lateral_scale = -scale if side == 'R' else scale
    transform = ['scale' + tup((lateral_scale, scale, scale))] if (lateral_scale, scale) != (1, 1) else []
    for axis, angle in enumerate((roll, pitch, yaw)):
        if abs(angle) > 1e-8:
            transform.append('rot' + tup(degrees(angle) if i == axis else 0 for i in range(3)))
    transform.append('move' + tup(wrist))
    return ' | '.join(transform)


def _loft(rings):
    sections = ',\n'.join('  (' + n(z) + ',[' + ','.join(tup(point) for point in loop) + '])'
                            for z, loop in rings)
    return 'loft([\n' + sections + '\n],exact=true)'


def _palm():
    rings = []
    for z, x, span, back, palm in interpolate(_PALM, 3):
        loop = []
        for i in range(28):
            u, v = cos(tau * i / 28), sin(tau * i / 28)
            depth = back if v < 0 else palm
            # The thenar and hypothenar rise beside a shallow central palm.
            mound = max(0, 1 - abs(z - 43) / 43) * max(0, v) * u * u
            loop.append((x + span * u, depth * v + mound * (7 if u > 0 else 4)))
        rings.append((z, loop))
    return _loft(rings)


def _folded_path(points):
    path = [points[0]]
    joints = [0]
    for previous, joint, following in zip(points, points[1:], points[2:]):
        # Rounded turns leave room for the inner skin of tightly folded joints.
        start = tuple(.53 * center + .47 * end for center, end in zip(joint, previous))
        finish = tuple(.53 * center + .47 * end for center, end in zip(joint, following))
        joints.append(len(path) + 4)
        for step in range(9):
            t = step / 8
            path.append(tuple((1 - t)**2 * a + 2 * t * (1 - t) * b + t*t * c
                              for a, b, c in zip(start, joint, finish)))
    joints.append(len(path))
    path.append(points[-1])
    return path, joints


def _digit(points, radii, folded):
    if folded:
        path, joints = _folded_path(points)
    else:
        steps = 5
        path, joints = smooth_path(points, steps), range(0, len(points) * steps, steps)
    distances = [0]
    for start, end in zip(path, path[1:]):
        distances.append(distances[-1] + dist(start, end))

    # The distal phalanx has a broad pad and a round terminal cap.
    length = distances[-1]
    width, depth = radii[-1]
    stations = []
    for i, (width_at_joint, depth_at_joint) in enumerate(radii[:-1]):
        position = distances[joints[i]]
        if i > 1:
            span = position - distances[joints[i - 1]]
            stations.append((position - .40 * span, .92 * width_at_joint, .94 * depth_at_joint))
        stations.append((position, width_at_joint, depth_at_joint))
    stations += [(length - 1.18 * depth, width, depth), (length - .57 * depth, .86 * width, .86 * depth),
                 (length - .20 * depth, .57 * width, .57 * depth), (length, .095 * width, .095 * depth)]
    rings = []
    for z, width, depth in interpolate(stations, 2):
        loop = [(width * cos(tau * i / 16), depth * sin(tau * i / 16)) for i in range(16)]
        rings.append((z, loop))
    return _loft(rings) + ' | deform("curve",path=[' + ','.join(tup(point) for point in path) + '],axis=z)'


def hand(s, prefix, wrist, direction, normal, pose='relaxed', scale=1, side='R', *, mat='porcelain'):
    """Add a gypsum hand at the wrist centre with direction toward the fingertips.

    The palm normal is projected perpendicular to direction. Side is the
    character's own left or right, and scale is applied about the wrist.
    """
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_]*', prefix):
        raise ValueError('A hand prefix must be an ASCII Sculta identifier')
    if pose not in _DIGITS or side not in ('L', 'R') or not isfinite(scale) or scale <= 0:
        raise ValueError('Expected a hand pose, side L/R and positive scale')

    transform = _placement(wrist, direction, normal, side, scale)
    group, after = s.group, s.after
    s.section('Hands')
    try:
        operations = []
        for name, points in _DIGITS[pose].items():
            solid = f'_{prefix}_{name}'
            folded = pose == 'sword' and name in ('ring', 'little')
            s.lines.append(solid + ' = ' + _digit(points, _RADII[name], folded))
            operations.append(f'add({solid})')
        s.part(prefix + '_skin', ' | '.join([_palm(), *operations]), mat, 89, transform)
    finally:
        s.group, s.after = group, after
