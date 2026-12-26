"""Rebuild Changfeng from the Siming service root, Blender 4.5 LTS.

blender -b --factory-startup -P source-code/blender/changfeng.py
The patterns are in centimetres. Forward is -Y, up is +Z. Mirror the port
patterns across X. Parts are rigidly weighted except for the two silk tails.
See not-code/changfeng.md for the frame study and design assumptions.
"""

from math import acos, atan2, cos, hypot, pi, sin
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 30
scene.frame_start = 0
scene.frame_end = 30

# Separate pearl paint, the machined edges and the unpainted inner frame.
# All three liveries share this partition and the same geometry.
finishes = {
    "Flex": ("141725", 0.06, 0.61),
    "Ink": ("202940", 0.33, 0.33),
    "Slate": ("39455f", 0.42, 0.32),
    "Steel": ("808fa5", 0.55, 0.27),
    "Edge": ("c6deed", 0.49, 0.21),
    "Pearl": ("f4f6fc", 0.17, 0.27),
    "Mist": ("aebed6", 0.26, 0.34),
    "Ivory": ("fff1d7", 0.16, 0.29),
    "Gilt": ("f6bc61", 0.48, 0.23),
    "Lacquer": ("811a33", 0.26, 0.30),
    "Silk": ("e52c3f", 0.05, 0.49),
    "Inlet": ("0d3856", 0.38, 0.20),
    "Ion": ("52dfff", 0.19, 0.20),
    "Core": ("cbfbff", 0.09, 0.22),
}


def linear(code):
    def channel(i):
        v = int(code[i:i+2], 16) / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(channel(i) for i in (0, 2, 4)) + (1,)


mesh = bpy.data.meshes.new("Changfeng plates")
for finish, (hex_color, metal, roughness) in finishes.items():
    mat = bpy.data.materials.new("CF " + finish)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF").inputs
    shader["Base Color"].default_value = mat.diffuse_color = linear(hex_color)
    shader["Metallic"].default_value = metal
    shader["Roughness"].default_value = roughness
    if finish in {"Ion", "Core"}:
        shader["Emission Color"].default_value = linear(hex_color)
        shader["Emission Strength"].default_value = 0.70 if finish == "Ion" else 1.35
    mesh.materials.append(mat)

vertices, faces, labels, weights = [], [], [], {}
side = 1
suffix = ""
front, back, outer, up = (0, -1, 0), (0, 1, 0), (1, 0, 0), (0, 0, 1)
slots = {key: i for i, key in enumerate(finishes)}


def point(p):
    return p[0] * side * .01, p[1] * .01, p[2] * .01


def ring(points, bone):
    start = len(vertices)
    vertices.extend(point(p) for p in points)
    indices = list(range(start, len(vertices)))
    weights.setdefault(bone, []).extend(indices)
    return indices


def face(ids, mat, smooth=False):
    faces.append(tuple(ids) if side == 1 else tuple(reversed(ids)))
    labels.append((slots[mat], smooth))


def shell(bone, mat, rows, smooth=False, bevel=None):
    # All section windings point along the path. A mirrored shell reverses
    # winding exactly once, including its planar end caps.
    ids = [ring(row, bone) for row in rows]
    face(ids[0][::-1], mat)
    for i, (bottom, top) in enumerate(zip(ids, ids[1:])):
        color = bevel if bevel and i == len(ids) - 2 else mat
        for j in range(len(top)):
            face([bottom[j-1], bottom[j], top[j], top[j-1]], color, smooth)
    face(ids[-1], mat)


def hull(bone, mat, rows, bevel=None):
    """Horizontal octagons (z, x, y, half width, half depth, cut, rake)."""
    def section(row):
        z, x, y, w, d, *shape = row
        cut, rake = (shape + [0])[:2] if shape else (.38, 0)
        k = 1 - cut
        corners = ((1,k),(k,1),(-k,1),(-1,k),(-1,-k),(-k,-1),(k,-1),(1,-k))
        return [(x+w*a, y+d*b, z+rake*b) for a,b in corners]
    shell(bone, mat, [section(row) for row in rows], bevel=bevel)


def block(bone, mat, c, w, d, h, bevel=None):
    x, y, z = c
    hull(bone, mat, [(z+h*t, x, y, w*k, d*k, .22)
                     for t,k in ((-1,.82),(-.76,1),(.76,1),(1,.82))], bevel)


def barrel(bone, mat, center, axis, rings, n=12, smooth=True):
    """Turn a radial profile about a hinge, port or axle."""
    a = Vector(axis).normalized()
    u = a.orthogonal().normalized()
    v = a.cross(u)
    basis = [u*cos(2*pi*i/n) + v*sin(2*pi*i/n) for i in range(n)]
    shell(bone, mat, [[Vector(center)+a*h+r*p for p in basis] for h,r in rings], smooth)


def cap(bone, mat, center, normal, radius, depth=.8, n=10):
    barrel(bone, mat, center, normal,
           [(-depth,radius*.9),(depth*.5,radius),(depth,radius*.8)], n, False)


def panel(bone, mat, points, normal, depth=.9, rim=None, inset=.08, ridge=0):
    """Chamfered relief. The inset can end in a folded central ridge."""
    n = Vector(normal).normalized()
    pts = [Vector(p) for p in points]
    center = sum(pts, Vector()) / len(pts)
    if sum((p-center).cross(pts[(i+1)%len(pts)]-center).dot(n)
           for i,p in enumerate(pts)) < 0:
        pts.reverse()
    a = ring([p-n*depth for p in pts], bone)
    b = ring(pts, bone)
    c = ring([p.lerp(center,inset)+n*min(.64,depth*.45) for p in pts], bone)
    face(a[::-1], mat)
    peak = ring([center+n*(ridge+min(.64,depth*.45))], bone)[0] if ridge else None
    for i in range(len(a)):
        face([a[i-1],a[i],b[i],b[i-1]],mat)
        face([b[i-1],b[i],c[i],c[i-1]],rim or mat)
        if peak is not None:
            face([c[i-1],c[i],peak],mat)
    if peak is None:
        face(c, mat)


def strip(bone, mat, p, q, width, depth, normal=back, tip=None):
    """Straight, tapered square bar with a visible face on each side."""
    a, b = Vector(p), Vector(q)
    t = (b-a).normalized()
    u = Vector(normal).cross(t).normalized()
    if u.length < .5:
        u = t.orthogonal().normalized()
    v = t.cross(u)
    shell(bone, mat, [[c+u*(w*x)+v*(depth*y) for x,y in
                       ((1,1),(-1,1),(-1,-1),(1,-1))]
                      for c,w in ((a,width),(b,width if tip is None else tip))])


