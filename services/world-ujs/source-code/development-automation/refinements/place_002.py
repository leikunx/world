"""Library south entrance. The outline, steps and lettering stay registered to
the source. Photos 实拍002/004/014, 英网07/11 and the 2020 aerial on page 81
distinguish the open canopy from the roof behind it. Unit sizes are estimates.
"""
from math import radians
import numpy as np

ANCHOR = (-389., -193.)
YAW = radians(-10)
FRAME = (-393.8, -221., 17., 245.)


def drop(m, slot, first, end, lo, hi):
    t = m.original_triangles(slot)
    region = t[first:end]
    if not (np.allclose(region.min((0,1)), lo, atol=.006, rtol=0)
            and np.allclose(region.max((0,1)), hi, atol=.006, rtol=0)):
        raise ValueError(("Library source changed", slot))
    keep = np.ones(len(t), dtype=bool)
    keep[first:end] = False
    m.cut(slot, first, end-first)
    m.retain(slot, keep)


def cladding(m):
    # Replace just 11 x 13 square-aligned blocks. The right window strip
    # beside them, its lintels and the wall core are separate original parts.
    drop(m, 164, 2502, 4218, [13.967,-29.949,6.035],[42.552,-29.686,29.779])
    panel = m.part("002-01 门厅东翼冷灰石材与错缝", 164)
    edge = m.part("002-02 石材收口和分层压条", 164)
    left, right = 13.967, 42.552
    z0, top = 6.035, 29.779
    edge.block((left+right)/2, -29.744, z0, right-left, .091, top-z0, "515b63")
    # Visible large light and dark horizontal patches span several stone
    # units. Stagger vertical joints with half units on alternate courses.
    light = ((1,5), (5,8), (0,3), (4,6), (8,11), (2,5), (9,11), (6,9),
             (1,3), (4,7), (8,11), (0,3), (6,9), (1,4), (7,10), (3,6))
    w, h = (right-left)/11, (top-z0)/16
    for j, (a,b) in enumerate(light):
        offset = .5 if j%2 else 0.
        for k in range(11+j%2):
            start = max(0, k-offset)
            end = min(11, k+1-offset)
            tint = ("c5cacc", "c0c6ca", "c4c8cb") if a<=k<b else ("959fa8", "9ba4ae", "939da7", "97a1aa")
            x = left + (start+end)*.5*w
            panel.block(x, -29.854, z0+j*h+.016, (end-start)*w-.033,
                        .186, h-.032, tint[(k+j*3)%len(tint)])
    for x in (left, right):
        edge.block(x, -29.93, z0, .077, .136, top-z0, "788894")
    for z in (z0,top):
        edge.block(28.25, -29.94, z-.065, 28.6, .245, .13, "727b84")

    # The original characters project 0.48 units in front of the face.
    # Contact shadows use those exact front triangles, never generated text.
    shadow = m.part("002-03 金属馆名背后接触阴影", 164)
    for slot in (165,166,167):
        glyph = m.original_triangles(slot)
        cap = glyph[glyph[:,:,1].max(axis=1)<-30.425].copy()
        if len(cap) < 150:
            raise ValueError("Check embossed lettering")
        cap[:,:,0] += .105
        cap[:,:,1] = -29.957
        cap[:,:,2] -= .134
        # Project only the front faces with stable plan area.
        area = np.cross(cap[:,1]-cap[:,0], cap[:,2]-cap[:,0])
        for p in cap[np.abs(area[:,1])>1.e-7]:
            shadow.mesh(p.tolist(), [(0,1,2)], "53585c")


def canopy(m):
    # The original full roof slab and 3.8 deep solid beam conceal an existing
    # lattice. Restore the opening over the lobby, maintaining the outer span,
    # rear skylights and depth of the two projecting side frames.
    drop(m,168,248,272,[-61.745,-35.579,31.048],[61.,34.939,34.329])
    # Preserve the enclosed footprint, including both spaces just behind
    # the vestibule. Only the outer horizontal grille spans a public walk.
    deck=m.part("002-04 退台屋面与门厅开口",168,"wall")
    rim=m.part("002-05 浅色悬挑外框和檐口分格",168)
    joist=m.part("002-06 外挑檐下钢梁与格栅",168)
    web=m.part("002-07 门厅两翼桁架腹杆和立柱",168)
    deck.block(-.373,6.57,31.048,118.384,56.738,1.072,"8a9296")
    for sign in (-1,1):
        deck.block(-.373+sign*36.81,-25.28,31.048,44.77,6.965,1.072,"90999e")
    rim.block(-.373,-34.95,32.747,122.745,1.255,1.581,"dcdedb")
    rim.block(-.373,-35.567,32.747,122.745,.075,.106,"829299")
    rim.block(-.373,-35.595,33.543,122.745,.066,.034,"a0a7aa")
    for j in range(1,48):
        rim.block(-61.745+j*122.745/48,-35.595,32.87,.038,.067,1.43,"a2abad")
    # Steel edge and longitudinal ribs span the air gap, including the
    # central recess. Retain the shallow horizontal grille in group 182.
    for y in (-34.48,-31.15,-28.54):
        for z in (30.62,32.37):
            joist.block(-.373,y,z,116.72,.225,.27,"445760")
    for j in range(33):
        x=-58.41+j*3.628
        length=12.60 if abs(x+.373)<14.8 else 6.46
        for z in (30.77,32.38):
            joist.block(x,-34.58+length/2,z,.245,length,.22,"536873")
        for y in (-34.46,-31.15,-28.52):
            web.block(x,y,30.76,.163,.173,1.75,"566971")
            if j < 32:
                z1,z2 = (30.84,32.37) if j%2 else (32.37,30.84)
                web.beam((x,y,z1),(x+3.628,y,z2),.128,"465d67",square=True)
        if j%4==0:
            web.block(x,-28.51,29.77,.318,.32,2.94,"707f84")
    for j in range(25):
        joist.block(-14.5+1.175*j,-26.88,30.59,.126,9.96,.158,"6b838c")


def detail(m):
    cladding(m)
    canopy(m)
