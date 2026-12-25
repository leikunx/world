"""Sanjiang building, south front. Source faces 229, 230 use the first tread
as datum. The floor pattern belongs south of the roundel (campus GIS view 4).
Dimensions within each bay are estimates from photographs, not survey data.
"""
from math import cos, sin, atan2, hypot
import numpy as np

ANCHOR = (310.35128784, -469.1822052)
YAW = .0872707094563
FRAME = (311.35, -481.2, 40., 220.)

# First triangle of each original curved wall segment. Bays in the central
# six spans differ from their neighbours because of the recessed doorway.
BAYS = (24, 204, 372, 552, 720, 972, 1212, 1464, 1704, 1956, 2196, 2448,
        2688, 2796, 2892, 2988, 3084, 3180, 3276, 3528, 3768, 4020, 4260,
        4512, 4752, 5004, 5244, 5424, 5592, 5772)


def gallery(m, t, removed):
    granite = m.part("001-01 弧廊深灰花岗岩分格", 229)
    arcade = m.part("001-02 弧廊石柱和压顶", 229)
    roof = m.part("001-03 出挑钢格栅与檐口", 229)
    # Retain the original lintels, glazing and structural shell. Remove
    # the projecting opaque gallery panels in front of the actual windows.
    for i, base in enumerate(BAYS):
        left, right = t[base, 1:3, :2]
        angle = atan2(*(right-left)[::-1])
        length = hypot(*(right-left))
        if not 3.18 < length < 3.5:
            raise ValueError("Wall station changed")
        x, y = (left+right)*.5

        def piece(part, offset, depth, bottom, width, thick, height, color):
            part.block(x+offset*cos(angle)-depth*sin(angle),
                       y+offset*sin(angle)+depth*cos(angle),
                       bottom, width, thick, height, color, angle)

        if i in range(12, 18):
            continue
        if i in range(4, 12) or i in range(18, 26):
            # Some spans have an extra pier at the end. Keep it.
            if abs(t[base+156:base+168, :, 2].min()-6.13) > .04:
                raise ValueError("Gallery span changed")
            removed[base+156:base+228] = True
            # Slab above the lower level, articulated stone spandrel and
            # open gallery. Keep a view through the upper rectangular bays.
            piece(granite, 0, -1.40, 5.66, length+.025, 2.92, .61, "3a414b")
            for row in range(2):
                for col in range(3):
                    tint = ("434953", "474d57", "404853")[(row+col+i)%3]
                    piece(granite, (col-1)*length/3, -2.88, 5.68+row*.47,
                          length/3-.021, .13, .447, tint)
            piece(arcade, 0, -2.82, 6.61, length+.02, .32, .14, "a8aeb0")
            piece(arcade, 0, -2.69, 6.75, length-.12, .075, .10, "535f63")
            piece(arcade, -length/2, -2.75, 6.65, .34, .40, 2.77, "bcc0bf")
            piece(arcade, 0, -2.68, 9.05, length+.04, .24, .28, "b8bdbe")
            for k in range(3):
                piece(roof, length*(k-1)/3, -1.63, 9.28,
                      .17, 3.20, .20, "a6acb1")
            piece(roof, 0, -3.13, 9.28, length+.06, .21, .53, "616d77")
            piece(roof, 0, -3.18, 9.77, length+.07, .19, .09, "c1c3be")

        # Narrow vertical stone strips between retained window bays.
        piece(granite, -length/2, -.18, .46, .49, .33, 8.96, "39404a")
        for z in (1.28, 2.80, 4.32, 5.84, 7.36, 8.88):
            piece(granite, -length/2, -.35, z, .47, .02, .042, "222b32")
        for z in (.46, 3.29):
            for j in range(3):
                piece(granite, (j-1)*length/3, -.303, z, length/3-.025,
                      .113, .70, ("404954", "454e57", "414951")[(i+j)%3])