def blade(bone, mat, start, end, profile, normal=back, rim=None):
    """Tapered spar with two bevels, a central keel and swept leading edge.
    Each station gives axial fraction, width, crown, and optional offset.
    """
    a, b = Vector(start), Vector(end)
    t = (b-a).normalized()
    u = Vector(normal).cross(t).normalized()
    v = t.cross(u)
    rows = []
    for fraction, w, d, *offset in profile:
        p = a.lerp(b,fraction) + u*(offset[0] if offset else 0)
        rows.append([p+u*(w*x)+v*(d*y) for x,y in
                     ((1,0),(.65,.68),(-.13,1),(-.89,.36),(-1,0),(-.61,-.64),(.28,-.9))])
    shell(bone,mat,rows,bevel=rim)


# Helmet and chest. A shallow black recess separates the two light slits
# from a faceted ivory mask. The crest is still visible from behind.
H, T, P, K = "Head", "Chest", "Pelvis", "Pack"
barrel(T,"Flex",(0,0,145),up,[(-9,8),(-2,9),(1,7),(9,6)])
barrel(T,"Steel",(0,0,148),up,[(-2,7.2),(-1,7.8),(.6,7.3)])
hull(H,"Ink",[(147,0,0,6,7),(152,0,0,10,10),(165,0,0,11,10.4),
              (171,0,.6,8,8),(174,0,1,3.5,4)],"Slate")
hull(H,"Inlet",[(151.5,0,-7,4.5,4),(157,0,-6,9,6),(162,0,-6,9.5,6.4),(163,0,-4,7,5)])
panel(H,"Pearl",[(0,-13.8,148),(-4.7,-11.3,153),(-4.4,-12.1,157),
      (0,-14,160),(4.4,-12.1,157),(4.7,-11.3,153)],front,1.4,"Edge",.1,1.6)
panel(H,"Lacquer",[(-2.5,-13.6,152),(0,-15,153.4),(2.5,-13.6,152),
                    (1.5,-13.3,147),(-1.5,-13.3,147)],front,.8,ridge=.8)
blade(H,"Steel",(0,-9,162),(0,4,179),[(0,3.6,2),(.54,3.1,3.6),(1,.3,.4)],outer)
panel(H,"Ion",[(0,-13.1,162),(-1.7,-12.5,166),(0,-11.4,170),(1.7,-12.5,166)],front)
# Load-bearing dark undersuit with floating abdominal lames.
hull(T,"Flex",[(99,0,0,11,9),(111,0,0,14,10),(124,0,0,18,12),(137,0,0,21,11),
               (142,0,0,14,9)])
for i in range(3):
    z=101+i*6.5
    hull(T,"Slate" if i!=1 else "Ink",
         [(z,0,0,12+i,9.6+i*.4,.32,1),(z+4,0,0,14+i,11+i*.5,.33,2),
          (z+6,0,0,13+i,10+i*.5,.35,1)],"Steel")
    panel(T,"Mist",[(-6,-10.6-i*.6,z+3.6),(0,-12.2-i*.6,z+1),
          (6,-10.6-i*.6,z+3.6),(5,-10.4-i*.6,z+.5),(0,-11.6-i*.6,z-1.2),(-5,-10.4-i*.6,z+.5)],front,.7)
hull(T,"Ink",[(115,0,0,14,10),(124,0,0,21,14),(137,0,0,23,13),(143,0,0,17,10)],"Steel")
hull(T,"Mist",[(140,0,0,10,9),(143,0,0,13,10.5),(145,0,0,10,10)])
for mat, radius,y in [("Flex",8,-14.2),("Gilt",6.6,-15.1),("Slate",5.8,-16.1),
                     ("Inlet",4.6,-17),("Ion",3.9,-17.5),("Core",2.1,-18.2)]:
    cap(T,mat,(0,y,130),front,radius,.75,8)
hull(P,"Flex",[(81,0,0,10,9),(87,0,0,17,11),(95,0,0,18,12),(104,0,0,13,10)])
hull(P,"Steel",[(94,0,0,18,12),(98,0,0,20,13),(101,0,0,17.5,11.7)],"Edge")
panel(P,"Ink",[(-7,-13,98),(0,-15,101),(7,-13,98),(4,-15,85),
               (0,-15.3,81),(-4,-15,85)],front,2,"Steel",.1,1.6)
panel(P,"Lacquer",[(-4,-15.5,97),(4,-15.5,97),(0,-17,88)],front,1,"Gilt",.12)
# Spine, circular saddle and backpack. Ring centers are landmarks in f383.
block(K,"Ink",(0,15.5,127),19,8,15,"Steel")
block(K,"Slate",(0,22,126),9.6,7.5,14.8,"Mist")
for mat, radius,y in [("Flex",9.5,29),("Steel",8.4,30),("Ink",7.5,31),
                     ("Inlet",6.2,31.6),("Ion",4.1,32.2),("Core",2.3,32.6)]:
    cap(K,mat,(0,y,130),back,radius,.75,12)
for i in range(3):
    strip(K,"Edge",(-5,30,113+i*2.5),(5,30,113+i*2.5),.54,.49)

