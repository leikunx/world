"""Land-use adjustments for the current playing fields.

Use the XUJC plan for paths and the later field divisions. Keep the XMU
illustration data intact. The game and rasterizer share dimensions and poses.
"""
import math
import cv2
import numpy as np


def grounds(land, xx, zz, pt, path, box, sites):
    # Paved edges only. Do not classify the entire wooded district as a plaza.
    box(368, 615, -77, -5, 2)
    box(370, 465, -268, -123, 1)
    box(374, 453, -253, -124, 2)
    box(380, 404, -248, -209, 1)
    box(623, 801, -158, -100, 2)
    box(616, 799, -100, -95, 1)
    box(622, 801, -172, -167, 1)
    box(626, 790, -80, -5, 2)
    box(628, 787, -81, -74, 1)
    box(690, 696, -70, 3, 1)
    box(778, 797, -72, -15, 1)
    box(704, 741, 2, 8, 1)
    box(-629, -559, 5, 49, 2)
    # Routes from the field groups continue to the streets, with a gap in
    # each planting strip at the entrances. Leave the canal bed in place.
    for pts, width, kind in [
        ([(361,-190),(361,-253),(365,-278),(393,-310)], 7.2,3),
        ([(376,-250),(376,-267),(381,-281)],4,2),
        ([(362,-212),(379,-212),(405,-212),(405,-251)],4.4,2),
        ([(361,-121),(452,-121),(490,-148),(522,-155),(595,-155),(618,-162),
          (723,-162),(802,-162),(831,-231)], 5.3,3),
        ([(377,-94),(431,-94),(599,-94)], 3,2),
        ([(617,-88),(617,-150),(621,-163)], 3.6,2),
        ([(720,-171),(720,-91)],5.2,2),
        ([(601,-4),(601,20),(612,50)],4.6,2),
        ([(363,-4),(598,-4)],4.7,2),
        ([(369,-79),(369,-5)],3.2,2),
        ([(476,-86),(476,-4)],4,2),
        ([(783,-87),(785,-58),(790,-39),(806,-32)],4.3,2),
        ([(621,66),(592,79),(549,107),(460,135),(358,140)],6.7,3),
        # The Nan'guang road through the dormitories is in residential_walks.py.
        ([(-592,-6),(-595,18),(-594,57)],3.4,2),
        ([(-562,10),(-559,44),(-523,49)],3.5,2),
    ]:
        path(pts,width,kind)
    for x in (392, 449, 476, 561, 605, 719, 785):
        path([(x,-90),(x,-73)],4.5,2)
    for z in (-27, -53):
        path([(690,z),(705,z)],3.8,2)
    # Keep the watercourse open between Moon Bridge Road and the lake.
    # The outer bank footpath passes the edge of the western ball courts.
    path([(618,-166),(616,-137),(615,-118),(616,-102)],3,2)
    # Home is at the northeast edge. Rounded outfield, warning track,
    # broad arc of exposed soil, and turf are continuous under the chalk.
    b = sites["diamond"]
    dx, dz = b["x"]-xx, b["z"]-zz
    r, a = b["r"], b["offset"]
    field = np.hypot(np.maximum(dx-a,0),np.maximum(dz-a,0))
    inside = (dx > -7.9) & (dz > -7.9) & (dx+dz > -9.6)
    # Join the two foul boundaries tangentially to the outfield curve.
    inside &= field < r
    land[inside] = 7
    land[inside & (field<r-2.35)] = 6
    corner = np.maximum(dx, dz)
    inner = (dx>=-1.2)&(dz>=-1.2)&(corner<b["base"]+1.25)
    soil = (np.abs(np.hypot(dx-9,dz-9)-26)<4.6)&(dx>-2)&(dz>-2)
    soil |= inner & ((corner>b["base"]-1.35)|(dx<1.3)|(dz<1.3))
    soil |= (dx**2+dz**2<21)|((dx-13)**2+(dz-13)**2<7.5)
    land[inside & soil] = 7
    p = sites["archery"]
    x,z = p["x"],p["z"]
    box(x-p["w"]/2,x+p["w"]/2,z-p["d"]/2,z+p["d"]/2,6)
    for c in sites["courts"]:
        co,si = math.cos(c["yaw"]),math.sin(c["yaw"])
        poly = np.array([pt(c["x"]+co*u+si*v,c["z"]-si*u+co*v)
                         for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]
                         for u,v in [(i*c["length"]/2,j*c["width"]/2)]],np.int32)
        surface = {"volley":9, "pickleball":9, "basket":8, "futsal":6, "tennis":9}[c["kind"]]
        cv2.fillConvexPoly(land,poly,surface)
    for p in sites["pitches"]:
        co, si = math.cos(p["yaw"]),math.sin(p["yaw"])
        # The linework draws at world positions. Classify the centre of
        # each 75 cm cell to avoid a half-pixel shift at the outside lane.
        dx, dz = xx+.375-p["x"],zz+.375-p["z"]
        u,v = co*dx-si*dz,si*dx+co*dz
        distance = np.hypot(np.maximum(0,np.abs(u)-p["cap"]),v)
        radius = p["radius"]
        edge = radius + p["lanes"]*1.22 + .52
        # Sprint straight continues past the tangent in the running direction.
        chute = (v*p["sprint"]>=radius) & (np.abs(v)<edge)
        # Allow half a cell diagonal at the cut end so the final
        # centres of both outside lanes classify as track.
        end_pad = .531
        chute &= (u*p["sprint"]<p["cap"]) & (u*p["sprint"]>-p["cap"]-27-end_pad)
        land[distance<edge+4] = 2
        if p["x"] < 0:
            # EW49-02: pale drainage strip, clear standing space behind
            # the 100 m sprint and a hard apron leading to the stands.
            apron = (u > -p["cap"]-30.5) & (u < -p["cap"]) & (v > radius-2) & (v < edge+2)
            land[apron | ((np.abs(u) < 36) & (v > -40) & (v < -edge))] = 2
        land[(distance<edge)|chute] = 5
        land[distance<radius] = 6
        if p["x"] > 0:
            # Two grass insets in the red southern apron (VA1-0412).
            tip = -u - p["half"] - 6.5
            wedge = (tip>0) & (np.abs(v)>4+.13*tip) & (np.abs(v)<29-1.41*tip)
            land[(distance < radius) & (np.abs(u)>p["half"]+2.8)] = 5
            land[(distance < radius) & wedge] = 1
        if p["x"] < 0:
            lip = p["half"] + 2.5
            land[(distance < radius) & (-u > lip)] = 5
            # The ground photo shows a triangular grass patch in
            # the red jump apron, not an extension of the football pitch.
            inset = -u - p["half"] - 7.1
            land[(distance<radius) & (inset>0) & (np.abs(v)+.84*inset<13)] = 1
    for p in sites["pools"]:
        x,z = p["x"],p["z"]
        box(x-24,x+24,z-10,z+10,10)
