"""Deform each garment with its underlying anatomy and keep hardware rigid."""

from collections import defaultdict
import re

from mathutils import Vector


LATERAL = re.compile(r"(?:^|_)(left|right|l|r)(?=_|\d|$)")
WEIGHT_REGIONS = {
    "head", "rear_hair", "neck", "hand", "jet", "pack", "pelvis", "sash", "coat", "gown",
    "tailcoat", "boot", "leg", "arm", "drape", "shoulder", "suit", "torso",
}
JOINED_BODIES = {"pilot_flight_suit", "fitted_flight_layer", "pelvisboardshort", "pelvistrouser"}


def smooth(low, high, value):
    t = max(0, min(1, (value - low) / (high - low)))
    return t * t * (3 - 2 * t)


def mix(weights_a, weights_b, blend):
    combined = defaultdict(float)
    for name, value in weights_a.items():
        combined[name] += value * (1 - blend)
    for name, value in weights_b.items():
        combined[name] += value * blend
    return combined


def gown_profile(z):
    drop = min(1., max(0., (1.02 - z) / .91))
    return drop, -.013 - .153 * drop**2.3, .009 + .132 * drop


def side_for(part):
    tokens = LATERAL.findall(part.name)
    if tokens:
        return "L" if tokens[-1] in ("l", "left") else "R"
    for section in reversed(part.section):
        group = section.lower()
        if group == "left" or group.endswith(" l"):
            return "L"
        if group == "right" or group.endswith(" r"):
            return "R"
    return "L" if part.center.x > 0 else "R"


def kind(part, landmarks):
    override = part.object.get("roster_weight")
    if override:
        if override not in WEIGHT_REGIONS:
            raise ValueError(f"Unknown weight region {override} on {part.object.name}")
        return override
    name = part.name.removeprefix(f"{part.section[0].lower()}_") if part.section else part.name
    sections = {section.lower() for section in part.section}
    side = side_for(part)
    if "head" in sections or name.startswith(("head", "hair")):
        hair = name.startswith(("hair", "nape", "veil_", "earlock", "pony", "tail", "queue"))
        hair |= bool(sections & {"longhair", "ponytail"})
        return "rear_hair" if hair and part.minimum.z < landmarks["Head"].z + .02 else "head"
    if "neck" in name or "neck" in sections:
        return "neck"
    if name.endswith("_skin") and (("hands" in sections) or "glove" in name or "hand" in name):
        return "hand"
    if name.startswith(("jet_", "jetpod", "pilot_engine_")) or f"engine {side.lower()}" in sections:
        return "jet"
    if "jet pack" in sections or "pack_" in name or "pack" in sections or name.startswith("wing_"):
        return "pack"
    if "swallowtail" in name and any(section.lower() == "yelan" for section in part.section[:1]):
        return "tailcoat"
    if name in JOINED_BODIES:
        return "suit"
    if name.startswith("pelvis"):
        return "pelvis"
    if any(word in name for word in ("foxmask", "hangingfan", "_mask", "_fan", "belt_buckle", "quick_release", "sash_pin")):
        return "pelvis"
    if "sash" in name and any(item in name for item in ("tail", "end", "stream", "trailing")):
        return "sash"
    if sections & {"flying ribbons", "windblown sash ends"}:
        return "sash"
    if (sections & {"skirts", "pleated skirts"} or
            any(item in name for item in ("skirt", "undercoat", "coattail", "coat_tail", "windward_wrap", "leeward_wrap"))):
        return "coat"
    if (name.startswith(("boot_", "shin_", "boot", "shin")) or
            any(item in name for item in ("boot", "ankle", "sole", "tread", "toe_bumper"))):
        return "boot"
    if (name.startswith(("thigh", "knee")) or
            any(item in name for item in ("trouser", "articulated_knee", "map_pocket", "leggings", "leg_wrap"))):
        return "leg"
    if "forearmkitecord" in name:
        return "hand"
    if (sections & {"sleeves", "wind sleeves", "shoulder insignia"} or
            any(item in name for item in ("sleeve", "forearm", "upperarm", "cuff", "shoulder_shell", "pauldron"))):
        return "arm"
    if "shoulder_drape" in name:
        return "drape"
    if "mantle" in name or "shoulder" in name and "harness" not in name:
        return "shoulder"
    return "torso"


