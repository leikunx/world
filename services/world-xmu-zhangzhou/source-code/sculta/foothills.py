"""Campus plan, southern quarter (39–44). Interpolate the surveyed street
centrelines. Cover the old isometric shadows only inside this neighbourhood."""

from pathlib import Path
import json
from math import cos, sin
import cv2
import numpy as np


def curve(polyline):
    points = [polyline[0]]
    for a, b, c in zip(polyline, polyline[1:], polyline[2:]):
        for t in np.linspace(0, 1, 15):
            points.append(
                tuple(
                    b[k] + 0.5 * ((a[k] - b[k]) * (1 - t) ** 2 + (c[k] - b[k]) * t**2)
                    for k in (0, 1)
                )
            )
    return points + [polyline[-1]]


def foothills(land, pt, path):
    settings = json.loads(
        (Path(__file__).resolve().parents[2] / "data/survey/foothills.json").read_text()
    )

    def polygon(points, kind):
        cv2.fillPoly(land, [np.array([pt(*v) for v in points], np.int32)], kind)

    # The former map predates the apartment podium. Keep the surveyed
    # boundary bend, but remove the old road across the new foundations.
    mask = np.zeros_like(land)
    def mask_polygon(poly):
        cv2.fillPoly(mask,[np.array([pt(*v) for v in poly],np.int32)],1)
    mask_polygon([(-971,-338),(-952,-339),(-930,-323),(-913,-282),(-882,-209),(-981,-211)])
    # Erase the disconnected duplicate approach below the road portals.
    mask_polygon([(-744,-201),(-714,-234),(-680,-253),(-693,-212),(-728,-182)])
    mask_polygon([(-632,-322),(-540,-358),(-498,-316),(-564,-290),(-616,-276)])
    mask_polygon([(-756,-180),(-751,-229),(-726,-253),(-604,-345),
                  (-575,-362),(-536,-346),(-579,-309),(-703,-211),(-730,-181)])
    land[(mask!=0)&((land==3)|(land==2)|(land==13))]=12
    # The podium is a garden, not the forest on the earlier map.
    polygon(
        [
            (-1021, -175),
            (-1002, -253),
            (-970, -305),
            (-936, -313),
            (-918, -294),
            (-935, -176),
        ],
        1,
    )
    for x, z, w, d, yaw in settings["courts"]:
        c, s = cos(yaw), sin(yaw)

        def loc(u, v):
            return x + c * u + s * v, z - s * u + c * v

        polygon(
            [
                loc(i * (w / 2 + 2.1), j * (d / 2 + 2.5))
                for i, j in ((-1, -1), (-1, 1), (1, 1), (1, -1))
            ],
            2,
        )
    path(
        [
            (-986, -182),
            (-970, -184),
            (-964, -218),
            (-958, -262),
            (-954, -294),
            (-944, -312),
        ],
        3.15,
        2,
    )
    path([(-965, -217), (-953, -215)], 3, 2)
    path([(-956, -273), (-942, -272)], 3, 2)
    path([(-965, -239), (-973, -240), (-991, -246)], 2.2, 2)
    path([(-952, -197), (-963, -198), (-974, -195)], 2.1, 2)
    path([(-1005, -163), (-1027, -162), (-1033, -115), (-1032, -85)], 2.8, 2)
    path([(-1161, -189), (-1159, -219), (-1148, -232), (-1113, -230)], 2.8, 2)
    # P 42 and EW17. Only the pedestrian apron and public edge of
    # the courtyard have reliable surface evidence. Leave a green strip.
    polygon([(-939,-70),(-849,4),(-840,29),(-867,51),(-954,26)],1)
    polygon([(-944,-51),(-929,-62),(-850,9),(-875,39),(-953,15)],2)
    path([(-953,-26),(-942,-24),(-930,-22)],17.1,2)
    path([(-958,12),(-947,20),(-873,40),(-856,43),(-835,75)],3.6,2)
    path([(-958,14),(-966,41),(-968,54)],4.4,2)
    # P 43, J25. Semicircular widening around the common pavilion.
    cv2.circle(land,pt(-1034,-88.5),20,2,-1)
    path([(-1034,-89),(-1035,-72)],15,2)
    for x,z in [(-1034,-88.5),(-1034,-84.4)]:
        cv2.circle(land,pt(x,z),13,2,-1)
    # Keep the building courts accessible, including the unchanged entrance
    # walks. No masked area is used as a collision override.
    through = land == 3
    for w in settings["streets"].values():
        if w["width"] >= 4:
            path(curve(w["anchors"]), w["width"] + (5.4 if w["width"] == 6.6 else 3.1), 2)
    # At-grade intersections retain the through carriageways. New
    # sidewalks end at the kerb on each side of the existing street.
    land[through] = 3
    for w in sorted(settings["streets"].values(), key=lambda road:road["width"]):
        path(curve(w["anchors"]), w["width"], 3 if w["width"] >= 4 else 2)
    for x, z, r in [
        (-411, -312, 8.2),
        (-741, -165, 5.7),
        (-925, -184, 7.4),
        (-947, -78, 4.7),
    ]:
        cv2.circle(land, pt(x, z), round(r / 0.75), 3, -1)