def head_and_torso():
    cap(H,"Slate",(10,0,159),outer,5.8,1.7)
    cap(H,"Steel",(11.8,0,159),outer,4.7,1)
    cap(H,"Inlet",(12.5,0,159),outer,3.5,.7)
    cap(H,"Ion",(13,0,159),outer,1.8,.4,6)
    panel(H,"Mist",[(8,-6,162),(9,-1,168),(7,7,168),(10,8,153),(10,4,149),
                    (10,-4,150)],outer,1.6,"Edge",.08,1.2)
    panel(H,"Pearl",[(4.7,-11.4,157),(9.8,-7.7,160),(11.8,-5,149),
                     (10.1,-6,146),(6.8,-9.5,149)],(.6,-1,0),1.4,"Edge",.1,1)
    panel(H,"Pearl",[(.4,-12.6,163),(2,-9,170),(6.7,-7,171.2),(11.4,-4,164),
                     (9.2,-9.9,161),(2,-13,161)],front,2,"Edge",.07,1.2)
    panel(H,"Ion",[(1,-12.97,158.8),(8.5,-11.4,161.5),(6.6,-11.9,159.2),
                   (2.2,-13,157.5)],front,.55)
    strip(H,"Core",(1.9,-13.25,158.5),(6.6,-12.43,160.3),.35,.25,front,.16)
    for z in [153,154.5]:
        strip(H,"Ink",(1.25,-15,z),(3.8,-13.35,z+.5),.26,.4,front)
    # Paired swept antenna blades and short gilt brow.
    blade(H,"Pearl",(5,-3,165),(15,4,199),
          [(0,2.4,2.8),(.25,2.3,2.3,-1.2),(.7,1.05,1.3,-1),(1,.09,.09)],back,"Edge")
    strip(H,"Inlet",(7.1,-3.2,169),(14.25,2.7,195),.9,.57,front,.1)
    blade(H,"Gilt",(1,-12,164),(15.6,-8,176),[(0,1,1),(.34,1.5,1.3),(1,.1,.1)],front)
    blade(H,"Ink",(6,7,158),(10,12,180),[(0,3,3),(.33,3,2),(1,.12,.13)])
    panel(H,"Slate",[(.4,11,169),(8.5,8.3,165),(8,9,151),(2,11,148)],
          back,1,"Steel",.08,1.1)
    strip(H,"Ion",(2,11.8,164),(6.6,10.3,162),.55,.45,back,.35)
    # Breastplate over an undercut intake. Leave the small vanes recessed.
    panel(T,"Mist",[(5,-13,120),(17,-11,126),(21,-8,119),(13,-9.5,112),
          (6,-12,113)],front,2.7,"Edge",.08,1.8)
    panel(T,"Pearl",[(3,-14.4,138),(18,-12.5,145),(26,-8,141),(22,-13,134),
          (9,-16.8,129)],front,3,"Edge",.09,2.2)
    panel(T,"Inlet",[(9,-16,129.5),(22,-12,134),(21,-12,126),
                       (9,-15,122)],front,1,"Steel",.12)
    for i in range(3):
        strip(T,"Gilt",(10,-16.2,124.1+i*1.8),(20.8,-12.8,128+i*1.8),.4,.5,front)
    panel(T,"Slate",[(1,-13,139),(11,-12,144),(16,-9,144),(6,-15,137)],front,.9)
    strip(T,"Ion",(7,-16.6,135),(20,-14.1,140),.45,.4,front,.2)
    # Short front tassets can rotate with the thigh when seated.
    leg="Thigh"+suffix
    panel(leg,"Ink",[(5,-11,93),(19,-9,95),(24,-10,72),(12,-13,64),(6,-13,70)],
          front,2.3,"Steel",.09,1.7)
    panel(leg,"Pearl",[(7.6,-13.8,92),(18,-12.3,93),(21,-13,75),(13,-15,69),
                       (8.4,-14.4,75)],front,1.2,"Mist",.065,1)
    strip(leg,"Lacquer",(10,-15.65,78),(19,-14.6,80),.9,.4,front)
    cap(leg,"Gilt",(14,-15.3,89),front,1.3,.45,6)


