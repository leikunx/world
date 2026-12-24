"""At-grade court paths. The plan shows short crossings between the
residential gates. Keep the central shaded strips separate from the path."""

from math import sin, cos
import json
from pathlib import Path
import cv2
import numpy as np


def residential_walks(land, pt, path, entrances, wings):
    roads = json.loads(
        (Path(__file__).resolve().parents[2] / "data/survey/residential-streets.json").read_text()
    )

    def curve(anchors, width, cover):
        # Short quadratic fillets at the bends of the campus roads.
        points = [anchors[0]]
        for a, b, c in zip(anchors, anchors[1:], anchors[2:]):
            for t in np.linspace(0, 1, 10):
                points.append(
                    tuple(
                        b[k] + 0.5 * ((a[k] - b[k]) * (1 - t) ** 2 + (c[k] - b[k]) * t**2)
                        for k in (0, 1)
                    )
                )
        path(points + [anchors[-1]], width, cover)

    def street(road):
        points, width = road["anchors"], road["width"]
        curve(points, width + 3.8, 2)
        curve(points, width, 3)

    # P 19–24, J23-13/16–19. Most of the cross walk is paved, with a
    # central strip of shade trees cut at the pairs of facing entrances.
    for x, a, b in [
        (885, -344, -275),
        (899, -340, -275),
        (925, -332, -270),
        (953, -335, -270),
        (980, -333, -270),
        (1006, -334, -271),
        (911, -252, -183),
        (938, -256, -183),
        (967, -258, -183),
        (995, -253, -183),
        (1025, -252, -184),
        (1050, -229, -185),
        (909, -170, -96),
        (935, -170, -97),
        (962, -170, -97),
        (991, -170, -97),
        (1018, -170, -97),
        (1045, -170, -97),
        (933, -91, -52),
        (960, -91, -52),
        (988, -91, -52),
    ]:
        path([(x, a), (x - 1.4, b)], 2.9, 2)
    path([(888, -345), (914, -343), (937, -334), (983, -333), (1007, -337)], 3.5, 2)
    for a, b in [(946, 955), (1028, 1038)]:
        path([(a, -159), (a, -177), (b, -177), (b, -190)], 4.9, 2)
    # P 16–18. A continuous footpath, inboard of the campus boundary.
    path(
        [
            (892, -61),
            (920, -49),
            (963, -49),
            (1014, -51),
            (1070, -51),
            (1113, -55),
            (1119, -91),
            (1115, -129),
        ],
        3.1,
        2,
    )
    path([(1090, -93), (1090, -60), (1100, -53)], 3, 2)
    # P 38–41. The paved approaches to Nan'an and Nanguang meet the
    # residential paths, not the projected roofs on the oblique map.
    path([(-690, 41), (-677, 36), (-670, 24), (-651, 13), (-629, 6)], 3.2, 2)
    path([(-695, -76), (-673, -85), (-655, -99), (-633, -108)], 3.6, 2)
    # Separate the inter-building lawns from the service aisles. The
    # undifferentiated survey paving includes the shadows of the wings.
    for x, west, east in [
        (897, -334, -292),
        (924, -326, -288),
        (954, -326, -289),
        (981, -325, -286),
        (937, -248, -203),
        (969, -248, -203),
        (994, -245, -202),
        (1027, -245, -200),
        (934, -153, -112),
        (964, -153, -113),
        (994, -152, -109),
        (1015, -152, -110),
        (1045, -151, -112),
        (933, -78, -62),
        (961, -78, -62),
        (989, -78, -63),
    ]:
        path([(x, west), (x - 1, east)], 4.7, 1)
        path([(x + 3.7, west - 2.2), (x + 2.7, east + 2.2)], 2.2, 2)

    # Qinye 1–7: Zhishan avenue is west of the short wings. Lingyun Rd
    # curves towards it, with a pedestrian return along the eastern edge.
    # P 17: the eastern green margin is inside the perimeter walk.
    path([(953, -55), (986, -55), (1019, -56), (1041, -57)], 4.35, 1)
    for x in [908, 935, 963, 989, 1015]:
        path([(x, -91), (x, -84), (x + 1, -57), (x, -49)], 2.7, 2)
    street(roads[0])
    curve(
        [
            (1075, -156),
            (1094, -152),
            (1112, -153),
            (1119, -138),
            (1118, -95),
            (1113, -52),
            (1088, -50),
        ],
        3.5,
        2,
    )
    path([(1088, -116), (1087, -96), (1088, -49)], 3, 2)
    path([(1078, -96), (1117, -96)], 3, 2)
    # F43/J23-22. Graded garden with a clearing, not dense upland forest.
    lawn = np.array(
        [
            pt(*q)
            for q in [
                (885, -492),
                (898, -473),
                (910, -454),
                (921, -442),
                (897, -426),
                (883, -445),
                (887, -463),
            ]
        ],
        np.int32,
    )
    mask = np.zeros_like(land)
    cv2.fillPoly(mask, [lawn], 1)
    land[(mask != 0) & (land == 12)] = 1
    curve([(876, -430), (890, -445), (888, -467), (883, -487)], 2.5, 2)
    curve([(900, -438), (896, -446), (896, -458), (903, -466)], 2.2, 2)

    # J23-28. Sidewalks run between the tree beds and the grass banks.
    curve(
        [
            (508, -466),
            (501, -446),
            (514, -424),
            (530, -419),
            (547, -426),
            (566, -438),
            (584, -429),
            (596, -415),
        ],
        3,
        2,
    )
    path([(534, -420), (544, -428), (557, -428), (565, -432)], 2.7, 2)
    curve([(544, -365), (556, -369), (578, -377), (591, -389)], 3.5, 2)
    # P 35–41: Nan'guang Road divides the two southern courts and
    # continues to the tunnel bend. The hill road passes on the other side.
    # The isometric survey projects asphalt into the roofline. Remove
    # the duplicated classified strip before drawing the curved street.
    mask.fill(0)
    poly = [
        (-641, -131),
        (-566, -112),
        (-488, -59),
        (-409, -28),
        (-324, 102),
        (-351, 127),
        (-427, -3),
        (-494, -16),
        (-598, -86),
        (-643, -107),
    ]
    cv2.fillPoly(mask, [np.array([pt(*q) for q in poly], np.int32)], 1)
    land[(mask != 0) & (land == 3)] = 1
    # The southern entrance runs between the curve of the stadium
    # and the first row of residences. Remove the old through-building chord.
    mask.fill(0)
    cv2.rectangle(mask, pt(-489, 13), pt(-475, 81), 1, -1)
    land[(mask != 0) & ((land == 3) | (land == 13))] = 2
    curve([(-695, -88), (-678, -84), (-661, -89), (-627, -109), (-602, -117)], 3, 2)
    curve([(-681, -71), (-673, -94), (-663, -99), (-642, -110)], 3, 2)
    path([(-701, -128), (-684, -101), (-676, -91)], 2.8, 2)
    path([(-670, -155), (-650, -121), (-633, -102)], 2.8, 2)
    path([(-616, -89), (-598, -58), (-589, -32)], 2.6, 2)
    path([(-592, -101), (-572, -67), (-555, -50)], 2.8, 2)
    curve([(-773, -136), (-745, -152), (-719, -154), (-706, -135)], 2.9, 2)
    curve([(-786, -79), (-759, -92), (-741, -101), (-713, -117)], 3.4, 2)
    curve([(-765, -13), (-735, -35), (-713, -50), (-687, -65)], 3.25, 2)
    curve([(-732, -72), (-722, -51), (-693, -65)], 3.3, 2)
    curve([(-706, -10), (-687, -26), (-671, -28), (-663, -52)], 3, 2)

    # Paths from the dormitories meet the inside walk at the foot of
    # the hill. Asphalt takes precedence at the pedestrian intersections.
    curve([(-488, -36), (-474, -29), (-448, -18), (-428, -7), (-404, 7), (-394, 26)], 3.25, 2)
    curve([(-451, -20), (-432, -49), (-427, -65)], 3, 2)
    # Continue the footway on the inside of the eastern hairpin and
    # along the garden faces of the three broken pedestrian strips.
    # The walking line follows the building, independently of the street.
    # The separation from the wall and the setback at the ends are estimates.
    strips = {
        "nanguang-b-7": (-1, 2.95),
        "nanguang-a-3": (1, 3.85),
        "nanan-1": (-1, 3.85),
        "ruogu-2": (1, 3.85),
    }
    for wing in wings:
        if wing["id"] not in strips:
            continue
        side, setback = strips[wing["id"]]
        c, s = cos(wing["yaw"]), sin(wing["yaw"])
        v = side * (wing["d"] / 2 + setback)
        length = wing["w"] / 2 + 4
        path(
            [(wing["x"] + c * u + s * v, wing["z"] - s * u + c * v) for u in (-length, length)],
            3.1,
            2,
        )
    curve([(-391, 42), (-384, 48), (-377, 57), (-373, 64)], 3, 2)
    path([(-348, 105), (-341, 109)], 3, 2)
    street(roads[1])
    street(roads[2])
    # Use 0.7 m of clearance at the edge to prevent individual tufts from
    # growing through the apron after the 75 cm grid has been filtered.
    for p in entrances:
        c, s = cos(p["yaw"]), sin(p["yaw"])
        w = min(7.6, p["w"] - 0.5) / 2 + 1.05
        corners = [
            pt(p["x"] + c * u + s * v, p["z"] - s * u + c * v)
            for u, v in [(-w, 0), (w, 0), (w, p["end"] + 0.65), (-w, p["end"] + 0.65)]
        ]
        cv2.fillConvexPoly(land, np.array(corners, np.int32), 2)