def entry(m, removed):
    # The three separate gold characters are original high precision meshes
    # in slots 236..238. The black backing is not present in the close-up.
    removed[9468:9492] = True
    top = m.part("001-04 门廊透光顶与楼名独立支架", 229)
    stone = m.part("001-05 正门方柱和门套", 229, "wall")
    top.block(0, 7.55, 8.97, 20.5, .42, .58, "67727e")
    top.block(0, 7.51, 9.51, 20.5, .55, .10, "afb6b9")
    top.block(0, 10.77, 8.87, 20.4, .45, .43, "626b75")
    for i in range(19):
        top.block((i-9)*1.10, 9.52, 9.12, .18, 4.26, .21, "a6acac")
    for x in (-4.51, 0., 4.5):
        for dx in (-.59,.59):
            top.block(x+dx, 7.39, 9.51, .079, .09, 1.58, "554d44")
            top.beam((x+dx,7.41,10.97),(x+dx,8.94,9.24),.057,"665c50",square=True)
        top.block(x, 7.39, 10.33, 1.48, .085, .065, "60574a")
    for x in (-9.38, -3.63, 3.63, 9.38):
        stone.block(x, 8.41, 3.84, 1.06, .85, 5.18, "a8aead")
        stone.block(x, 8.41, 3.95, 1.00, 1.01, .68, "414955")
        stone.block(x, 8.41, 8.78, .99, 1., .23, "8f989e")
        for k in range(1,6):
            stone.block(x, 7.975, 4.13+.77*k, 1.06, .034, .032, "858b90")
    for side in (-1,1):
        stone.block(side*9.44, 9.80, .39, .98, 2.82, 5.9, "454d57")


def steps(m, t, removed):
    # End caps and pierced stone panels follow the line through tread noses.
    removed[9996:10524] = True
    railing = m.part("001-06 台阶浅石雕栏双侧连续扶手", 229, "wall")
    noses = t[9494:9996:24, 1]
    if len(noses) != 21 or not np.all(np.diff(noses[:, 2]) > 0):
        raise ValueError("Stairs changed")
    for sign in (-1, 1):
        x = sign*8.90
        for i in range(11):
            y0 = .02+i*.851
            h0 = .53+i*.378
            railing.block(x, y0, h0-.19, .38, .39, 1.36, "dfdbcd")
            railing.block(x, y0, h0+1.13, .48, .48, .12, "eeeade")
            railing.block(x, y0, h0+1.25, .33, .33, .13, "e4e1d4")
            if i < 10:
                for h, r, tint in ((.18,.163,"c7c5be"),(.88,.118,"eee9dc")):
                    railing.beam((x,y0,h0+h), (x,y0+.851,h0+h+.378),
                                 r, tint, square=True)
                for j in (1,2):
                    railing.block(x,y0+j*.284,h0+.126*j+.21,.14,.136,.69,"dedcd1")