def limbs():
    arm, elbow, hand = ("UpperArm"+suffix,"Forearm"+suffix,"Hand"+suffix)
    thigh, shin, foot = ("Thigh"+suffix,"Shin"+suffix,"Boot"+suffix)
    # The shoulder is a three-layer bell with a cut-out for the upper arm.
    barrel(arm,"Flex",(22,0,135),outer,[(-9,6),(-6,9.8),(5,10),(9,6)])
    hull(arm,"Ink",[(125,28,0,10,10),(136,27,0,14,13),(144,25,2,13,10),
                    (148,25,3,9,7)])
    hull(arm,"Pearl",[(133,29,0,12.6,13.1,.31,-1.4),(140,28,1,15,13,.35,-1),
                      (146.6,26,2,11.4,10.6),(149,25,3,7.8,7)],"Edge")
    for normal,y in ((front,-1),(back,1)):
        panel(arm,"Slate",[(20,y*11.5,143),(32,y*13,145),(43,y*10,139),
              (39,y*10.3,129),(29,y*13,134),(21,y*12.5,134)],normal,1.4,"Steel",.09,1)
        panel(arm,"Pearl",[(21,y*13,144),(35,y*12.9,145),(42,y*10.3,139),
              (30,y*14.8,137),(22,y*13.7,138)],normal,1.7,"Edge",.07,1.6)
        strip(arm,"Ion",(29,y*14,134.6),(40,y*11.8,136.5),.64,.55,normal,.36)
    panel(arm,"Mist",[(38,-10,139),(41,3,143),(40,10,136),(39,9,125),
                      (37,-6,123)],outer,2,"Steel",.12,1.5)
    for i in range(3):
        strip(arm,"Ink",(40,-3,127+i*2.4),(41,6,129+i*2.4),.52,.38,outer)
    hull(arm,"Flex",[(106,28,0,6,6),(112,28,0,7,7),(130,26,0,7,7)])
    hull(arm,"Mist",[(111,28,0,6.6,7.3),(115,28,0,8.3,8.2),
                     (126,27,0,8.5,8),(129,26,0,7.6,7.4)],"Pearl")
    barrel(arm,"Slate",(28,0,109),up,[(0,7.1),(2,7.6),(3,7.2)],10,False)
    # Captive annular bearings at elbow, knee and ankle.
    for joint,p,r,d in [(elbow,(28,0,108),6.6,6),(shin,(13,-1,49),8,7.6),
                        (foot,(13,0,10),6,7)]:
        barrel(joint,"Flex",p,outer,[(-d,r*.75),(-d*.8,r),(d*.83,r),(d,r*.83)])
        for material,t,size in [("Steel",0,.83),("Ink",.8,.7),("Gilt",1.2,.41),
                                ("Slate",1.8,.29)]:
            cap(joint,material,(p[0]+d+t,p[1],p[2]),outer,r*size,.6,8)
    hull(elbow,"Ink",[(83,29,-2,6.3,6),(88,29,-2,7.2,8),(101,28,0,9,9),
                      (105,28,0,7.5,7)],"Steel")
    hull(elbow,"Pearl",[(88,29,-2,7.7,8,.4,1),(91,29,-2,8.6,9,.4,1),
                       (99,28,0,9.4,9.6,.39,2),(103,28,0,8.9,8.6,.35,2)],"Mist")
    panel(elbow,"Slate",[(36,-7,99),(37,6,105),(38,9,99),(37,4,84),(35,-3,83)],
          outer,2,"Steel",.09,1.5)
    panel(elbow,"Mist",[(38,-6,97),(39,3,101),(39,6,98),(38,1,88),(37,-3,88)],
          outer,1.2,"Edge",.1,.9)
    strip(elbow,"Ion",(39.3,2,98.5),(38.9,-.2,90.4),.56,.5,outer,.4)
    panel(elbow,"Ink",[(24,8,102),(31,8,110),(34,12,116),(35,11,102),
          (31,10,92),(26,8,94)],back,1.4,"Steel",.1,1.3)
    barrel(elbow,"Steel",(29,-2,85),up,[(-1.5,5.9),(-1,6.5),(.7,6.5),(1.2,5.8)],10,False)
    block(hand,"Flex",(29,-2,79.2),5.3,5.6,5.6)
    # Four independent knuckles, curled distal plates and thumb.
    for i in range(4):
        x=25.2+i*2.58
        z=77-abs(i-1.4)*.64
        block(hand,"Slate",(x,-6,z),1.16,2.4,3.5,"Steel")
        block(hand,"Ink",(x,-2.4,z-3.6),1.13,2.74,1.64)
    strip(hand,"Ink",(24.6,-.4,81),(23.8,-6,77.6),2.25,1.9,outer)
    strip(hand,"Slate",(23.8,-6,77.6),(26.9,-7.2,75.3),1.85,1.9,outer)
    panel(hand,"Mist",[(24,3,81),(33,3.4,82),(34,4,76),(28,4,73.4),(23.7,3,76)],
          back,1.5,"Steel",.12,.5)
    # Front spur, floating knee shield, shin guards and a recessed calf duct.
    hull(thigh,"Flex",[(49,13,-1,7,7),(56,13,0,8.7,9),(83,12,0,10,10),
                       (93,11,0,8.7,8.7)])
    hull(thigh,"Pearl",[(55,13,-1,8.4,9,.49,1),(60,13,-.5,9.8,10,.42,2),
                       (75,12,.4,10.8,11.5,.32,1),(82,12,0,10.4,10.2)],"Mist")
    panel(thigh,"Slate",[(20,-6,82),(22,3,81),(22,7,69),(22,1,56),
          (21,-5,61)],outer,1.8,"Steel",.07,1)
    strip(thigh,"Gilt",(22.8,3.2,76),(22.9,.9,66),.65,.47,outer)
    hull(shin,"Ink",[(10,13,0,6.4,7.1),(22,13,.4,8.3,8.7),
                     (35,13,1.5,11.6,11.8),(46,13,0,8.9,8.4)],"Slate")
    hull(shin,"Mist",[(14,13,0,7,7.4),(18.4,13,-1,8.7,8.5),
                      (37,13,1.3,11.5,12.3),(42,13,.2,10.4,10.5)],"Steel")
    panel(shin,"Pearl",[(4,-8.2,37),(13,-11.8,42),(22,-8.5,36),
          (18.4,-9,16),(13,-12.4,13),(7,-9,18)],front,2,"Edge",.07,2.2)
    panel(shin,"Slate",[(5,-8.7,47),(9,-10.5,54),(17,-10.5,54),(21,-8.7,47),
          (18,-11,40),(13,-14.8,34),(8,-11,40)],front,2.7,"Steel",.09,2)
    panel(shin,"Pearl",[(8,-12.4,49),(13,-12.6,54),(18,-12.4,49),
                         (13,-16,40)],front,1.1,"Mist",.1,1)
    strip(shin,"Ion",(10,-14.7,46),(16,-14.7,46),.5,.51,front)
    panel(shin,"Slate",[(22,-6,38),(24,5,43),(24,11,38),(21.3,9,19),
          (20,-4,16)],outer,2,"Edge",.08,1.5)
    panel(shin,"Ink",[(5,10,38),(12,13.8,43),(21,11,38),(19,10.9,20),
                       (13,9.2,16),(7,10.9,20)],back,2,"Steel",.07,1.9)
    for i in range(3):
        strip(shin,"Edge",(8.8,15.4-.19*i,31+2.4*i),(17.2,15.4-.19*i,31+2.4*i),
              .54,.75)
    strip(shin,"Ion",(13,18.31,22),(13,15.7,37),.6,.66,back,.2)
    # A ring of shutters and a small downward booster below each calf.
    # In fast flight the boots trail the knees. The jets face aft (f343).
    barrel(shin,"Slate",(13,12,22),up,[(-7,4.4),(-4,5.9),(5,5.6),(9,3.8)],12)
    barrel(shin,"Mist",(13,12,22),up,[(-1,5.75),(3,5.9),(7,5.4),(10,3.1)],12)
    for i in range(8):
        a=2*pi*i/8
        x,y=cos(a),sin(a)
        strip(shin,"Steel",(13+x*5.7,12+y*5.7,20.45),(13+x*4.4,12+y*4.4,14.8),
              1.62,.55,(x,y,0),1.34)
    for z,r,m in [(15.1,4.71,"Ink"),(14.85,3.96,"Edge"),(14.43,3.17,"Inlet"),
                  (14.22,1.93,"Ion")]:
        cap(shin,m,(13,12,z),(0,0,-1),r,.35,12)
    # Chamfered heel, tread, articulated toe cap and ankle collar.
    hull(foot,"Flex",[(.06,13,-5.8,8.35,15.5,.25),(.95,13,-6,9.3,16.1,.26),
                      (3.7,13,-6,9.4,16.3,.24)],"Steel")
    hull(foot,"Ink",[(3.2,13,-6,9.4,16.5,.24),(6.7,13,-5.5,9.2,15.6,.33,.8),
                     (10.1,13,-1.7,8.1,10.7,.33,2),(12.5,13,0,6.9,8.2)],"Slate")
    hull(foot,"Slate",[(3,13,-15,8.3,7.8,.25),(6.5,13,-14.5,8,7.5,.3,1),
                       (9.3,13,-12,6.7,5,.27,1.7)],"Steel")
    strip(foot,"Mist",(7,-15.5,8.6),(19,-15.5,8.6),.85,.48,up)
    strip(foot,"Lacquer",(6,9.6,4.6),(20,9.6,4.6),.8,.66)
    for i in range(4):
        strip(foot,"Slate",(6,-15+6.5*i,.18),(20,-15+6.5*i,.18),1.65,.16,up)


def trim():
    # Shallow triangular tracks break up the flat ceramic on larger shells.
    arm, elbow, thigh, shin = (joint+suffix for joint in ("UpperArm","Forearm","Thigh","Shin"))
    strip(T,"Steel",(7,-15.88,132),(19.9,-14.2,136.9),.46,.41,front,.18)
    for j in range(3):
        strip(T,"Slate",(12+j*2.1,-14.95,139.2+.72*j),
              (13.4+j*2.1,-14.81,140.7+.72*j),.36,.32,front)
    panel(arm,"Ink",[(35,-8,142.5),(41,-5.4,140),(40,2,142),(34,1,146)],
          (.8,-.5,.6),1,"Steel",.11)
    for j in range(3):
        strip(arm,"Edge",(36.7+j*1.4,-5.9,143-j*.67),
              (36+j*1.4,-1.7,144.1-j*.6),.32,.47,up)
    panel(elbow,"Slate",[(25,-10.1,100),(31,-10.2,100.4),(34,-9.9,95),
                          (32,-10.7,91),(26,-11,91)],front,.72,"Edge",.07,.44)
    for j in range(2):
        strip(elbow,"Mist",(26,-11.9,93+j*2),(32,-11.9,94+j*2),.31,.37,front)
    strip(thigh,"Steel",(6.7,-8.9,63),(16,-10,60),.58,.48,front)
    strip(thigh,"Ink",(6.8,-8.5,62),(16,-10.5,59),.32,.4,front)
    panel(shin,"Mist",[(7.2,-10,32),(9.2,-12.4,34),(13,-15.2,28),(16.8,-12.4,34),
                        (18.9,-10,32),(13,-14,22.5)],front,.88,"Steel",.095,.45)
    strip(shin,"Slate",(10,-13.1,29),(12.88,-15.4,25),.34,.25,front)
    strip(shin,"Slate",(16,-13.1,29),(13,-15.4,25),.34,.25,front)
    for j in range(3):
        strip(shin,"Ink",(23.25,.3,29+j*2.7),(24.3,8.1,31+j*2.7),.56,.36,outer)
    # Recessed access screws on bridge, tasset roots and calf faces.
    for joint,p in ((K,(11.4,23.55,139.4)),(thigh,(18.3,-15.6,77.3)),
                    (arm,(24.5,-14.3,141.2)),(shin,(13,-14.8,19.9))):
        cap(joint,"Steel",p,back if joint==K else front,.73,.33,6)


