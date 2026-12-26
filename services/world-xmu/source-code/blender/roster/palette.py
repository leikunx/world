"""Fit production materials to the unposed Sculta parts before they are joined.

The rest pose is in metres, with -Y forward and +Z up. The exported cosmetics
use a single byte colour attribute and Principled glTF materials.
"""

from array import array
from dataclasses import dataclass
from functools import lru_cache
from math import atan2, exp, hypot, sin, sqrt
import re

import bpy
from mathutils import Vector

from palette_colors import COSMETICS, DETAILS, FACES, SWATCHES


TINT = 'RosterTint'
PAINTED = frozenset(('Skin', 'Lips', 'LowerLip', 'Sclera', 'Iris', 'Lash', 'Brow', 'Hair'))
SOURCE_ROLES = {
    'porcelain': 'Skin', 'lip': 'Lips', 'eye': 'Sclera', 'iris': 'Iris',
    'recess': 'Lash', 'brow': 'Brow', 'hair': 'Hair', 'combed': 'Hair',
    'robe': 'Main', 'fold': 'Accent', 'edge': 'Trim', 'under': 'Underlayer',
    'groove': 'Grip', 'tool': 'Hardware',
}


@dataclass(frozen=True)
class Finish:
    roughness: float
    metallic: float = 0
    coat: float = 0
    specular: float = .42


# Main, accent and trim keep three stable glTF material names for wardrobe swaps.
FAMILY_FINISHES = {
    'jet': (Finish(.54, 0, .045), Finish(.48, .05), Finish(.4, .14)),
    'mech': (Finish(.33, .27, .24), Finish(.42, .18, .15), Finish(.31, .34, .16)),
    'sword': (Finish(.63), Finish(.53, 0, .065), Finish(.48, .23)),
    'fox': (Finish(.54, 0, .055), Finish(.47, .06, .095), Finish(.38, .42)),
    'night': (Finish(.64), Finish(.49, .08, .12), Finish(.34, .48)),
    'sea': (Finish(.71), Finish(.62), Finish(.52, .04)),
}

FIXED_FINISHES = {
    'Underlayer': Finish(.82),
    'Grip': Finish(.78, 0, 0, .30),
    'Hardware': Finish(.33, .61, .11),
    'Gem': Finish(.27, .12, .44),
    'Power': Finish(.33, .10, .20),
    'Skin': Finish(.62, 0, 0, .31),
    'Lips': Finish(.53, 0, .03, .34),
    'LowerLip': Finish(.47, 0, .04, .34),
    'Sclera': Finish(.29, 0, .15, .35),
    'Iris': Finish(.30, 0, .17, .35),
    'Lash': Finish(.57, 0, 0, .29),
    'Brow': Finish(.70, 0, 0, .32),
    'Hair': Finish(.52, 0, .027, .23),
}

LANYU_DETAILS = {
    'Power': ('pilot_forearm_indicator', 'pilot_engine_exhaust_rim'),
    'Main': ('pilot_stand_collar', 'pilot_articulated_knee', 'pilot_jacket_waistband'),
    'Accent': ('pilot_flight_boot', 'pilot_cropped_flight_jacket', 'pilot_tailored_chest',
               'pilot_toe_bumper', 'pilot_pack_outer_case'),
    'Trim': ('pilot_shoulder_feather', 'pilot_chest_vent'),
    'Hardware': ('pilot_engine_upper', 'pilot_engine_index', 'pilot_zip_tooth'),
    'Underlayer': ('pilot_boot_tongue',),
}

LANYU_HAIR_LIGHTS = {
    'curl': .44, 'curl_east': .66, 'stray_bang': .52, 'stray_wave': .62,
    'wing_tip': .59, 'bang': .26, 'parting': .23,
}


