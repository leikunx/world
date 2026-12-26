"""Joint locations follow the tailoring profiles in source-code/sculta/skyblade."""

from mathutils import Vector

SERIES = {
    "lanyu": "jet", "qingxian": "jet",
    "linling": "mech",
    "lingchuan": "sword", "tingxue": "sword",
    "yanfei": "fox", "qitang": "fox",
    "chenzhou": "night", "yelan": "night",
    "linyu": "sea", "zhiqing": "sea",
}
FEMALE = {"qingxian", "linling", "tingxue", "qitang", "yelan", "zhiqing"}

# Shoulder, elbow, wrist, hip, knee, ankle and toe. Source units are mm.
JOINTS = {
    "lanyu": (
        ((184, -2, 1441), (254, 19, 1183), (292, -34, 970),
         (76, -9, 1001), (106, -72, 602), (104, -46, 129), (122, -181, 38)),
        ((-184, 14, 1441), (-254, 37, 1170), (-282, 9, 940),
         (-76, 10, 1001), (-106, 19, 602), (-104, 45, 129), (-145, -83, 38)),
    ),
    "qingxian": (
        ((163, 5, 1428), (246, -2, 1184), (287, -22, 956),
         (70, 4, 990), (99, -41, 576), (102, -17, 118), (115, -111, 45)),
        ((-163, 5, 1428), (-246, -2, 1176), (-287, -8, 943),
         (-70, 4, 990), (-99, -11, 576), (-102, 13, 118), (-115, -81, 45)),
    ),
    "linling": (
        ((177, 6, 1438), (214, 9, 1207), (249, -10, 980),
         (74, 0, 997), (103, -19, 574), (112, -12, 147), (115, -125, 35)),
        ((-177, 6, 1438), (-214, 9, 1207), (-249, -10, 980),
         (-74, 28, 997), (-103, 9, 574), (-112, 16, 147), (-115, -97, 35)),
    ),
    "lingchuan": (
        ((180, 27, 1418), (255, 111, 1250), (155, 201, 1114),
         (85, 21, 999), (110, 34, 667), (181, 2, 127), (210, -121, 32)),
        ((-180, 7, 1424), (-279, -44, 1190), (-306, -182, 1276),
         (-59, 21, 999), (-110, -7, 667), (-181, 2, 127), (-220, -119, 32)),
    ),
    "tingxue": (
        ((159, 3, 1442), (289, -58, 1388), (458, -95, 1444),
         (53, 12, 1000), (85, 42, 562), (118, 1, 112), (156, -108, 31)),
        ((-145, 4, 1427), (-257, 24, 1309), (-413, 42, 1180),
         (-68, 12, 1001), (-101, 39, 561), (-125, 0, 112), (-104, -110, 31)),
    ),
    "yanfei": (
        ((174, 9, 1439), (232, 3, 1198), (268, -14, 954),
         (81, 13, 1000), (105, 0, 502), (105, 5, 115), (120, -99, 28)),
    ),
    "qitang": (
        ((151, 10, 1436), (212, 1, 1197), (249, -14, 951),
         (69, 13, 1000), (93, 0, 502), (93, 5, 115), (108, -99, 28)),
    ),
    "chenzhou": (
        ((180, 9, 1440), (259, 0, 1225), (310, -4, 1015),
         (82, 12, 995), (102, 0, 522), (109, 7, 128), (122, -106, 42)),
    ),
    "yelan": (
        ((161, 7, 1444), (224, 0, 1230), (259, -4, 1018),
         (75, 9, 1005), (93, -1, 521), (100, 3, 131), (111, -98, 42)),
    ),
    "linyu": (
        ((188, 7, 1434), (246, 10, 1205), (287, -18, 945),
         (86, 9, 945), (120, -9, 510), (129, 9, 107), (153, -144, 33)),
    ),
    "zhiqing": (
        ((176, 7, 1443), (232, 5, 1200), (265, -24, 971),
         (78, 9, 970), (104, -13, 524), (117, 9, 106), (139, -134, 32)),
    ),
}
JOINT_NAMES = ("UpperArm", "Forearm", "Hand", "Thigh", "Shin", "Boot", "Toe")
ASYMMETRIC_HANDS = {
    "lanyu": (((.05, -.15, -1), (-.98, -.15, 0)),
              ((-.09, -.05, -1), (.98, -.2, 0))),
    "lingchuan": (((-.83, -.04, -.556), (-.14, -.93, .45)),
                  ((.23, -.49, .84), (.8, -.6, -.16))),
    "tingxue": (((1, -.18, .18), (.12, -.39, .92)),
                ((-.66, .28, -.72), (.27, -.94, -.30))),
}
FINGER_AXES = {
    "jet": (.1, -.12, -1), "mech": (.11, -.07, -1),
    "fox": (.13, -.12, -1), "night": (.11, -.09, -.99),
    "sea": (.055, -.057, -1),
}
PALMS = {
    "jet": (-1, -.22, 0), "mech": (-.93, -.35, 0),
    "fox": (-1, -.22, 0), "night": (-.88, -.45, 0),
    "sea": (-.93, -.35, 0),
}