def turbines():
    # Rotating nozzles clear the back of the hips at full brake deflection.
    jet="Jet"+suffix
    p=(19.5,27,128)
    strip(K,"Steel",(5,18,124),(25,20,128),5.1,5)
    cap(K,"Ink",(25,24,128),outer,8,3)
    cap(K,"Gilt",(27.8,24,128),outer,4.7,.8)
    barrel(jet,"Slate",p,up,[(-27,8.3),(-21,9.6),(-7,9.7),(-6.9,10.5),
          (6,10.8),(11,9.2),(15,6.9)],16)
    barrel(jet,"Pearl",p,up,[(-1,11.2),(1,11.7),(8,11.4),(13,9.6),
                               (16,6.7),(16.8,5.3)],16)
    for z,r in [(1.3,11.85),(8.8,11.35),(16.7,5.5)]:
        barrel(jet,"Edge",p,up,[(z-.58,r-.3),(z-.2,r),(z+.42,r)],16)
    barrel(jet,"Inlet",p,up,[(16.75,5.2),(17.1,4.4)],16)
    cap(jet,"Steel",(19.5,27,145),up,3.2,.36)
    for z,r,m in [(-1,11.55,"Ink"),(-4,10.97,"Steel"),(-6.1,10.93,"Ink"),
                  (-23.4,9.75,"Edge"),(-25.4,9.6,"Inlet")]:
        barrel(jet,m,p,up,[(z-.95,r-.5),(z-.52,r),(z+.68,r),(z+.95,r-.55)],16)
    for i in range(12):
        a=2*pi*i/12
        x,y=cos(a),sin(a)
        strip(jet,"Edge" if i%2 else "Mist",(19.5+10.35*x,27+10.35*y,121.6),
              (19.5+9.32*x,27+9.32*y,105.3),1,.86,(x,y,0),.75)
    for i in range(8):
        angle=2*pi*i/8
        x,y=cos(angle),sin(angle)
        strip(jet,"Steel",(19.5+10.96*x,27+10.96*y,137.6),
              (19.5+7.04*x,27+7.04*y,142.7),.23,.42,(x,y,0),.15)
        cap(jet,"Slate",(19.5+11.48*x,27+11.48*y,134.3),(x,y,0),.6,.49,6)
    # Overlapping nozzle petals around an inset ceramic throat.
    for i in range(10):
        a=2*pi*i/10
        x,y=cos(a),sin(a)
        strip(jet,"Steel",(19.5+8.7*x,27+8.7*y,102.8),(19.5+7.1*x,27+7.1*y,97.8),
              2.64,.7,(x,y,0),1.88)
    for z,r,m in [(101,8.9,"Ink"),(99.6,7.55,"Ion"),(98.9,6.64,"Inlet"),
                  (98.45,5.4,"Core")]:
        cap(jet,m,(19.5,27,z),(0,0,-1),r,.47,16)
    strip(jet,"Slate",(15.5,38.25,131.5),(23.5,38.25,131.5),.86,.56)
    strip(jet,"Ion",(17.5,38.98,131.5),(21.5,38.98,131.5),.42,.24)


def spar(joint, a, tip, stations, lower=False):
    """Full-depth leading edge, inset light channel and stepped trailing edge.
    Share vertices along each seam, including both sides of the foil.
    """
    a,b=Vector(a),Vector(tip)
    t=(b-a).normalized()
    u=Vector(back).cross(t).normalized()
    v=t.cross(u)
    # The inset sits inside a dark U-channel. The strip of light is a
    # continuous surface with its own thickness rather than a coplanar decal.
    profile=[
        (1,0,"Steel"),(.91,.36,"Edge"),(.69,.65,"Pearl"),(.38,.85,"Mist"),
        (.23,.93,"Steel"),(.17,.74,"Ink"),(.045,.78,"Inlet"),
        (-.07,.82,"Ion"),(-.215,.85,"Inlet"),(-.26,1,"Edge"),
        (-.68,.71,"Pearl"),(-.93,.31,"Mist"),(-1,0,"Edge"),
        (-.88,-.42,"Steel"),(-.43,-.83,"Mist"),(-.31,-.86,"Edge"),
        (-.27,-.73,"Ink"),(.04,-.82,"Inlet"),(.21,-.78,"Ion"),
        (.25,-.89,"Steel"),(.59,-.7,"Slate"),(.86,-.39,"Mist")]
    rows=[]
    for f,w,d in stations:
        # The camera sees a thin edge on the outer half of each spar.
        c=a.lerp(b,f) + u*(1.25 if lower else 2.45)*sin(f*pi)
        width=w*(.73 if lower else .7)
        rows.append(ring([c+u*x*width+v*y*d*.84 for x,y,_ in profile],joint))
    face(rows[0][::-1],"Ink")
    for i,(start,end) in enumerate(zip(rows,rows[1:])):
        for j,(_,_,m) in enumerate(profile):
            if i==0 and m!="Ion":
                m="Slate" if j%3 else "Steel"
            elif i==2 and m not in {"Ion","Inlet","Ink"}:
                m="Steel" if not lower else "Mist"
            elif i==1 and m=="Pearl" and not lower:
                m="Mist"
            face([start[j-1],start[j],end[j],end[j-1]],m)
    face(rows[-1],"Edge")


