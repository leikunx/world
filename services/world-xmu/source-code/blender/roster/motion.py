"""Build the roster's bind skeleton and bake the seven game actions.

Measurements are in Blender metres, with -Y forward, Z up and anatomical left
at +X. The exported glTF convention is +Z forward and Y up, as in hero.ts.
"""

from dataclasses import dataclass
from math import atan2, cos, pi, radians, sin, sqrt, tau

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector


SIDES = ((1, "L"), (-1, "R"))
ACTIONS = ("Run", "Bike", "Surf", "Drop", "Glide", "Hover", "Idle")
LEFT = Vector((1, 0, 0))
UP = Vector((0, 0, 1))


def create_rig(name, measurements):
    """Return a bind rig built from per-bone head and endpoint measurements.

    The optional endpoint keys are Crown, HairTip, SashTip, Fingertip_L/R,
    Toe_L/R, CoatTip_L/R and JetTip_L/R. ToeSole_L/R and Heel_L/R are optional
    contact points on the ground. Palm_L/R are optional palm-normal vectors.
    """
    rig = bpy.data.objects.new(name + " Rig", bpy.data.armatures.new(name + " Skeleton"))
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")

    points = {
        "Root": (0, 0, 0), "RootTip": (0, 0, .15),
        "Pelvis": (0, .012, 1.005), "Torso": (0, .01, 1.11),
        "Head": (0, .012, 1.525), "Crown": (0, .012, 1.79),
        "Pack": (0, .155, 1.29), "PackTip": (0, .155, 1.39),
        "HairBack": (0, .088, 1.70), "HairTip": (0, .135, 1.40),
        "Sash": (0, .10, 1.07), "SashTip": (0, .13, .67),
    }
    for sign, side in SIDES:
        points.update({
            f"UpperArm_{side}": (.18 * sign, .01, 1.44),
            f"Forearm_{side}": (.241 * sign, .016, 1.195),
            f"Hand_{side}": (.275 * sign, -.017, .96),
            f"Fingertip_{side}": (.28 * sign, -.026, .851),
            f"Thigh_{side}": (.085 * sign, .012, 1.005),
            f"Shin_{side}": (.103 * sign, -.013, .518),
            f"Boot_{side}": (.111 * sign, .012, .109),
            f"Toe_{side}": (.122 * sign, -.113, .041),
            f"Coat_{side}": (.09 * sign, .025, 1.025),
            f"CoatTip_{side}": (.151 * sign, .053, .59),
            f"Jet_{side}": (.156 * sign, .195, 1.095),
            f"JetTip_{side}": (.156 * sign, .175, 1.235),
        })
    points.update(measurements)

    def bone(name, endpoint, parent=None):
        joint = rig.data.edit_bones.new(name)
        joint.head = points[name]
        joint.tail = points[endpoint]
        if parent is not None:
            joint.parent = rig.data.edit_bones[parent]
        if (joint.tail - joint.head).length < .001:
            raise ValueError(f"{rig.name} has coincident endpoints for {name}")

    bone("Root", "RootTip")
    bone("Pelvis", "Torso", "Root")
    bone("Torso", "Head", "Pelvis")
    bone("Head", "Crown", "Torso")
    bone("Pack", "PackTip", "Torso")
    bone("HairBack", "HairTip", "Head")
    bone("Sash", "SashTip", "Pelvis")
    for _, side in SIDES:
        arm, elbow, hand = (f"{part}_{side}" for part in ("UpperArm", "Forearm", "Hand"))
        thigh, shin, boot = (f"{part}_{side}" for part in ("Thigh", "Shin", "Boot"))
        bone(arm, elbow, "Torso")
        bone(elbow, hand, arm)
        bone(hand, f"Fingertip_{side}", elbow)
        bone(thigh, shin, "Pelvis")
        bone(shin, boot, thigh)
        bone(boot, f"Toe_{side}", shin)
        bone(f"Coat_{side}", f"CoatTip_{side}", "Pelvis")
        bone(f"Jet_{side}", f"JetTip_{side}", "Pack")
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.data.display_type = "STICK"
    for _, side in SIDES:
        for key in ("Palm", "Heel", "ToeSole"):
            name = f"{key}_{side}"
            if name in measurements:
                rig.data.bones[f"{'Hand' if key == 'Palm' else 'Boot'}_{side}"][key] = measurements[name]
    return rig