@lru_cache(maxsize=256)
def _linear(hex_color):
    rgb = [int(hex_color[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(value / 12.92 if value <= .04045 else ((value + .055) / 1.055) ** 2.4
                 for value in rgb)


def _mix(color, target, amount):
    return tuple(a + (b - a) * amount for a, b in zip(color, target))


def _smooth(value):
    value = min(1., max(0., value))
    return value * value * (3 - 2 * value)


def _bell(value, width):
    return exp(-(value / width) ** 2)


def _part_name(name):
    name = re.sub(r'\.\d{3}$', '', name)
    return re.sub(r'(?<=[a-z\d])(?=[A-Z])', '_', name).lower()


def _part_role(character, part, source):
    if source in FIXED_FINISHES or source in ('Main', 'Accent', 'Trim'):
        return source
    if source == 'brow' and part.startswith(('lip_line', 'mouth')):
        return 'Lips'
    if source == 'lip' and part.startswith('lower_lip'):
        return 'LowerLip'
    if source == 'lip' and part.startswith(('concha', 'orbital_fold', 'lower_lid')):
        return 'Skin'
    if source == 'iris' and part.startswith('nostril'):
        return 'Lash'
    if source == 'recess' and part.startswith(('pupil', 'limbus')):
        return 'Iris'
    if source == 'recess' and not part.startswith(('lash', 'limbus', 'pupil', 'tail', 'upper_lid')):
        return 'Grip'
    if character == 'lanyu':
        if part in ('pilot_sleeve_l', 'pilot_sleeve_r'):
            return 'Accent'
        if source in ('robe', 'fold', 'edge', 'under', 'tool', 'groove'):
            for role, prefixes in LANYU_DETAILS.items():
                if part.startswith(prefixes):
                    return role
    if source not in ('fold', 'edge', 'tool', 'groove'):
        return SOURCE_ROLES[source]
    if part.startswith('qingxian_goggles_lens_index'):
        return 'Hardware'
    if part.startswith(('qingxian_jet_exhaust_rim', 'linling_receiver_inlay')):
        return 'Power'
    if part in ('fox_mask_shell', 'fox_mask_ear_l', 'fox_mask_ear_r'):
        return 'Gem'
    if part.startswith(('jade_pin', 'jade_centre', 'dew_', 'pear_drop', 'pearl_', 'ling_clasp_stone')):
        return 'Gem'
    words = set(part.split('_'))
    if words & {'gem', 'lens', 'crystal', 'pearl', 'cabochon', 'jade'}:
        return 'Gem'
    if words & {'emitter', 'glow', 'led', 'statuslight'}:
        return 'Power'
    if words & {'buckle', 'zipper', 'eyelet', 'stud', 'rivet', 'bell', 'filigree', 'zip'}:
        return 'Hardware'
    return SOURCE_ROLES[source]


@dataclass(frozen=True)
class Bounds:
    center: tuple
    size: tuple

    @classmethod
    def of(cls, obj):
        corners = [obj.matrix_world @ Vector(point) for point in obj.bound_box]
        low = tuple(map(min, zip(*corners)))
        high = tuple(map(max, zip(*corners)))
        return cls(tuple((a + b) / 2 for a, b in zip(low, high)),
                   tuple(b - a for a, b in zip(low, high)))


class Tint:
    def __init__(self, character, bounds):
        face = FACES[character]
        cosmetics = COSMETICS.get(character)
        self.character = character
        self.skin = _linear(face.skin)
        self.flush = _linear(face.flush)
        self.shade = _linear(face.shade)
        self.lips = _linear(face.lips)
        self.feminine = cosmetics is not None
        if not self.feminine:
            self.lips = _mix(self.lips, self.skin, .22 if character != 'yanfei' else .14)
        self.iris = _linear(face.iris)
        self.rays = _linear(face.iris_rays)
        self.hair = _linear(face.hair)
        self.sheen = _linear(face.sheen)
        self.brows = _linear(face.brows)
        self.makeup = face.makeup
        self.bounds = bounds
        self.face = bounds.get('facial_planes', Bounds((0, .005, 1.699), (.156, .211, .233)))
        self.scale = max(.01, self.face.size[2] / .233)
        self.nose = bounds.get('nostril_l', Bounds((.009, -.110, 1.646), (.006, .003, .002)))
        self.eyes = (bounds.get('sclera_r'), bounds.get('sclera_l'))
        self.sclera = _mix(_linear('#d3cdcb'), self.skin, .24)
        self.mouth = bounds['lip_line']
        self.brow = bounds['brow_l']
        self.lash = _linear(cosmetics.liner) if cosmetics else _mix(_linear('#211c22'), self.brows, .26)
        self.eyeshadow = _linear(cosmetics.eyeshadow) if cosmetics else self.shade
        self.lip_highlight = _linear(cosmetics.lip_highlight) if cosmetics else _mix(self.lips, self.skin, .52)
        self.pupil = _mix(_linear('#101015'), self.iris, .13)

    def orbit(self, point):
        eye = self.eyes[point.x >= self.face.center[0]]
        if eye is None:
            return 0., 0., 0.
        side = 1 if eye.center[0] >= self.face.center[0] else -1
        x = (point.x - eye.center[0]) * side / self.scale
        z = (point.z - eye.center[2]) / self.scale
        half_width = max(.012, eye.size[0] * .5 / self.scale)
        u = x / half_width
        shape = sqrt(max(0., 1 - u * u))
        tilt = .002 * u
        upper_rim = tilt + .0054 * shape
        lower_rim = tilt - .0055 * shape
        crease = _bell(z - upper_rim - .005, .0046) * _bell(x - .002, .016)
        socket = _bell(z - upper_rim - .008, .010) * _bell(x - .002, .021)
        lower = _bell(z - lower_rim + .004, .0058) * _bell(x, .018)
        inner = _bell(z - tilt, .005) * _bell(x + half_width - .001, .0045)
        outer_lid = _bell(z - upper_rim - .0025, .0046) * _bell(x - half_width * .47, .012)
        shade = (.45 + .23 * self.makeup) * crease + .32 * socket + .32 * lower
        return min(.79, shade), inner, outer_lid

    def skin_color(self, part, point, bounds):
        if part.startswith('concha'):
            return _mix(self.skin, self.flush, .44)
        if part.startswith('orbital_fold'):
            x = abs(point.x - bounds.center[0]) / max(.001, bounds.size[0] / 2)
            pigment = _mix(self.shade, self.eyeshadow, self.makeup)
            return _mix(self.skin, pigment, (.45 + self.makeup * .23) * (1 - .66 * _smooth(x)))
        if part.startswith('lower_lid'):
            side = 1 if part.endswith('_l') else -1
            u = (point.x - bounds.center[0]) * side / max(.001, bounds.size[0] / 2)
            return _mix(self.skin, self.shade, .48 + .23 * _bell(u + .87, .32))
        if part.startswith('ear') or part.startswith('helix'):
            relative_height = (point.z - bounds.center[2]) / max(.005, bounds.size[2])
            return _mix(self.skin, self.flush, .12 + .14 * _smooth(.5 + relative_height))
        if part != 'facial_planes':
            if 'neck' in part:
                # Shadow just below the jaw, fading towards the clavicle.
                under = (self.face.center[2] - point.z) / self.scale
                depth = (self.face.center[1] - point.y) / self.scale
                shadow = _smooth((.182 - under) / .068) * (.27 + .39 * _smooth(depth/.035))
                return _mix(self.skin, self.shade, shadow)
            return self.skin

        x = abs(point.x - self.face.center[0]) / self.scale
        z = (point.z - self.face.center[2]) / self.scale
        front = _smooth((self.face.center[1] - point.y) / (.065 * self.scale))
        cheek = _bell(x - .044, .025) * _bell(z + .028 + .18 * (x - .044), .020)
        nose_z = (point.z - self.nose.center[2]) / self.scale
        wing = _bell(x - .014 - .16 * nose_z, .0035) * _bell(nose_z - .001, .0052)
        sidewall = _bell(x - .014, .008) * _bell(nose_z - .016, .023)
        nose_tip = _bell(x, .012) * _bell(nose_z - .007, .0057)
        shadow, eye_corner, eyelid = self.orbit(point)
        jaw = _bell(z + .088, .020) * _smooth(x / .054)
        temple = _bell(x - .069, .016) * _bell(z - .006, .049)
        blush = (.32 + .47 * self.makeup) * cheek + .15 * nose_tip + .22 * eye_corner
        color = _mix(self.skin, self.flush, front * blush)
        contour = min(.78, shadow + .41 * jaw + .39 * temple + .39 * wing + .28 * sidewall)
        color = _mix(color, self.shade, front * contour)
        color = _mix(color, self.eyeshadow, front * eyelid * (.08 + .47 * self.makeup))
        eye = self.eyes[point.x >= self.face.center[0]]
        eye_x = (abs(point.x)-abs(eye.center[0]))/self.scale
        eye_z = (point.z-eye.center[2])/self.scale
        crease = _bell(eye_x, .020) * _bell(eye_z-.009-.126*eye_x, .007)
        bridge = _bell(x - .013, .008) * _bell(nose_z - .034, .020)
        under_eye = _bell(eye_x, .016) * _bell(eye_z+.007-.19*eye_x, .0036)
        corner = _bell(eye_x+.021, .008) * _bell(eye_z, .007)
        shade = .24*crease + .23*bridge + .25*under_eye + .16*corner
        color = _mix(color, self.shade, front*shade)
        # Warmth at the outer canthus and along the cheekbone.
        surround = _bell(eye_z+.006-.22*eye_x, .012) * _bell(eye_x-.016,.013)
        cheek = _bell(x-.046,.018)*_bell(eye_z+.021-.11*eye_x,.014)
        color = _mix(color, self.flush, front*((.23+.34*self.makeup)*surround+(.15+.16*self.makeup)*cheek))

        mouth_z = (point.z-self.mouth.center[2])/self.scale
        dimple = _bell(x-self.mouth.size[0]/self.scale*.49,.005) * _bell(mouth_z-.001,.0045)
        mental = _bell(x,.013)*_bell(mouth_z+.010,.0038)
        septum = _bell(x,.014)*_bell(nose_z-.001,.0049)
        cushion = _bell(x, .018) * _bell(mouth_z, .0065)
        color = _mix(color, self.shade, front * (.36*dimple + .37*mental + .42*septum))
        color = _mix(color, self.lips, front * .16*cushion)

        # Temple and hairline occlusion thin out at the forehead. Carry a
        # warm accent through the temples, inner canthi and nose wings.
        hairline = _smooth((eye_z-.018)/.042)
        edge = _smooth((x-.048)/.024)
        color = _mix(color, self.shade, front*min(.64, .42*hairline+.2*edge))
        hollow = _bell(eye_z+.048, .019)*_bell(x-.054, .019)
        sockets = _bell(eye_z-.010-.12*eye_x, .015)*_bell(eye_x+.007,.022)
        warm = _linear('#a95858' if self.feminine else '#924c40')
        color = _mix(color, warm, front*(.12*hollow+.10*sockets+.087*sidewall))
        fold = _bell(eye_z-.008-.12*eye_x+12.5*eye_x**2, .0038)*_bell(eye_x,.019)
        color = _mix(color, self.eyeshadow, front*(.14*fold+.074*corner))
        color = _mix(color, _linear('#e96972'), front*(.11 if self.feminine else .044)*cheek)
        # A soft crescent of reflected light beneath the lower lid.
        high_plane = _bell(x - .036, .017) * _bell(eye_z + .015, .009)
        nose_bridge = _bell(x, .0055) * _bell(nose_z - .027, .019)
        light = .23*high_plane + .29*nose_bridge + .37*nose_tip
        light += .11*_bell(eye_x,.014)*_bell(eye_z+.010-.11*eye_x,.004)
        light += .16*_bell(x,.018)*_bell(mouth_z+.023,.009)
        light += .08*_bell(x,.045)*_bell(eye_z-.036,.024)
        return _mix(color, _linear('#ffe3cb'), front*light*(.52 if self.feminine else .37))

    def lip_color(self, part, point, bounds):
        if part.startswith('outer_eye_petal'):
            return _linear('#a34d4e')
        x = abs(point.x - bounds.center[0]) / max(.001, bounds.size[0] / 2)
        edge = _smooth((x - .48) / .52)
        if part.startswith(('lip_line', 'mouth_line', 'mouth_gap')):
            seam = _mix(self.lips, _linear('#4e2934'), .73 if self.feminine else .65)
            return _mix(seam, self.shade, .64 * edge)
        z = (point.z - bounds.center[2]) / max(.002, bounds.size[2] / 2)
        if part.startswith(('cupids_bow', 'upper_lip')):
            volume = _smooth((z + .54) / 1.35)
            bow = _bell(z - .44, .24) * _bell(x - .25, .35)
            color = _mix(self.lips, _linear('#68313c'), .28 * (1 - volume))
            color = _mix(color, self.lip_highlight, (.17 + .14 * self.makeup) * bow)
        else:
            pad = _bell(z - .09, .43) * _bell(x, .58)
            fine_ridges = .50 + .50 * sin(34 * x + 2.5 * z)
            color = _mix(self.lips, self.lip_highlight, (.37 + .10 * fine_ridges) * pad)
            color = _mix(color, _linear('#733443'), .16 * _smooth(z))
        if part.startswith('lower_lip'):
            trace = _bell(z + .09, .19) * (_bell(x-.12, .12) + .42*_bell(x-.39,.075))
            color = _mix(color, _linear('#ffdac2'), trace*(.18+.36*self.makeup))
        taper = _smooth((abs(z)-.33)/.67)
        color = _mix(color, self.skin, taper*(.43 if not self.feminine else .27))
        outline = .72 - .33 * self.makeup
        return _mix(color, self.skin, outline * edge)

    def sclera_color(self, part, point, bounds):
        if part.startswith(('glint', 'catchlight')):
            return _linear('#e9d6bb' if part.endswith('1') else '#ffffff')
        if 'teeth' in part or 'tooth' in part:
            return _linear('#d4c5bc')
        x = abs(point.x - bounds.center[0]) / max(.001, bounds.size[0] / 2)
        z = (point.z - bounds.center[2]) / max(.001, bounds.size[2] / 2)
        corner = _smooth((x - .5) * 2)
        shadow = _smooth((z + .23) / .87)
        color = _mix(self.sclera, self.flush, .59 * corner)
        return _mix(color, _mix(self.brows, self.shade, .34), .89 * shadow)

    def iris_color(self, part, point, bounds):
        if part.startswith('pupil'):
            dx = (point.x - bounds.center[0]) / max(.001, bounds.size[0] * .5)
            dz = (point.z - bounds.center[2]) / max(.001, bounds.size[2] * .5)
            return _mix(self.pupil, self.iris, .16 * _smooth((hypot(dx, dz) - .7) / .3))
        if part.startswith('limbus'):
            return _mix(self.pupil, self.iris, .33)
        pupil = self.bounds.get(part.replace('iris', 'pupil', 1), bounds)
        radius = max(.001, bounds.size[0] / 2)
        x = (point.x - pupil.center[0]) / radius
        z = (point.z - pupil.center[2]) / radius
        r, a = hypot(x, z), atan2(z, x)
        fibers = .50 + .23 * sin(a * 13 + r * 3) + .18 * sin(a * 21 - r * 5) + .09 * sin(a * 37)
        ring = _bell(r - .64, .19)
        collar = _bell(r - .54, .067)
        light = .13 + ring * (.41 * fibers + .57 * _smooth(.38 - z)) + .31 * collar
        color = _mix(self.iris, self.rays, light)
        rim = .83 * _smooth((r - .75) / .25)
        return _mix(color, self.pupil, min(.93, rim + .57 * _smooth((z + .08) / .76)))

    def dark_detail(self, part, point, bounds):
        if part.startswith('nostril'):
            return _mix(self.shade, _linear('#4d2a30'), .63)
        if part.startswith('lash'):
            length = (point.z - bounds.center[2]) / max(.001, bounds.size[2])
            return _mix(self.lash, self.hair, .07 + .23 * _smooth(length + .54))
        if part.startswith(('upper_lid', 'tail')):
            side = 1 if part.endswith('_l') else -1
            u = (point.x - bounds.center[0]) * side / max(.001, bounds.size[0] / 2)
            warm_corner = .34 * _smooth((.30 - u) / 1.3)
            return _mix(self.lash, self.eyeshadow, (.95 - .30 * self.makeup) * warm_corner)
        return self.lash

    def brow_color(self, part, point, bounds):
        fullness = abs(point.x - bounds.center[0]) / max(.001, bounds.size[0] / 2)
        u = (abs(point.x)-abs(bounds.center[0]))/max(.001,bounds.size[0]*.5)
        fade = _smooth((-u-.30)/.61)
        tint = _mix(self.brows, self.hair, .10+.36*_smooth(fullness))
        return _mix(tint, self.shade, .35*fade + .09*_smooth((u-.60)/.40))

    def hair_color(self, part, point, bounds, combed):
        axis, transverse, _ = sorted(range(3), key=bounds.size.__getitem__, reverse=True)
        travel = (point[axis] - bounds.center[axis]) / max(.003, bounds.size[axis])
        cross = (point[transverse] - bounds.center[transverse]) / max(.003, bounds.size[transverse])
        lift = _smooth((point.z - self.face.center[2]) / (.12 * self.scale))
        strand = .50 + .34 * sin(38 * cross + 4 * travel) + .16 * sin(72 * cross + 6 * travel)
        reflected_band = _bell(travel - .03, .24)
        broad_gloss = (.07 + .20 * strand) * reflected_band + .09 * lift
        if part == 'swept_crown':
            broad_gloss *= .52
        if self.character == 'lanyu' and part in LANYU_HAIR_LIGHTS:
            streak = LANYU_HAIR_LIGHTS[part] * (.27 + .60 * _bell(travel, .33) * (.57 + .43 * strand))
            return _mix(self.hair, _linear('#338ec1'), streak)
        return _mix(self.hair, self.sheen, broad_gloss + (.25 if combed else .018))

    def for_part(self, role, part, bounds, combed):
        if role == 'Hair':
            return lambda point: self.hair_color(part, point, bounds, combed)
        painter = {
            'Skin': self.skin_color, 'Lips': self.lip_color, 'LowerLip': self.lip_color, 'Sclera': self.sclera_color,
            'Iris': self.iris_color, 'Lash': self.dark_detail, 'Brow': self.brow_color,
        }[role]
        return lambda point: painter(part, point, bounds)


def _make_materials(character):
    face, details, swatch = FACES[character], DETAILS[character], SWATCHES[character][0]
    cosmetics = COSMETICS.get(character)
    colors = {
        'Main': swatch.Main, 'Accent': swatch.Accent, 'Trim': swatch.Trim,
        'Underlayer': details.underlayer, 'Grip': '#37343a', 'Hardware': details.hardware,
        'Gem': details.gem, 'Power': details.power, 'Skin': face.skin,
        'Lips': face.lips, 'LowerLip': face.lips, 'Sclera': '#d4c6b9', 'Iris': face.iris,
        'Lash': cosmetics.liner if cosmetics else '#27232a', 'Brow': face.brows, 'Hair': face.hair,
    }
    finishes = dict(zip(('Main', 'Accent', 'Trim'), FAMILY_FINISHES[details.family]))
    finishes.update(FIXED_FINISHES)
    if cosmetics:
        finishes['LowerLip'] = Finish(cosmetics.lip_roughness, 0, cosmetics.lip_glaze, .37)
    materials = {}
    for name, hex_color in colors.items():
        material = bpy.data.materials.get(name)
        if material is None:
            material = bpy.data.materials.new(name)
        elif material.get('roster_character') != character:
            raise ValueError(f'Material {name} already belongs to a different Blender palette')
        material['roster_character'] = character
        finish = finishes[name]
        rgba = (*_linear(hex_color), 1.)
        material.diffuse_color = rgba
        material.metallic = finish.metallic
        material.roughness = finish.roughness
        material.use_nodes = True
        tree = material.node_tree
        tree.nodes.clear()
        surface = tree.nodes.new('ShaderNodeBsdfPrincipled')
        surface.location = (0, 0)
        output = tree.nodes.new('ShaderNodeOutputMaterial')
        output.location = (330, 0)
        p = surface.inputs
        p['Base Color'].default_value = rgba
        p['Roughness'].default_value = finish.roughness
        p['Metallic'].default_value = finish.metallic
        p['Coat Weight'].default_value = finish.coat
        p['Coat Roughness'].default_value = max(.26, finish.roughness)
        p['Specular IOR Level'].default_value = finish.specular
        if name in PAINTED:
            attr = tree.nodes.new('ShaderNodeVertexColor')
            attr.layer_name = TINT
            attr.location = (-240, 100)
            tree.links.new(attr.outputs['Color'], p['Base Color'])
        if name == 'Skin':
            p['Subsurface Weight'].default_value = .054
            p['Subsurface Scale'].default_value = .004
        if name == 'Power':
            p['Emission Color'].default_value = rgba
            p['Emission Strength'].default_value = .53
        tree.links.new(surface.outputs['BSDF'], output.inputs['Surface'])
        materials[name] = material
    return materials


def _slots(character, obj, name):
    source = [_part_name(slot.material.name) if slot.material else 'robe' for slot in obj.material_slots]
    # A second bake in a saved file preserves the sheen on Sculta's combed locks.
    combed = 'combed' in source or bool(obj.get('roster_combed'))
    override = obj.get('roster_material')
    if override:
        roles = [override] * max(1, len(source))
    else:
        roles = [_part_role(character, name, slot.material.name if slot.material and
                            slot.material.get('roster_character') == character else origin)
                 for slot, origin in zip(obj.material_slots, source)]
    return roles or ['Main'], combed


def _bake(obj, color_at):
    mesh = obj.data
    attr = mesh.color_attributes.get(TINT)
    if attr is None:
        attr = mesh.color_attributes.new(name=TINT, type='BYTE_COLOR', domain='POINT')
    attr.data.foreach_set('color', array('f', (value for vertex in mesh.vertices
                                               for value in (*color_at(obj.matrix_world @ vertex.co), 1.))))


def apply_palette(character: str, objects):
    """Colour rest-pose parts in place and return materials indexed by role.

    Set an object's roster_material to override its source slot mapping.
    Preserve RosterTint through the mesh join and use material-based colour
    export with export_all_vertex_colors=False.
    """
    parts = [(obj, _part_name(obj.name)) for obj in objects if obj.type == 'MESH']
    bpy.context.view_layer.update()
    bounds = {name: Bounds.of(obj) for obj, name in parts}
    tint = Tint(character, bounds)
    materials = _make_materials(character)
    for obj, name in parts:
        roles, combed = _slots(character, obj, name)
        if obj.data.users > 1:
            obj.data = obj.data.copy()
        if len(obj.material_slots):
            for slot, role in zip(obj.material_slots, roles):
                slot.material = materials[role]
        else:
            obj.data.materials.append(materials[roles[0]])
        painted_roles = PAINTED.intersection(roles)
        if len(painted_roles) > 1:
            raise ValueError(f'Apply the palette before joining painted parts: {obj.name}')
        if painted_roles:
            role = next(iter(painted_roles))
            if combed and role == 'Hair':
                obj['roster_combed'] = True
            _bake(obj, tint.for_part(role, name, bounds[name], combed))
    return materials
