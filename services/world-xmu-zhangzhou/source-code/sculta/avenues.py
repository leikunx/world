"""At-grade road junctions on P and the rectified XMU chart M.

Do not extend either end of a side road across the pedestrian boundary.
The waterfront and the central library plaza have their own surface type.
"""

import json
from pathlib import Path
import cv2
import numpy as np
from foothills import curve


def avenues(land, pt, box, path):
    source = Path(__file__).resolve().parents[2] / "data/survey/avenues.json"
    roads = json.loads(source.read_text())
    original = land.copy()
    # M shows a separate public carriageway outside the boundary.
    # Preserve the gate openings, not the tree silhouettes baked into it.
    def verge(points):
        path(curve(points), 32.8, 1)
        path(curve(points), 25.5, 2)
        path(curve(points), 21.6, 3)

    verge([(-1162, 8), (-1100, 37), (-1035, 64), (-967, 88),
           (-917, 101), (-821, 127), (-731, 148), (-631, 168),
           (-520, 181), (-420, 184), (-325, 184)])
    verge([(409,184),(489,183),(550,176),(604,163),(670,134),
           (777,70),(833,34),(891,13),(975,-5),(1033,-4),(1106,5)])
    # Verge-facing paved edge and grass strip alongside the residential wing.
    path([(-1061, 28),(-1025, 39),(-986, 46),(-966, 54)],7.8,2)
    path([(-1061, 36),(-1025, 47),(-986, 54),(-968, 61)],4.3,1)
    # The parallel shaded links on the lake side remain pedestrian paths.
    path([(-156,-114),(-163,-138),(-169,-162),(-176,-191),(-184,-223),
          (-191,-251),(-201,-275),(-202,-294),(-201,-319),(-204,-341),
          (-215,-375),(-237,-410),(-256,-429),(-262,-442)], 4.35,2)
    path([(-234,-402),(-246,-409),(-256,-432)],2.2,2)
    path([(-204,-248),(-194,-248),(-173,-246)],2.57,2)
    path([(-165,-141),(-176,-132),(-191,-129),(-204,-104)],3.16,2)
    # Continuous approach to the road bridge at Nanqiao from either side.
    path([(361,-122),(361,-145),(361,-195)],12.5,2)
    path([(361,-121),(361,-144),(361,-195)],7,3)
    path([(361,-93),(361,-84)],7,3)
    # Retain the narrower side approach and passage on the shore.
    path([(351,-126),(351,-148),(354,-174)],3.55,2)


    def refresh(points, kind=1):
        area = np.zeros_like(land)
        cv2.fillPoly(area, [np.array([pt(*p) for p in points], np.int32)], 1)
        land[(area != 0) & ((land == 3) | (land == 13))] = kind

    # The former oblique road edges left an extra spur to the baseball
    # diamond and a second end of the avenue along the pale outer margin.
    refresh([
        (344, 123), (475, 115), (520, 104), (553, 94), (603, 58), (632, 72),
        (710, 26), (784, -14), (810, -26), (813, -7), (719, 52),
        (651, 95), (577, 132), (494, 151), (345, 153)
    ])
    refresh([(-940, 56), (-775, 74), (-614, 106), (-471, 118), (-385, 128),
             (-385, 154), (-587, 143), (-769, 111), (-940, 73)])
    for x in (-204, 361):
        # On P the T ends short of the east verge of the avenue.
        box(x - 7, x + 7, 144, 159, 1)
    # P 10 to 12. Classifier picked out both the dark tree shadows and
    # the unbroken classroom roads as tarmac. Retain only the centreline.
    refresh([(-305,-428),(-249,-459),(-199,-489),(-124,-548),(-92,-568),
             (-67,-590),(14,-593),(86,-562),(117,-520),(94,-510),(1,-561),
             (-76,-549),(-141,-495),(-202,-452),(-272,-428)],12)
    refresh([(91,-517),(119,-494),(161,-379),(221,-337),(290,-313),
             (347,-339),(380,-349),(385,-337),(310,-287),(223,-290),
             (151,-340),(111,-400),(83,-509)])
    # P 30-34, 12. Keep the separate Zijin Road below Fengting.
    refresh([(373,-357),(413,-393),(510,-515),(555,-548),(616,-546),
             (723,-495),(800,-467),(818,-428),(799,-424),(736,-457),
             (647,-479),(567,-516),(506,-465),(398,-340)],1)
    # The two turquoise slivers on M inside buildings 10 are the reflected
    # glazing (J16-08). Both courtyards are dry on P and in the photograph.
    roi = (slice(pt(0,-552)[1], pt(0,-468)[1]), slice(pt(-28,0)[0], pt(54,0)[0]))
    for layer in [land, original]:
        layer[roi][layer[roi] == 4] = 1

    # Building 10 has a continuous elliptical forecourt (P, F26, J16-08).
    # The lawn reaches the foot of the tower. The outer branch leaves it
    # towards the engineering school, beyond the third round stair tower.
    def polygon(points, kind):
        cv2.fillPoly(land, [np.array([pt(*p) for p in points], np.int32)], kind)

    polygon([(-50,-451),(-25,-461),(0,-457),(17,-433),(25,-408),
             (15,-386),(-21,-365),(-48,-425)], 1)
    oval = [(-20 + 31*np.cos(t),-415 + 43*np.sin(t))
            for t in np.linspace(-1.75, 1.43, 77)]
    path([(-50,-456),(-33,-458),*oval,(-22,-372)], 5.2, 2)
    path([(-23,-459),(-23,-476)], 8, 2)
    path([(-1,-450),(10,-459),(18,-466)], 4.4, 2)
    path([(7,-437),(25,-445),(38,-444)], 4, 2)
    path([(11,-424),(33,-427),(42,-427)], 3.6, 2)
    path(curve([(10,-402),(48,-399),(86,-397),(112,-399),(133,-402)]),4.9,2)
    # 095, VR3 and P. Two parallel branches from the bend, a planted
    # divider at the far end, a return walk beside the short building.
    # Keep the pond by the practice fairway across the forest, not here.
    path(curve([(87,-526),(104,-515),(119,-522),(135,-532),(153,-544),(161,-550)]),5.2,2)
    path([(103,-515),(114,-518),(130,-528),(155,-545),(160,-549)],4.3,2)
    path([(104,-515),(117,-508),(125,-513),(147,-530),(151,-534)],3.7,2)
    path([(147,-530),(150,-535),(148,-541)],3.2,2)
    path([(91,-521),(74,-507),(71,-496),(69,-476),(76,-461),(87,-446),
          (95,-416),(101,-399)],3.4,2)
    path([(6,-513),(15,-531),(38,-561)],3.5,2)
    path([(4,-528),(29,-517),(38,-507)],3.5,2)
    path([(2,-562),(17,-544),(32,-548),(52,-556)],3.5,2)
    path([(98,-398),(108,-377),(115,-351),(140,-359),(157,-364)],4,2)
    path([(13,-353),(15,-370),(24,-379),(40,-379),(56,-372)],4,2)
    path([(45,-366),(52,-337),(60,-321),(72,-316)],6,2)
    # Uphill access to the outdoor auditorium and the teaching approaches.
    path([(-180,-484),(-176,-502),(-164,-518),(-183,-540),(-199,-558)], 4.15, 2)
    path([(-243,-454),(-259,-444),(-256,-429)], 4.2, 2)
    path([(102,-281),(128,-306),(147,-333),(170,-347)],5,2)
    path([(197,-179),(229,-251),(241,-284),(241,-309)],4,2)

    # P 12. Mature woodland covers the inside of the bend, including the
    # shoulder just below the mapped 50 m contour. Preserve all paved cuts.
    mask = np.zeros_like(land)
    grove = [(106,-532),(157,-593),(385,-587),(403,-519),(408,-390),(336,-327),
             (289,-301),(245,-308),(201,-328),(165,-366),(138,-420)]
    cv2.fillPoly(mask, [np.array([pt(*p) for p in grove], np.int32)], 1)
    land[(mask != 0) & (land == 1)] = 12
    # The short outer arm bends around the middle canteen on P.
    refresh([(337,-289),(361,-298),(399,-298),(448,-326),(477,-345),
             (487,-336),(413,-255),(398,-241),(334,-253)], 1)
    polygon([(346,-298),(381,-327),(398,-330),(412,-291),(400,-272),
             (369,-256),(355,-260)], 2)
    path([(366,-320),(395,-341),(424,-373)],3.6,2)
    # P 30. A forecourt along the ground-floor frontage of the end row.
    path([(424,-283),(416,-298),(405,-319),(397,-334),(394,-354)],6.5,2)
    path([(433,-293),(449,-303),(460,-327)],3.7,2)
    path([(474,-340),(455,-383),(432,-414)],4.85,2)
    path([(511,-354),(491,-410),(467,-450)],5,2)
    path([(532,-360),(514,-414),(496,-468)],4.25,2)
    path([(356,-213),(342,-208),(334,-205)],4,2)
    # ZCC 109–111 s, ZCB 126–130 s. The lane between 29 and 31 joins
    # the two parallel streets. The apron in front of the shop is paved.
    path([(389, -352), (395, -344), (405, -324), (418, -300), (424, -285)], 5.28, 2)
    path([(394, -333), (402, -317), (414, -295)], 2.8, 1)
    path([(402, -336), (411, -320), (420, -302)], 2.54, 1)
    path([(407.5, -324), (414.7, -311)], 4.43, 2)
    # J23-28. Short lawn above Zijin Road and a fork past the gable.
    path([(562, -380), (570, -379), (578, -381), (583, -381)], 8.1, 1)
    path([(558,-369),(563,-374),(570,-378),(578,-384),(588,-388)], 2.34, 2)
    path([(575,-382),(581,-377),(589,-376)],2.43,2)
    # The lane meets the through road at grade. Paint the road last.
    carry = land == 3
    for name, v in roads.items():
        if name in ("凌波路教学段", "栖霞路"):
            continue
        path(curve(v["anchors"]), v["width"] + 5, 2)
    # The harbour-side spine and its short public promenades connect
    # the plazas through the four-sided intersections.
    path([(-205, -103), (-189,-107), (-161,-111), (-127,-115)], 13.2, 2)
    path([(125,-110), (195,-101), (268,-95), (342,-88), (361,-88)], 14, 2)
    land[carry] = 3
    for light in [True, False]:
        for name, v in roads.items():
            if (name in ("凌波路教学段", "栖霞路")) == light:
                path(curve(v["anchors"]), v["width"], 2 if light else 3)
    box(-55, 55, 136, 144, 3)
    # ZRG 99–124 s. The axis and both bicycle stands are joined by
    # a continuous pale stone apron. No asphalt strip through the plaza.
    box(-54,54,135,145,2)
    box(-6,6,133,149,2)
    for x,z in [(-204,140),(195,140),(361,140)]:
        box(x-7.5,x+7.5,144.7,146.7,2)
    # Retain both links through the campus gates and the northern flank.
    for x,z,xx,zz in [(-482,103,-482,180),(-969,48,-971,86),(817,-18,803,-61)]:
        path([(x,z),(xx,zz)],6,3)
    # Remain clear of existing lake banks, the track and the pitches.
    protected = np.isin(original, [4, 5, 6, 8, 9, 10])
    land[protected] = original[protected]