class Skin:
    def __init__(self, landmarks):
        self.points = landmarks
        self.unit = (landmarks["Crown"].z - landmarks["Pelvis"].z) / .82
        self.joints = {}
        for side in "LR":
            for first, mid, last in (("UpperArm", "Forearm", "Hand"), ("Thigh", "Shin", "Boot")):
                a, b, c = [landmarks[f"{name}_{side}"] for name in (first, mid, last)]
                proximal = (b - a).normalized()
                distal = (c - b).normalized()
                self.joints[f"{mid}_{side}"] = (b, (proximal + distal).normalized())
                self.joints[f"{last}_{side}"] = (c, distal)

    def vertical(self, point):
        height = self.points["Torso"].z
        return smooth(height - .074 * self.unit, height + .085 * self.unit, point.z)

    def torso(self, point):
        return mix({"Pelvis": 1}, {"Torso": 1}, self.vertical(point))

    def joint_fraction(self, name, point, before, after):
        joint, direction = self.joints[name]
        position = (point - joint).dot(direction)
        return smooth(-before * self.unit, after * self.unit, position)

    def limb(self, point, side, upper, lower, tip):
        upper, lower, tip = [f"{bone}_{side}" for bone in (upper, lower, tip)]
        middle = self.joint_fraction(lower, point, .047, .047)
        distal = self.joint_fraction(tip, point, .018, .024)
        return mix(mix({upper: 1}, {lower: 1}, middle), {tip: 1}, distal)

    def arm(self, point, side):
        upper = self.points[f"UpperArm_{side}"]
        sign = 1 if side == "L" else -1
        reach = (point.x - upper.x) * sign
        blend = smooth(-.065 * self.unit, .018 * self.unit, reach)
        return mix(self.torso(point), self.limb(point, side, "UpperArm", "Forearm", "Hand"), blend)

    def coat(self, point):
        hip = self.points["Pelvis"]
        height = (hip.z - point.z) / self.unit
        drop = smooth(-.04, .29, height)
        left = smooth(-.07 * self.unit, .07 * self.unit, point.x)
        soft = mix({"Coat_R": 1}, {"Coat_L": 1}, left)

        hanging = mix(self.torso(point), soft, drop)
        articulated = []
        for side in "RL":
            hip = self.points[f"Thigh_{side}"]
            knee = self.points[f"Shin_{side}"]
            boot = self.points[f"Boot_{side}"]
            upper, lower = (hip, knee) if point.z >= knee.z else (knee, boot)
            station = min(1., max(0., (point.z - lower.z) / (upper.z - lower.z)))
            center = lower.lerp(upper, station)
            across = point - center
            across.z = 0
            ahead = smooth(.034 * self.unit, -.064 * self.unit, across.y)
            fitted = smooth(.35 * self.unit, .115 * self.unit, across.length)
            onset = smooth(-.025, .157, height)
            # Fit the inward fabric to both legs near each crease; the wider
            # train and detached folds retain secondary motion.
            follow = (.25 + .69 * fitted) * (.51 + .49 * ahead) * onset
            anatomical = self.limb(point, side, "Thigh", "Shin", "Boot")
            articulated.append(mix(hanging, anatomical, follow))
        return mix(*articulated, left)

    def gown(self, point):
        # Project nested fabric onto the same elliptical surface before skinning,
        # so adding clearance between layers does not change how they articulate.
        drop, center_x, center_y = gown_profile(point.z)
        width = .111 + .133 * smooth(.02, .8, drop)
        depth = .091 + .099 * smooth(.02, .83, drop)
        x, y = point.x - center_x, point.y - center_y
        radial = max(.47, ((x / width)**2 + (y / depth)**2)**.5)
        shared = Vector((center_x + x / radial, center_y + y / radial, point.z))
        underlap = (self.points["Pelvis"].z - point.z) / self.unit
        front = smooth(.025, -.067, y / radial)
        support = smooth(.012, .073, underlap) * smooth(.47, .24, underlap) * front
        left = smooth(-.050, .050, shared.x)
        lap = mix({"Thigh_R": 1}, {"Thigh_L": 1}, left)
        return mix(self.coat(shared), lap, .58 * support)

    def weights(self, part, group, side, point):
        if group == "head":
            return {"Head": 1}
        if group == "rear_hair":
            height = self.points["Head"].z
            trailing = .78 if part.minimum.z < height - .14 else .33
            blend = smooth(height + .107, height - .10, point.z)
            return mix({"Head": 1}, {"HairBack": 1}, trailing * blend)
        if group == "neck":
            height = self.points["Head"].z
            blend = smooth(height - .052 * self.unit, height + .03 * self.unit, point.z)
            return mix({"Torso": 1}, {"Head": 1}, blend)
        if group == "hand":
            return {f"Hand_{side}": 1}
        if group == "jet":
            return {f"Jet_{side}": 1}
        if group == "pack":
            return {"Pack": 1}
        if group == "pelvis":
            return {"Pelvis": 1}
        if group == "sash":
            anchor = self.points["Sash"]
            reach = (point - anchor).length
            return mix({"Pelvis": 1}, {"Sash": 1}, smooth(.12, .29, reach))
        if group == "coat":
            return self.coat(point)
        if group == "gown":
            return self.gown(point)
        if group == "tailcoat":
            hip = self.points["Pelvis"].z
            follow = .76 * smooth(hip + .048 * self.unit, hip - .32 * self.unit, point.z)
            return mix({"Pelvis": 1}, {f"Thigh_{side}": 1}, follow)
        if group == "boot":
            bone = f"Boot_{side}"
            # A high boot sleeve flexes with the shin, while the sole is rigid.
            ankle = self.points[bone].z
            fold = smooth(ankle - .033 * self.unit, ankle + .049 * self.unit, point.z)
            return mix({bone: 1}, {f"Shin_{side}": 1}, fold)
        if group == "leg":
            return self.limb(point, side, "Thigh", "Shin", "Boot")
        if group == "arm":
            return self.arm(point, side)
        if group == "drape":
            ratio = .25 * smooth(.095 * self.unit, .24 * self.unit, abs(point.x))
            attached = mix(self.torso(point), self.arm(point, side), ratio)
            loose = .63 * smooth(1.19 * self.unit, .66 * self.unit, point.z)
            return mix(attached, {f"Coat_{side}": 1}, loose)
        if group == "shoulder":
            ratio = .55 * smooth(.055 * self.unit, .22 * self.unit, abs(point.x))
            return mix(self.torso(point), self.arm(point, side), ratio)
        if group == "suit":
            cross = smooth(-.058 * self.unit, .058 * self.unit, point.x)
            left = self.limb(point, "L", "Thigh", "Shin", "Boot")
            right = self.limb(point, "R", "Thigh", "Shin", "Boot")
            limbs = mix(right, left, cross)
            hip = self.points["Pelvis"].z - .022 * self.unit
            root = smooth(hip - .132 * self.unit, hip + .045 * self.unit, point.z)
            return mix(limbs, self.torso(point), root)
        return self.torso(point)

    def bind(self, part, rig):
        obj = part.object
        group = kind(part, self.points)
        side = side_for(part)
        obj["weight_region"] = group
        groups = {}
        for vertex in obj.data.vertices:
            values = sorted(self.weights(part, group, side, vertex.co).items(),
                            key=lambda joint: joint[1], reverse=True)[:4]
            values = [(name, value) for name, value in values if value > .001]
            total = sum(value for _, value in values)
            for name, value in values:
                if name not in groups:
                    if name not in rig.data.bones:
                        raise ValueError(f"Missing joint {name} for {obj.name}")
                    groups[name] = obj.vertex_groups.new(name=name)
                groups[name].add((vertex.index,), value / total, "REPLACE")
        obj.parent = rig
        modifier = obj.modifiers.new("Character skeleton", "ARMATURE")
        modifier.object = rig