def euler(pitch=0, roll=0, yaw=0):
    return Euler(tuple(radians(angle) for angle in (pitch, roll, yaw)), "XYZ").to_quaternion()


def oriented(direction, reference, cross_axis=False):
    """Construct a frame with +Y along a bone and a stable roll reference."""
    forward = direction.normalized()
    across = reference if cross_axis else forward.cross(reference)
    across = across - forward * across.dot(forward)
    if across.length < .0001:
        fallback = UP if abs(forward.z) < .9 else LEFT
        across = forward.cross(fallback)
    across.normalize()
    return Matrix((across, forward, across.cross(forward))).transposed().to_quaternion()


def hinge(origin, target, pole, near, far):
    """Solve a two-link chain in the plane picked by the elbow/knee direction."""
    axis = (target - origin).normalized()
    distance = min(near + far - .0005, max(abs(near - far) + .0005, (target - origin).length))
    bend = pole - axis * axis.dot(pole)
    if bend.length < .0001:
        bend = LEFT - axis * axis.x
    bend.normalize()
    along = (near * near + distance * distance - far * far) / (2 * distance)
    out = sqrt(max(0, near * near - along * along))
    joint = origin + along * axis + out * bend
    end = origin + distance * axis
    return joint - origin, end - joint


@dataclass(frozen=True)
class Foot:
    x: float
    y: float
    sole: float
    pitch: float = 0
    yaw: float = 0


@dataclass(frozen=True)
class Arm:
    reach: tuple
    elbow: tuple
    fingers: tuple


@dataclass(frozen=True)
class Flight:
    hip_pitch: float
    drop: float
    chest: tuple
    feet: tuple
    arms: tuple


# Directions and reaches are in body coordinates. The arm reach is a fraction
# of that character's shoulder-to-wrist length.
JET_HOVER = Flight(
    2, 0, (0, 0, 0),
    (Foot(.10, -.043, .081, 10, 4), Foot(-.103, .046, .096, 13, -5)),
    (Arm((.24, -.15, -.83), (.72, .16, -.81), (.16, -.54, -.85)),
     Arm((-.24, -.11, -.86), (-.72, .20, -.81), (-.16, -.49, -.87))),
)
MECH_HOVER = Flight(
    2, -.012, (1, 0, 0),
    (Foot(.112, -.058, .073, 11, 4), Foot(-.115, .061, .083, 15, -4)),
    (Arm((.29, -.24, -.74), (.93, .05, -.47), (.25, -.66, -.65)),
     Arm((-.29, -.24, -.74), (-.93, .05, -.47), (-.25, -.66, -.65))),
)
SWORD_HOVER = Flight(
    -2, -.050, (2, -3, 10),
    (Foot(.095, -.125, 0, 0, 17), Foot(-.098, .103, 0, 0, 33)),
    (Arm((.51, .20, -.49), (.81, .23, -.77), (.51, .22, -.83)),
     Arm((.00, -.53, -.18), (-.88, .18, -.64), (.12, -.38, .92))),
)
FOX_HOVER = Flight(
    -1, -.009, (5, 4, -12),
    (Foot(.098, -.081, .067, 13, 5), Foot(-.103, .108, .157, 20, -8)),
    (Arm((.40, -.09, -.56), (.79, .04, -.57), (.68, -.28, -.20)),
     Arm((-.57, -.31, .49), (-.89, .13, -.38), (-.34, -.21, .91))),
)
NIGHT_HOVER = Flight(
    5, -.015, (3, 0, 0),
    (Foot(.102, -.058, .098, 16, 6), Foot(-.106, .064, .138, 20, -7)),
    (Arm((.73, -.05, -.44), (.74, .11, -.64), (.92, -.24, -.32)),
     Arm((-.73, -.05, -.44), (-.74, .11, -.64), (-.92, -.24, -.32))),
)
SEA_HOVER = Flight(
    -3, -.088, (11, -9, -24),
    (Foot(.144, -.131, -.04, 0, -33), Foot(-.155, .114, -.04, 0, -44)),
    (Arm((.05, -.55, .40), (.94, -.03, -.53), (-.03, -.63, .75)),
     Arm((-.34, -.46, .05), (-.89, .05, -.62), (.23, -.84, .44))),
)