def axis(m):
    # The GIS model shows a narrower path between the forecourt roundel
    # and the paved vehicle approach. Keep the side junctions unobstructed.
    road = m.part("001-07 进楼主轴浅石与通道", 230, "pave")
    inlay = m.part("001-08 主轴深石嵌边和田字铺装", 230)
    def cx(y):
        return 1.9-.043*y
    def z(y):
        return .31+.043*max(0, -y-65)/16
    def slab(y1, y2, a, b, color, part=road, lift=0):
        pts=[(cx(y)+x,y,z(y)+lift) for x,y in ((a,y1),(b,y1),(b,y2),(a,y2))]
        part.mesh(pts,[(0,1,2),(0,2,3)],color)
    # Align with the longitudinal road centre, not the skew building axis.
    for j in range(14):
        y=-81.5+2.9*j
        slab(y, y+2.9, -8.84, 8.84, ("bcb5a8","c6bfb4","c8c3b8")[j%3])
        for side in (-1,1):
            center=8.28*side
            slab(y,y+2.9,center-.16,center+.16,"736d65",inlay,.025)
    # At 230 map-camera altitude the paved apron spans rows 370..676.
    # Measure along that strip. The square width is 40 pixels. Register
    # the endpoints to the two existing joints, leaving the walk intact.
    mosaic = m.part("001-11 浅色花砖与拼缝", 230)
    scale = (81.5 - 40.9) / (676 - 370)
    half = 20 * scale
    for row in (399, 448, 497, 546, 596, 645):
        y = -40.9 - (row - 370) * scale
        if row in (448, 497, 596):
            slab(y-half, y+half, -half, half, "443f41", inlay, .034)
            for xx in (-half*.5, half*.5):
                for yy in (-half*.5, half*.5):
                    # Four pale square stones with dark joints at the cross.
                    a = half*.268
                    slab(y+yy-a, y+yy+a, xx-a, xx+a, "e3daca", inlay, .053)
            slab(y-.111, y+.111, -.111, .111, "b9b1a0", mosaic, .054)
        else:
            # The lighter panels are fine-grained stonework, not a fourth
            # dark square. Mortar and block colours are daylight estimates.
            slab(y-half, y+half, -half, half, "887e76", mosaic, .034)
            pitch = 2*(half-.1)/10
            for i in range(10):
                for j in range(10):
                    a, b = -half+.1+i*pitch, y-half+.1+j*pitch
                    tint = ("dad1c5","b7ada2","c6bbb0","cfc4b9")[(i+j+2*(i*j%3))%4]
                    slab(b+.026, b+pitch-.026, a+.026, a+pitch-.026,
                         tint, mosaic, .051)
    # Grass verges reach the head of the approach. They meet the edges
    # of the walk on either side without filling the transverse path.
    for side in (-1,1):
        road.mesh([(7.1 if side>0 else -1.6,-40.9,.309),
                   (cx(-40.9)+side*10.1,-40.9,.293),
                   (cx(-28)+side*10.1,-28,.296),
                   (3.65 if side>0 else -3.1,-28,.360)],
                  [(0,1,2),(0,2,3)] if side>0 else [(2,1,0),(3,2,0)], "798e53")
    # Short sloped continuation to the south edge of the circular plaza.
    road.mesh([(-1.6,-40.9,.31),(7.1,-40.9,.31),(3.15,-23.58,.377),
               (-3.6,-23.58,.377)], [(0,1,2),(0,2,3)], "ccc4b8")


def trees(m):
    # Existing ground-level through paths are left clear. Locate trees on
    # the flanking lawns. Do not fill across the pond or obscure the sign.
    trunk=m.part("001-09 前场与进楼路两侧乔木干枝", 176, "post")
    foliage=m.part("001-10 东侧树丛与沿道成熟冠层", 176)
    r=m.rng
    positions=[(x,-30,5.6) for x in (-43,-34,-25,-17,17,24,31,40,48)]
    positions += [(x,y,rad) for x,y,rad in (
        (-14.2,-37,4.35),(-21,-37,5.4),(-13.6,-51.4,4.15),(-20.3,-54,5.4),
        (-11.5,-60,4.0),(-11.4,-69,3.2),(-10.6,-78,3.2))]
    positions += [(19.2+j*9.2+.067*i, -38-i*8.9, 6.2-.17*i)
                  for i in range(5) for j in range(4 if i < 3 else 2)]
    colors=[("294a2d","3d5b30","496d39","3c6132"),("37562d","4c6a30","547734","556f3d"),
            ("3c5b2b","526b36","5a7b3a","486530"),("28492f","294b30","3a5a30","466330")]
    for i,(x,y,radius) in enumerate(positions):
        x+=r.uniform(-.75,.75)
        y+=r.uniform(-.55,.55)
        h=radius*1.36+r.uniform(-.25,2.14)
        trunk.beam((x,y,-.31),(x,y,h),.29,"645943",sides=7)
        pal=colors[i%len(colors)]
        for k in range(6):
            phi=k*2.4+i*.76
            a,b=x+radius*.51*cos(phi),y+radius*.51*sin(phi)
            height=h+r.uniform(-1.4,1.4)
            if k < 3:
                trunk.beam((x,y,h*.47),(a,b,height),.118,"5c523b",sides=5)
            foliage.crown(a,b,height,radius*.63,radius*.63,radius*.55,pal,8,5,.22)
        foliage.crown(x,y,h+radius*.50,radius*.77,radius*.7,radius*.65,pal,9,5,.14)


def detail(m):
    t = m.original_triangles(229)
    removed = np.zeros(len(t), dtype=bool)
    gallery(m, t, removed)
    entry(m, removed)
    steps(m, t, removed)
    for lo, hi in np.flatnonzero(np.diff(np.r_[False,removed,False])).reshape(-1,2):
        m.cut(229,int(lo),int(hi-lo))
    m.retain(229,~removed)
    axis(m)
    trees(m)