def wings():
    main="Wing"+suffix
    fin="Vane"+suffix
    strip(K,"Ink",(8,16,138.5),(49,24,144.5),7.6,5.9)
    panel(K,"Slate",[(27,23,144.5),(44,25,149.5),(50,23,142.5),(42,23,128.5),
          (34,24,125.5),(30,24,132.5)],back,6.5,"Ink",.12,1.8)
    for z in (131.5,134.5,137.5):
        strip(K,"Steel",(33.5,25,z),(40,25,z+1.4),.58,.6)
    panel(K,"Ink",[(2.1,21,143),(13.5,21,150),(22,21,147),
          (26,21,141),(7,22,137)],back,2.7,"Steel",.09,1.3)
    strip(K,"Steel",(4.5,22.6,144),(13,22.5,148),.6,.6,back,.4)
    strip(K,"Steel",(17,22,142.5),(44,29,148.5),2.25,1.8)
    panel(K,"Pearl",[(18,24,147.5),(28,24,154.5),(34,25,166.5),(48,25,172.5),
          (41,26,148.5),(28,27,140.5)],back,4,"Edge",.07,2)
    blade(K,"Mist",(32,21,148.5),(56,24,177.5),[(0,6,5),(.43,4,4),(1,.2,.2)])
    strip(K,"Gilt",(33.6,28.9,152.5),(42.5,26.5,167.5),.89,.51,back,.17)
    for r,y,m in [(9.7,25,"Ink"),(9,28,"Mist"),(7,30,"Steel"),(5.7,32,"Inlet"),
                   (3.5,33,"Edge"),(1.7,34,"Gilt")]:
        cap(K,m,(47,y,144.5),back,r,1.6,12)
    for j in range(6):
        cap(K,"Ink",(47+7.5*cos(j*pi/3),29.9,144.5+7.5*sin(j*pi/3)),back,.71,.35,6)
    spar(main,(46,24,146.5),(160,51,210.5),
         [(0,6.5,5),(.12,10,6.1),(.31,10.1,6.2),(.324,10.1,6.15),
          (.56,9.65,5.15),(.78,6.8,3.2),(.965,1.95,.95),(1,.11,.08)])
    # Root fairing on the leading edge and three recessed louvers.
    blade(main,"Ink",(45,22,149.5),(94,37,183.5),
          [(0,5,5),(.39,7,5),(.76,4,2),(1,.17,.1)],front)
    panel(main,"Pearl",[(47,29,153.5),(57,32,163.5),(87,39,178.5),(78,40.5,169.5),
                         (56,36,155.5)],back,3.6,"Edge",.1,1.3)
    panel(main,"Slate",[(52,22,158.5),(61,22,169.5),(88,35,178.5),(71,27,165.5)],
          front,3,"Steel",.12,1.1)
    for i in range(3):
        strip(main,"Gilt" if i==0 else "Ink",(53+i*4,33.2+i*1.2,156.5+i*2),
              (56+i*4,33.2+i*1.2,162+i*2),.65,.55,back)
    spar(fin,(46,22,141.5),(129,57,55.5),
         [(0,5.7,4),(.17,8.7,5.8),(.42,8.6,5.1),(.437,8.6,5.1),
          (.69,6.15,3.2),(.95,1.5,.91),(1,.11,.09)],True)
    # Separated second feather with its own load path.
    blade(fin,"Mist",(45,21,137.5),(75,36,88.5),
          [(0,3.8,3.6),(.37,6.2,4.5,-4),(.67,4.6,3.3,-3.7),(1,.11,.13)],front)
    strip(fin,"Steel",(46,25,133.5),(72.5,36,91.5),1,.66,back,.33)