JET_GLIDE = Flight(
    44, -.028, (11, 1, 0),
    (Foot(.094, .392, .247, 34, 1), Foot(-.099, .477, .281, 40, -2)),
    (Arm((.27, .52, -.68), (.73, .56, -.37), (.23, .82, -.50)),
     Arm((-.28, .55, -.64), (-.70, .59, -.34), (-.20, .83, -.50))),
)
MECH_GLIDE = Flight(
    32, -.032, (12, 0, 0),
    (Foot(.121, .303, .194, 23, 4), Foot(-.129, .376, .233, 29, -4)),
    (Arm((.45, .22, -.65), (.94, .34, -.36), (.45, .37, -.81)),
     Arm((-.45, .22, -.65), (-.94, .34, -.36), (-.45, .37, -.81))),
)
SWORD_GLIDE = Flight(
    -1, -.093, (14, -6, 14),
    (Foot(.095, -.147, 0, 0, 18), Foot(-.098, .112, 0, 0, 34)),
    (Arm((.58, .41, -.31), (.82, .45, -.52), (.84, .49, -.25)),
     Arm((.10, -.63, -.06), (-.93, .09, -.64), (.16, -.43, .89))),
)
FOX_GLIDE = Flight(
    17, -.044, (12, 10, -19),
    (Foot(.087, .184, .161, 24, 3), Foot(-.121, .298, .270, 31, -10)),
    (Arm((.55, .24, -.42), (.88, .31, -.57), (.83, .13, -.35)),
     Arm((-.63, -.47, .31), (-.91, .08, -.45), (-.22, -.26, .90))),
)
NIGHT_GLIDE = Flight(
    33, -.025, (12, 1, 0),
    (Foot(.086, .306, .201, 27, 3), Foot(-.100, .387, .238, 33, -5)),
    (Arm((.91, -.07, .07), (.45, .38, -.67), (.96, -.07, -.09)),
     Arm((-.91, -.07, .07), (-.45, .38, -.67), (-.96, -.07, -.09))),
)
SEA_GLIDE = Flight(
    3, -.132, (18, -11, -31),
    (Foot(.146, -.135, -.04, 0, -33), Foot(-.156, .117, -.04, 0, -44)),
    (Arm((.13, -.65, .38), (.91, -.18, -.62), (-.12, -.79, .58)),
     Arm((-.36, -.47, .09), (-.91, -.02, -.72), (.23, -.87, .32))),
)

FLIGHTS = {
    "jet": (JET_HOVER, JET_GLIDE), "mech": (MECH_HOVER, MECH_GLIDE),
    "sword": (SWORD_HOVER, SWORD_GLIDE), "fox": (FOX_HOVER, FOX_GLIDE),
    "night": (NIGHT_HOVER, NIGHT_GLIDE), "sea": (SEA_HOVER, SEA_GLIDE),
}