def contact_points(parts, side):
    sign = 1 if side == "L" else -1
    points = [
        vertex.co.copy()
        for part in parts
        if part.minimum.z < .004 and part.maximum.z < .19 and part.center.x * sign > .035
        for vertex in part.object.data.vertices
        if vertex.co.z < .004
    ]
    if not points:
        return None
    tip = min(point.y for point in points)
    heel = max(point.y for point in points)

    def centroid(extreme):
        row = [point for point in points if abs(point.y - extreme) < .009]
        center = sum(row, Vector()) / len(row)
        center.z = 0
        return center

    return centroid(heel), centroid(tip)


def measurements(character, parts):
    mm = .000936 if character in FEMALE else .001
    left, *right = JOINTS[character]
    right = right[0] if right else [(-x, y, z) for x, y, z in left]
    result = {}
    for side, joints in zip(("L", "R"), (left, right)):
        for name, xyz in zip(JOINT_NAMES, joints):
            result[f"{name}_{side}"] = Vector(xyz) * mm
    for ix, (side, sign) in enumerate((("L", 1), ("R", -1))):
        wrist = result[f"Hand_{side}"]
        if character in ASYMMETRIC_HANDS:
            finger, palm = ASYMMETRIC_HANDS[character][ix]
        else:
            series = SERIES[character]
            fx, fy, fz = FINGER_AXES[series]
            px, py, pz = PALMS[series]
            finger, palm = (fx * sign, fy, fz), (px * sign, py, pz)
        result[f"Palm_{side}"] = tuple(Vector(palm).normalized())
        result[f"Fingertip_{side}"] = wrist + Vector(finger).normalized() * (145 * mm)
        contacts = contact_points(parts, side)
        if contacts:
            result[f"Heel_{side}"], result[f"ToeSole_{side}"] = (tuple(contact) for contact in contacts)

    hips = (result["Thigh_L"] + result["Thigh_R"]) * .5
    face = next(part for part in parts if part.name == "facial_planes")
    neck = next((part for part in parts if part.name.endswith("neck")), None)
    neck_y = neck.center.y if neck else 10 * mm
    crown_z = face.maximum.z + 13 * mm
    head_z = face.minimum.z - 27 * mm
    result.update({
        "Pelvis": hips + Vector((0, 0, 22 * mm)),
        "Torso": hips + Vector((0, -7 * mm, 129 * mm)),
        "Head": Vector((0, neck_y, head_z)),
        "Crown": Vector((0, neck_y, crown_z)),
        "Pack": Vector((0, 165 * mm, 1235 * mm)),
        "HairBack": Vector((0, 75 * mm, head_z + 88 * mm)),
        "HairTip": Vector((0, 191 * mm, head_z - 354 * mm)),
        "Sash": Vector((0, 105 * mm, hips.z + 60 * mm)),
        "SashTip": Vector((0, 281 * mm, hips.z - 250 * mm)),
    })
    for side, sign in (("L", 1), ("R", -1)):
        hip = result[f"Thigh_{side}"]
        knee = result[f"Shin_{side}"]
        result[f"Coat_{side}"] = hip + Vector((sign * 72 * mm, 0, 54 * mm))
        result[f"CoatTip_{side}"] = knee + Vector((sign * 47 * mm, 115 * mm, -62 * mm))
        # The game generates its view-dependent jet at local -Y.
        if character == "lanyu":
            outlet = (sign * 175, 199, 1094)
            direction = Vector((-sign * .138, -.122, .983))
        else:
            outlet = {
                "qingxian": (sign * 151, 172, 1134),
                "linling": (sign * 108, 170, 1080),
            }.get(character, (sign * 145, 130, 1150))
            direction = Vector((0, 0, 1))
        result[f"Jet_{side}"] = Vector(outlet) * mm
        result[f"JetTip_{side}"] = result[f"Jet_{side}"] + direction * (.085 * mm / .001)

    return result