def tail():
    # Overlapping lacquered lamellae fan out from the sacrum. Separate
    # tassets can lift to clear a folded knee and a motorcycle seat.
    skirt="Mantle"+suffix
    for i in range(3):
        x=2+8*i
        y=15+3.6*(2-i)
        blade(skirt,"Ink" if i!=1 else "Lacquer",(x*.81,y-5,94),(x*1.46,y+14,32+6*i),
              [(0,5,2.2),(.28,7.5,3.1),(.86,7.3,2.6),(1,.9,1)],back,"Slate")
        strip(skirt,"Steel" if i==0 else "Lacquer",(x*.86,y-.4,88),
              (x*1.46,y+15.8,37+6*i),.76,.45,back,.26)
    # A central fluted ridge with slashes of lacquer and raised metal edges.
    blade(skirt,"Lacquer",(2.8,23,93),(6.2,40,38),
          [(0,1.4,.9),(.55,1.7,1.35),(.93,.85,.8),(1,.22,.23)],back,"Slate")
    strip(skirt,"Steel",(6.8,23,84),(10,38,42),.37,.34,back,.16)
    strip(skirt,"Slate",(11.8,21.7,87),(16.3,36.9,43),1.3,.98,back,.27)
    panel(skirt,"Ink",[(17,11,97),(26,7,94),(42,15,66),(41,22,41),
                         (31,25,43),(19,22,62)],(.82,.65,0),3,"Slate",.06,1.75)
    panel(skirt,"Lacquer",[(23,11,90),(25,9,89),(40,17,58),(38,22,44),
                             (35,22,47)],(.82,.65,0),1.8,"Ink",.1,1.25)
    strip(skirt,"Gilt",(27,14,82),(39,21,51),.63,.63,outer,.24)
    guard="Guard"+suffix
    blade(guard,"Slate",(20,22,97),(52,46,40),
          [(0,7.8,3.2),(.16,11,4.9),(.72,7.4,3.3),(.99,4.3,2.2),(1,3.3,1.7)])
    blade(guard,"Ivory",(21,24,96),(51.4,47.8,40.8),
          [(0,7.4,3),(.16,10.2,5),(.75,7.5,3.4),(1,3.8,2.1)],back,"Gilt")
    strip(guard,"Edge",(14.3,26.2,87),(38,44.3,52),.87,.84,back,.52)
    strip(guard,"Gilt",(32,32.9,89),(49,44.65,57),.63,.6,back,.37)
    for i in range(3):
        x,y,z = 43.6+i*2.64,46.3+1.02*i,54.8-4.93*i
        strip(guard,"Silk" if i!=1 else "Lacquer",(x,y,z),(x+2.03,y+.9,z-4.07),
              6.4-i*.84,1.18,back,5.9-i*.86)
        cap(guard,"Gilt",(x+1.4,y+1.45,z-1.8),back,.78,.45,6)
    # Ribbons have a continuous folded cross-section across the bone chain.
    # Shared rings at each pivot prevent seams during a bank.
    # The two selvages turn around the length of a thin folded strip.
    # Preserve thickness in crosswind. Reduce the width only at the loose tip.
    axis=(Vector(sash_point(1))-Vector(sash_point(0))).normalized()
    tangent=Vector((1,0,-axis.x/axis.z)).normalized()
    normal=tangent.cross(axis)
    sections=[]
    for i in range(16):
        j=i/3
        center=Vector(sash_point(j))
        twist=.65*sin(j*2.6-.5)+.095*j
        u=tangent*cos(twist)+normal*sin(twist)
        v=normal*cos(twist)-tangent*sin(twist)
        w=3.9 if i<12 else 3.9-.77*(i-11)
        sections.append(ring([center+u*(dx*w)+v*dy for dx,dy in
                              [(-1,0),(-.7,.19),(.22,.48),(1,.05),(.25,-.08),(-.67,-.22)]],
                             "Sash"+str(min(i//3,4))+suffix))
    face(sections[0][::-1],"Lacquer")
    for i,(a,b) in enumerate(zip(sections,sections[1:])):
        for k in range(6):
            mat="Lacquer" if k in (0,1,5) or i==13 else "Silk"
            face([a[k-1],a[k],b[k],b[k-1]],mat)
    face(sections[-1],"Silk")


def sash_point(j):
    return (32+4.6*j, 25+10.85*j, 94-21.7*j)


rig = bpy.data.objects.new("ChangfengRig", bpy.data.armatures.new("Changfeng rig"))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, a, b, parent="Root"):
    part=rig.data.edit_bones.new(name)
    part.head,part.tail=point(a),point(b)
    if parent:
        part.parent=rig.data.edit_bones[parent]


bone("Root",(0,0,0),(0,0,15),None)
bone(P,(0,0,93),(0,0,105))
bone(T,(0,0,105),(0,0,142),P)
bone(H,(0,0,142),(0,0,173),T)
bone(K,(0,11,129),(0,11,138),T)
for side,suffix in ((1,"_L"),(-1,"_R")):
    bone("UpperArm"+suffix,(22,0,135),(28,0,108),T)
    bone("Forearm"+suffix,(28,0,108),(29,-2,85),"UpperArm"+suffix)
    bone("Hand"+suffix,(29,-2,85),(29,-2,74),"Forearm"+suffix)
    bone("Thigh"+suffix,(12,0,93),(13,-1,49),P)
    bone("Shin"+suffix,(13,-1,49),(13,0,10),"Thigh"+suffix)
    bone("Boot"+suffix,(13,0,10),(13,-13,5),"Shin"+suffix)
    bone("Vernier"+suffix,(13,12,14),(13,12,17),"Shin"+suffix)
    bone("Jet"+suffix,(19.5,27,128),(19.5,27,140),K)
    bone("Exhaust"+suffix,(19.5,27,97.8),(19.5,27,103),"Jet"+suffix)
    bone("Wing"+suffix,(47,24,144.5),(47,24,163.5),K)
    bone("Vane"+suffix,(47,24,144.5),(47,24,131.5),K)
    bone("Wake"+suffix,(160,51,210.5),(160,51,214.5),"Wing"+suffix)
    bone("Guard"+suffix,(20,22,97),(20,22,83),P)
    bone("Mantle"+suffix,(10,12,93),(10,12,77),P)
    for i in range(5):
        bone("Sash"+str(i)+suffix,sash_point(i),sash_point(i+1),
             P if not i else "Sash"+str(i-1)+suffix)
    head_and_torso()
    limbs()
    trim()
    turbines()
    wings()
    tail()
bpy.ops.object.mode_set(mode="OBJECT")

body=bpy.data.objects.new("Changfeng",mesh)
scene.collection.objects.link(body)
mesh.from_pydata(vertices,[],faces)
if mesh.validate(verbose=True):
    raise ValueError("Invalid geometry")
for polygon,(color,smooth) in zip(mesh.polygons,labels,strict=True):
    polygon.material_index=color
    polygon.use_smooth=smooth
mesh.update()
if any(p.area < 1e-10 for p in mesh.polygons):
    raise ValueError("Degenerate plate")
body.parent=rig
for name,ids in weights.items():
    assert name in rig.data.bones, name
    body.vertex_groups.new(name=name).add(ids,1,"REPLACE")
body.modifiers.new("Articulation","ARMATURE").object=rig
rig.data.display_type="STICK"
rig.animation_data_create()
bones=rig.pose.bones
basis={b.name:b.matrix_local.to_quaternion() for b in rig.data.bones}


def rotate(name,x=0,y=0,z=0):
    q=basis[name]
    bones[name].rotation_quaternion=q.inverted() @ Euler((x,y,z),"XYZ").to_quaternion() @ q


def stride(theta, pelvis):
    """Bake two-link IK in the sagittal plane, in centimetres.

    The grounded boot moves aft by ~40 cm/radian, matching the ordinary
    2.48 rad/m stride in game.ts. It rolls onto the toe before recovery.
    The 21.3 cm toe, 9.7 cm heel and bind offsets come from limbs().
    """
    step = atan2(sin(theta), cos(theta))
    lift = max(0, (abs(step) - .72) / (pi - .72))
    arc = sin(lift * pi / 2)**2
    pitch = (.54 if step > 0 else -.21) * sin(step)**2 + .49 * arc
    sole = 9.94 * cos(pitch) + (21.3 if pitch > 0 else -9.7) * sin(pitch)
    height = sole - 1.56 + (33 if step > 0 else 25) * arc
    reach = -41 * sin(step)
    down = pelvis - height
    thigh, shin = hypot(44, 1), hypot(39, 1)
    bend = acos(max(-1, min(1, (reach**2 + down**2 - thigh**2 - shin**2)/(2*thigh*shin))))
    angle = atan2(-reach, down) - atan2(shin*sin(bend), thigh + shin*cos(bend))
    hip = angle - atan2(-1, 44)
    knee = bend + atan2(-1, 44) - atan2(1, 39)
    return hip, knee, pitch - hip - knee


def pose(state,phase):
    run, bike, surf = state=="Run", state=="Bike", state=="Surf"
    cruise, hover, brake = state=="Glide", state=="Hover", state=="Drop"
    air=cruise or hover or brake
    wave,breath=sin(phase),cos(phase)
    height=(-8+5*wave**2 if run else -7 if surf else -1.6 if bike else
            -4 if brake else .4*wave if air else 0)
    bones[P].location=basis[P].inverted() @ Vector((0,.12 if bike else 0,height*.01))
    rotate(P,.707 if cruise else -.065 if brake else 0)
    rotate(T,.21 if run else .62 if bike else .29 if surf else .12 if cruise else
           .035+.015*breath, .036*wave if run else 0, .13*wave if run else 0)
    rotate(H,-.17 if run or surf else -.47 if bike or cruise else -.05+.017*wave,
           0,-.12*wave if run else .045*wave)
    for s,q in ((1,"_L"),(-1,"_R")):
        def turn(name,x=0,y=0,z=0):
            rotate(name+q,x,s*y,s*z)
        hip, knee, ankle = -.058,.116,-.058
        arm, elbow, out = .115+.017*wave,-.26,.108
        if run:
            hip,knee,ankle=stride(phase + (pi if s>0 else 0),93+height)
            arm,elbow,out=.26+.8*wave*s,-1.31+.17*wave*s,.17
        elif bike:
            hip,knee,ankle=-1.24,1.63,-.38
            arm,elbow,out=-1.42,-.65,-.105
        elif surf:
            hip,knee,ankle=-.38-.19*s,.76,-.36+.14*s
            arm,elbow,out=-.77,-1.07,-.11
        elif air:
            if hover:
                # Near-vertical legs with a small fore-aft offset and loose ankles.
                hip=-.098+.052*s+.018*wave
                knee=.175+.023*s+.021*breath
                ankle=.145+.025*s-hip-knee
            else:
                hip=-.106+.09*wave*s if cruise else -.38+.14*s
                knee=.71+.04*breath if cruise else .77
                ankle=-.28 if brake else .13
            arm,elbow,out=(.62,-.37,.18) if cruise else (-.24,-.44,.4 if brake else .27)
        stance=.008+.004*wave if hover else -.134 if air else -.17 if bike else -.08 if surf else -.025
        turn("Thigh",hip,stance)
        turn("Shin",knee)
        turn("Boot",ankle,0,.065 if not air else 0)
        turn("UpperArm",arm,-out)
        turn("Forearm",elbow)
        # Vector thrust aft in forward flight, down on final approach.
        turn("Jet",.65 if cruise else .12 if hover else .095 if brake else .045,
             -.112 if air else 0)
        # In flight open the upper spars and rotate the lower feathers outward.
        fold=.83 if bike or surf else .46 if run else .045 if air else .24
        turn("Wing",-.11 if cruise else 0,.226 if cruise else -.05 if air else -.046,fold)
        turn("Vane",.29 if cruise else 0,.12 if cruise or bike else -.008 if air else .01,
             .38 if cruise else fold)
        turn("Guard",.52 if bike else .24 if run else .32 if cruise else .04*wave,
             .035 if cruise else -.048 if air else .055)
        turn("Mantle",.86 if bike else .44 if run else .24 if cruise else .14 if surf else .02,
             -.21 if cruise else -.04)
        # Seat the rear plates just clear of the upper thigh armor in Hover.
        mantle="Mantle"+q
        bones[mantle].location=basis[mantle].inverted() @ Vector((0,.009 if hover else 0,0))
        # The waist leads the narrow hem. Delay the outer folds as they flutter.
        for i in range(5):
            swing=sin(phase-.72*i+.7*s)
            ahead=.35 if cruise else .75 if bike else .65 if run else .16 if air else .405
            spread=.78 if cruise else .89 if hover and s>0 else .75 if air else .36 if run else .12
            turn("Sash"+str(i), (ahead if not i else -.09 if i==4 else 0)+swing*(.103 if cruise else .152 if air or run else .062),
                 (-spread if not i else (.22 if i==4 and air else .032))
                 +(.22 if air else .087)*cos(phase*2-1.52*i+s),
                 (.19 if air else .085)*swing)


for name in ("Run","Bike","Surf","Drop","Glide","Hover","Idle"):
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    rig.animation_data.action=action
    for frame in range(0,31,1 if name=="Run" else 2):
        pose(name,2*pi*frame/30)
        for b in bones:
            if b.name==P or (name=="Hover" and b.name.startswith("Mantle_")):
                b.keyframe_insert(data_path="location",frame=frame)
            if b.name not in ("Root",K) and not b.name.startswith(("Exhaust","Wake","Hand","Vernier")):
                b.keyframe_insert(data_path="rotation_quaternion",frame=frame)
    rig.animation_data.action=None
rig.animation_data.action=bpy.data.actions["Idle"]
scene.frame_set(1)
body.select_set(True)
rig.select_set(True)
output=ROOT/"source-code/frontend-web-ux/public/assets/changfeng.glb"
bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",use_selection=True,
                          export_animations=True,export_animation_mode="ACTIONS",
                          export_force_sampling=True,export_skins=True,export_yup=True,
                          export_frame_range=False,export_materials="EXPORT")
print("CHANGFENG",len(vertices),"vertices",len(faces),"faces",len(bones),"bones",
      len(weights),"weighted joints",output,flush=True)

# A relightable inspection stage belongs to the source file only.
scene.world=bpy.data.worlds.new("Dawn")
scene.world.color=(.065,.09,.16)
scene.render.engine="CYCLES"
scene.cycles.samples=16
scene.cycles.use_denoising=True
scene.render.resolution_x=1500
scene.render.resolution_y=1050
scene.render.resolution_percentage=100
scene.view_settings.view_transform="AgX"
scene.view_settings.look="AgX - Medium High Contrast"


def aim(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()


for pos,energy,size,color in [
    ((-2.8,-3.6,4.7),400,2.8,(1,.91,.79)),
    ((3,-2,2.4),245,2.35,(.60,.81,1)),
    ((-1.9,3,4.2),490,2.5,(.66,.85,1)),
    ((2.4,2.6,2.3),230,1.8,(.9,.94,1)),
]:
    bpy.ops.object.light_add(type="AREA",location=pos)
    light=bpy.context.object
    light.data.energy=energy
    light.data.size=size
    light.data.color=color
    aim(light,(0,0,1.18))

# A seamless cove keeps the far edge of the ground out of the helmet
# and wing silhouette. Keep the studio finish separate from the armor.
profile = [(-10, 0), (4, 0)]
for i in range(1, 25):
    angle = i * pi / 48
    profile.append((4 + 2 * sin(angle), 2 * (1 - cos(angle))))
profile.append((6, 8))
cove = bpy.data.meshes.new("Studio sweep")
cove.from_pydata([(x, y, z) for y, z in profile for x in (-12, 12)], [],
                 [(i, i + 1, i + 3, i + 2) for i in range(0, 2 * len(profile) - 2, 2)])
for panel in cove.polygons:
    panel.use_smooth = True
stage = bpy.data.objects.new("Studio floor", cove)
scene.collection.objects.link(stage)
stage.location.z = -.006
stage.rotation_euler.z = atan2(2.8, 7.8)
paint = mesh.materials[slots["Ink"]].copy()
paint.name = "Studio graphite"
paint.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = .42
cove.materials.append(paint)
bpy.ops.object.camera_add(location=(2.8,-7.8,2.55))
scene.camera=bpy.context.object
scene.camera.data.lens=74
aim(scene.camera,(0,0,1.12))
scene.render.filepath="//changfeng.png"
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        space=area.spaces.active
        space.region_3d.view_perspective="CAMERA"
        space.shading.color_type="MATERIAL"
        space.overlay.show_overlays=False
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active=rig
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/"models/changfeng.blend"),compress=True)