class Motion:
    def __init__(self, rig):
        self.bones = rig.pose.bones
        self.basis = {b.name: b.matrix_local.to_quaternion() for b in rig.data.bones}
        self.rest = {b.name: b.head_local.copy() for b in rig.data.bones}
        self.parents = {b.name: b.parent.name for b in rig.data.bones if b.parent}
        self.foot_points = {}
        self.shoe_yaw = {}
        self.palms = {}
        self.arm_cross = {}
        self.arm_lengths = {}
        self.arm_links = {}
        self.size = self.rest["Pelvis"].z / 1.005
        for sign, side in SIDES:
            boot = rig.data.bones[f"Boot_{side}"]
            direction = boot.tail_local - boot.head_local
            yaw = atan2(direction.x, -direction.y)
            self.shoe_yaw[side] = yaw
            forward = Quaternion(UP, yaw) @ Vector((0, -1, 0))
            toe = boot.head_local + (.032 * self.size + direction.xy.length) * forward
            heel = boot.head_local - .064 * self.size * forward
            toe.z = heel.z = 0
            toe = Vector(boot.get("ToeSole", toe))
            heel = Vector(boot.get("Heel", heel))
            width = .044 * self.size * forward.cross(UP)
            self.foot_points[side] = [
                point + lateral * width - boot.head_local
                for point in (toe, heel) for lateral in (-1, 1)
            ]

            upper, lower, hand = (rig.data.bones[f"{name}_{side}"] for name in ("UpperArm", "Forearm", "Hand"))
            upper_dir = upper.tail_local - upper.head_local
            lower_dir = lower.tail_local - lower.head_local
            cross = upper_dir.normalized().cross(lower_dir.normalized())
            self.arm_cross[side] = cross if cross.length > .095 else Vector((-1, .15 * sign, 0))
            self.palms[side] = Vector(hand.get("Palm", (-sign, -.22, 0)))
            self.arm_links[side] = (upper_dir.length, lower_dir.length)
            self.arm_lengths[side] = sum(self.arm_links[side])

    def delta(self, name):
        if name in self.world:
            return self.world[name] @ self.basis[name].inverted()
        parent = self.parents.get(name)
        return self.delta(parent) if parent else Quaternion()

    def position(self, name):
        parent = self.parents.get(name)
        if not parent:
            return self.rest[name]
        point = self.position(parent) + self.delta(parent) @ (self.rest[name] - self.rest[parent])
        if name == "Pelvis":
            point += self.shift
        return point

    def absolute(self, name, rotation):
        self.world[name] = rotation
        self.bones[name].rotation_quaternion = (
            self.basis[name].inverted() @ self.delta(self.parents[name]).inverted() @ rotation
        )

    def local(self, name, pitch=0, roll=0, yaw=0):
        self.absolute(name, self.delta(self.parents[name]) @ euler(pitch, roll, yaw) @ self.basis[name])

    def chain(self, first, second, last, target, pole, rest_cross):
        first_bind, second_bind = self.rest[second] - self.rest[first], self.rest[last] - self.rest[second]
        upper, lower = hinge(self.position(first), target, pole, first_bind.length, second_bind.length)
        cross = upper.cross(lower)
        for name, bind, direction in ((first, first_bind, upper), (second, second_bind, lower)):
            rest_frame = oriented(bind, rest_cross, cross_axis=True)
            frame = oriented(direction, cross, cross_axis=True)
            self.absolute(name, frame @ rest_frame.inverted() @ self.basis[name])
        return lower.normalized()

    def leg(self, side, foot, knee):
        thigh, shin, boot = (f"{part}_{side}" for part in ("Thigh", "Shin", "Boot"))
        turn = euler(foot.pitch, 0, foot.yaw) @ Quaternion(UP, -self.shoe_yaw[side])
        contact = min((turn @ point).z for point in self.foot_points[side])
        ankle = Vector((foot.x, foot.y, foot.sole - contact))
        self.chain(thigh, shin, boot, ankle, Vector(knee), LEFT)
        self.absolute(boot, turn @ self.basis[boot])

    def arm(self, side, wrist, elbow, fingers, palm, max_bend=48):
        upper, lower, hand = (f"{part}_{side}" for part in ("UpperArm", "Forearm", "Hand"))
        forearm = self.chain(upper, lower, hand, wrist, Vector(elbow), self.arm_cross[side])
        fingers = Vector(fingers).normalized()
        angle = forearm.angle(fingers)
        if angle > radians(max_bend):
            fingers = forearm.slerp(fingers, radians(max_bend) / angle)
        rest_frame = oriented(self.basis[hand] @ Vector((0, 1, 0)), self.palms[side])
        frame = oriented(fingers, Vector(palm))
        self.absolute(hand, frame @ rest_frame.inverted() @ self.basis[hand])

    def body(self, height, lean, tilt, look, x=0, y=0, twist=0):
        self.shift = Vector((x, y, height))
        self.bones["Pelvis"].location = self.basis["Pelvis"].inverted() @ self.shift
        self.local("Pelvis", lean, 0, twist)
        self.local("Torso", *tilt)
        self.absolute("Head", euler(*look) @ self.basis["Head"])

    def idle(self, phase):
        wave, breath = sin(phase), cos(phase)
        self.body(-.025 + .004 * breath, 0, (1.6 + .7 * breath, -.7 * wave, 1.4 * wave),
                  (1.1 - .6 * breath, .4 * wave, 2 * wave), x=.009 * wave)
        for sign, side in SIDES:
            ankle = self.rest[f"Boot_{side}"]
            spread = min(.151 * self.size, max(.093 * self.size, abs(ankle.x)))
            self.leg(side, Foot(sign * spread, .022 * sign, 0, 0, 6 * sign),
                     (.10 * sign, -1, 0))
            shoulder = self.position(f"UpperArm_{side}")
            reach = Vector((.072 * sign, -.062 + .013 * wave * sign, -.444)) * self.size
            self.arm(side, shoulder + reach, (.16 * sign, .38, -1),
                     (.13 * sign, -.21, -.97), (-sign, -.24, 0))

    def run(self, phase):
        wave = sin(phase)
        self.body((-.070 + .057 * wave * wave) * self.size, 2, (11, 3 * wave, -9 * wave),
                  (3, -.9 * wave, 1.8 * wave), x=.015 * wave)
        for sign, side in SIDES:
            step = phase + (pi if sign > 0 else 0)
            angle = atan2(sin(step), cos(step))
            sweep = sin(angle)
            lift = max(0, (abs(angle) - .72) / (pi - .72))
            swing = sin(lift * pi / 2) ** 2
            pitch = ((29 if angle > 0 else -12) * sweep * sweep + 27 * swing)
            stride_height = (.33 if angle > 0 else .27) * swing * self.size
            self.leg(side, Foot(.102 * sign * self.size, .396 * sweep * self.size,
                                 stride_height, pitch, 5 * sign),
                     (.15 * sign, -1, -.07))
            shoulder = self.position(f"UpperArm_{side}")
            shoulder_pitch = radians(9 - 48 * sweep)
            upper = Vector((.16 * sign, sin(shoulder_pitch), -cos(shoulder_pitch))).normalized()
            lower = euler(-82 - 10 * sweep) @ upper
            lower.x = -.10 * sign
            lower.normalize()
            near, far = self.arm_links[side]
            wrist = shoulder + upper * near + lower * far
            fingers = euler(7 + 4 * sweep) @ lower
            self.arm(side, wrist, upper, fingers, (-sign, -.20, .15), max_bend=24)

    def ride(self, phase, bike):
        wave = sin(phase)
        hip = self.rest["Pelvis"]
        reach = max(0, (.475 - min(self.arm_lengths.values())) / .192)
        # A short-armed rider folds a little further over the bars.
        if bike:
            self.body(.955 - hip.z, 5, (35 + 26 * reach, .95 * wave, 0),
                      (7, 0, 2 * wave), y=.118 - hip.y - .047 * reach)
        else:
            self.body(-.135 * self.size, 1, (16 + 23 * reach, 2.5 * wave, 2 * wave),
                      (5, 0, 1.7 * wave), y=.036 - .038 * reach)
        for sign, side in SIDES:
            foot = Foot(.229 * sign, -.109, .364, 4, sign * 5) if bike else (
                Foot(.157 * sign, -.114 if sign > 0 else .151, .003, 0, sign * 8)
            )
            self.leg(side, foot, (.80 * sign if bike else .24 * sign, -1, -.06))

            fingers = Vector((.10 * sign, -.98, -.22))
            # Offsetting the wrist puts the palm over the chassis's grip center.
            grip = Vector((.287 * sign, -.53, 1.12) if bike else (.268 * sign, -.435, 1.057))
            wrist = grip - .055 * fingers.normalized()
            self.arm(side, wrist, (.76 * sign, .09, -.70), fingers, (0, 0, -1))

    def flight(self, state, phase, series):
        hover, glide = FLIGHTS[series]
        gliding, dropping = state == "Glide", state == "Drop"
        flight = glide if gliding else hover
        wave = sin(phase)
        breath = cos(phase)
        deck = series in ("sword", "sea") and not dropping
        pitch, roll, yaw = flight.chest
        look = (5 if gliding else 2, .95 * wave, 2.8 * wave)
        if dropping:
            self.body(-.087 * self.size, -6, (12, 2.8 * wave, yaw * .23), (9, 0, 1.3 * wave))
        else:
            bob = 0 if deck else .013 * wave
            self.body(flight.drop * self.size + bob, flight.hip_pitch,
                      (pitch + 1.6 * breath, roll + 1.9 * wave, yaw),
                      look, x=(.011 if deck else .006) * wave, twist=yaw * .35)

        for index, (sign, side) in enumerate(SIDES):
            foot = flight.feet[index]
            sole = foot.sole if deck else foot.sole + .017 * breath * sign
            if dropping:
                foot = Foot(.126 * sign, -.138 if sign > 0 else .097, .042, 5, 7 * sign)
                sole = foot.sole + .012 * wave
            self.leg(side, Foot(foot.x * self.size, foot.y * self.size, sole,
                                 foot.pitch, foot.yaw),
                     (.16 * sign, -1, -.18 if gliding else -.04))

            arm = flight.arms[index]
            shoulder = self.position(f"UpperArm_{side}")
            reach = Vector(arm.reach)
            fingers = Vector(arm.fingers)
            elbow = Vector(arm.elbow)
            if dropping:
                reach = .29 * reach + .71 * Vector((.73 * sign, -.29, .16))
                fingers = .39 * fingers + .61 * Vector((.77 * sign, -.44, .24))
                elbow = .40 * elbow + .60 * Vector((.79 * sign, .12, -.72))
            reach.z += (wave if index == 0 else breath) * (.025 if deck else .038)
            reach.y += .023 * breath
            self.arm(side, shoulder + reach * self.arm_lengths[side], elbow, fingers, (-sign, -.43, -.30))

    def sample(self, state, phase, series):
        self.world = {}
        self.shift = Vector((0, 0, 0))
        aerial = state in ("Glide", "Hover", "Drop")
        if aerial:
            self.flight(state, phase, series)
        elif state == "Run":
            self.run(phase)
        elif state in ("Bike", "Surf"):
            self.ride(phase, state == "Bike")
        else:
            self.idle(phase)
        wind = {"Glide": 24, "Run": 9, "Drop": 10, "Bike": 14, "Surf": 12, "Hover": 5, "Idle": 1}[state]
        flutter = 2.5 if aerial else 1.3
        self.local("HairBack", wind * .77 + flutter * sin(phase - .57), 2.2 * cos(phase - .44))
        self.local("Sash", wind + flutter * sin(phase - 1.1), 3.4 * cos(phase - .9),
                   flutter * sin(2 * phase - .3))
        for sign, side in SIDES:
            self.local(f"Coat_{side}", 4 + wind * .59 + flutter * sin(phase - .64 + sign),
                       sign * (3.5 + 2 * cos(phase - .10 + sign)), sign * 1.5)
            self.local(f"Jet_{side}", (8 if state == "Glide" else 1.6 if aerial else 0)
                       + (.6 * sin(phase + sign) if aerial else 0), 0, 0)


def create_actions(rig, series, *, motion_type=Motion, actions=ACTIONS):
    """Bake one-second, in-place actions on a fresh roster rig."""
    if series not in FLIGHTS:
        raise ValueError(f"Unknown flight series {series!r}")
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.render.fps_base = 1
    scene.frame_start, scene.frame_end = 0, 30
    motion = motion_type(rig)
    animation = rig.animation_data_create()
    for joint in motion.bones:
        joint.rotation_mode = "QUATERNION"

    for name in actions:
        if name in bpy.data.actions:
            raise ValueError("Build each roster character in a fresh Blender scene")
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        animation.action = action
        previous = {}
        for frame in range(31):
            motion.sample(name, tau * (frame % 30) / 30, series)
            for joint in motion.bones:
                if joint.name == "Pelvis":
                    joint.keyframe_insert("location", frame=frame, group=joint.name)
                if joint.name in motion.world:
                    rotation = joint.rotation_quaternion.copy()
                    if joint.name in previous:
                        rotation.make_compatible(previous[joint.name])
                    joint.rotation_quaternion = rotation
                    joint.keyframe_insert("rotation_quaternion", frame=frame, group=joint.name)
                    previous[joint.name] = rotation
        channelbag = action.layers[0].strips[0].channelbag(animation.action_slot)
        for curve in channelbag.fcurves:
            for key in curve.keyframe_points:
                key.interpolation = "LINEAR"

    animation.action = bpy.data.actions["Idle"]
    scene.frame_set(0)
    return tuple(bpy.data.actions[name] for name in actions)
