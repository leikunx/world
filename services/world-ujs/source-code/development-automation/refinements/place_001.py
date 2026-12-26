"""Sanjiang building, south front. Source faces 229, 230 use the first tread
as datum. The floor pattern belongs south of the roundel (campus GIS view 4).
The planting and parking strips are in place_015.py.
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
    # 实拍P01 and 开放04. Clad the original lower piers in the same
    # dark stone as the spandrel. Each shaft keeps its collision footprint.
    # The railing above is light, with two rails and narrow roof battens.
    shafts = m.part("001-12 侧翼方柱石芯", 229, "wall")
    for start in (180, 528, 948, 1440, 1932, 2424, 2772,
                  3504, 3996, 4488, 4980, 5400, 5748):
        solid = t[start:start+12].reshape(-1,3)
        lo, hi = solid.min(0), solid.max(0)
        if not np.allclose(hi-lo, (.79,1.72,5.706), atol=.002):
            raise ValueError("Check the original stone piers")
        removed[start:start+12] = True
        xp, yp, _ = (lo+hi)*.5
        width, thick, height = hi-lo
        shafts.block(xp,yp,lo[2],width,thick,height,"30343a")
        # Thin mortar lines remain visible down both returns.
        for k in range(8):
            z=lo[2]+k*height/8+.009
            tint=("484d55","454951","50545d","444851")[k%4]
            granite.block(xp,yp,z,width+.035,thick+.035,height/8-.022,tint)
        granite.block(xp,yp,.39,width+.087,thick+.082,.38,"3a414b")
        if 10 < abs(xp) < 34:
            # The head projects beneath the curved line of the coping.
            granite.block(xp,yp-.89,5.47,.83,2.96,.23,"424750")
            granite.block(xp,yp-.96,5.69,.95,3.18,.14,"363c44")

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
            # End piers are handled separately above.
            if abs(t[base+156:base+168, :, 2].min()-6.13) > .04:
                raise ValueError("Gallery span changed")
            removed[base+156:base+228] = True
            # Slab above the lower level, articulated stone spandrel and
            # open gallery. Keep a view through the upper rectangular bays.
            piece(granite, 0, -1.40, 5.65, length+.025, 2.92, .76, "323942")
            for row in range(3):
                for col in range(3):
                    tint = ("49515b", "515862", "4b515b")[(row+col+i)%3]
                    piece(granite, (col-1)*length/3, -2.88, 5.67+row*.395,
                          length/3-.021, .139, .374, tint)
            piece(arcade, 0, -2.85, 6.84, length+.02, .34, .14, "888f96")
            piece(arcade, 0, -2.79, 6.98, length+.02, .23, .10, "444e57")
            piece(arcade, -length/2, -2.75, 7.01, .31, .40, 2.42, "d6d4c9")
            piece(arcade, 0, -2.68, 9.05, length+.04, .24, .28, "cdcfc9")
            for z in (7.33,8.44):
                piece(arcade, 0, -2.73, z, length, .131, .11, "c1c2ba")
            piece(arcade, 0, -2.73, 7.07, .079, .1, 1.44, "878e91")
            for k in range(5):
                piece(roof, length*(k-2)/5, -1.63, 9.24,
                      .117, 3.20, .21, "bfc1bc")
            piece(roof, 0, -3.13, 9.28, length+.06, .21, .53, "616d77")
            piece(roof, 0, -3.18, 9.77, length+.07, .19, .09, "c1c3be")
            piece(roof, 0, -3.18, 9.24, length+.07, .23, .07, "adaea7")

        # Narrow vertical stone strips between retained window bays.
        piece(granite, -length/2, -.18, .46, .49, .33, 8.96, "39404a")
        for z in (1.28, 2.80, 4.32, 5.84, 7.36, 8.88):
            piece(granite, -length/2, -.35, z, .47, .02, .042, "222b32")
        for z in (.46, 3.29):
            for j in range(3):
                piece(granite, (j-1)*length/3, -.303, z, length/3-.025,
                      .113, .70, ("404954", "454e57", "414951")[(i+j)%3])


def entry(m, t, removed):
    """Open the recess between the two wings and retain the closed threshold.

    柱廊核图01/05 put the back plane roughly nine map units behind the
    posts. The door count, outer glass line and stops remain model-based.
    The game uses opaque vertex colours: clear panes have frames and pulls,
    while the dark inner glazing is drawn on the recessed plane.
    """
    if (len(t) != 10524 or abs(t[8834,1,2]-4.30)>.02 or
            abs(t[8844:8856,:,1].min()-10.39)>.03):
        raise ValueError("Recheck the original landing and vestibule")
    # Remove the six solid fillets and wall panels under the central roof.
    # Keep the curved cap and the metal grid above the projecting canopy.
    for base in BAYS[12:18]:
        if abs(t[base-12:base,:,2].max()-9.41)>.03:
            raise ValueError("Unexpected front infill")
        removed[base-12:base+12] = True
        removed[base+36:base+84] = True
    # Keep the original landing, door jambs, handles and 236..238 gold
    # glyphs. Retire just the solid glass, opaque backing and old sign box.
    removed[8844:8856] = True
    for base in range(8856,9396,108):
        if abs(t[base:base+12,:,1].min()-10.14)>.03:
            raise ValueError("Door moved")
        removed[base:base+12] = True
    removed[9468:9492] = True

    top = m.part("001-04 门廊透光顶与楼名独立支架", 229)
    stone = m.part("001-05 正门方柱和门套", 229, "wall")
    reveals = m.part("001-09 门厅侧壁与内层玻璃", 229)
    shade = m.part("001-10 檐下铺地与顶棚分缝", 229)
    # Backfill the old inaccessible solid wall footprint below the
    # threshold. The front doors are closed, as in the white model.
    stone.block(0,17.97,.38,19.15,16.08,3.916,"424551")
    reveals.block(0,17.74,4.29,18.94,.52,5.16,"101c26")
    for side in (-1,1):
        stone.block(side*9.42,13.03,.39,.98,9.28,8.86,"434a56")
        for row in range(5):
            for bay in range(5):
                reveals.block(side*8.916,9.63+bay*1.78,4.31+row*.948,
                              .06,1.746,.923,("3a414b","505662","404652")[bay%3])
    for j in range(12):
        x=(j-5.5)*1.475
        col=("202d38","324554","273741","31404e")[j%4]
        reveals.block(x,17.396,4.33,1.438,.11,2.83,col)
        reveals.block(x,17.385,7.28,1.438,.11,1.49,"293945")
        reveals.block(x-.737,17.302,4.31,.064,.18,4.65,"6c767f")
        if j%4 in (1,2):
            reveals.block(x+.53*(1 if j%4==1 else -1),17.22,5.12,
                          .071,.093,1.17,"b2a07b")
    for h in (4.31,7.17,8.84):
        reveals.block(0,17.29,h,17.82,.21,.104,"848e92")
    # A low strip of sun crosses the landing. The deeper stone is in shade.
    for row in range(7):
        for col in range(10):
            tint=("aca79e","8f8980","807970","6e6c68","615f5b","545659","42484f")[row]
            shade.block((col-4.5)*1.78,9.32+row*1.22,4.279,
                        1.753,1.202,.047,tint)
    shade.block(0,14.46,8.89,18.76,6.12,.52,"686562")
    for j in range(11):
        shade.block((j-5)*1.69,14.46,8.78,1.661,6.14,.116,"958f84")
    for i in range(3):
        shade.block(0,12.57+i*2.11,8.745,18.55,.065,.059,"4b4945")

    # The centre eave follows the arc of the wings. The light uprights
    # continue the darker square shafts above their granite capitals.
    def fascia(x):
        return 7.31-.003*x*x
    for j in range(10):
        x=(j-4.5)*2.04
        angle=atan2(fascia(x+1.02)-fascia(x-1.02),2.04)
        top.block(x,fascia(x),9.36,2.07,.22,.18,"a6acb1",angle)
        top.block(x,fascia(x)+.63,9.24,2.065,1.38,.135,"565f66",angle)
        top.block(x,fascia(x)+1.13,8.93,2.07,.44,.46,"a5acaf",angle)
    for j in range(19):
        top.block((j-9)*1.09,9.89,9.13,.157,3.84,.19,"bbc1be")
    top.block(0,10.71,8.71,19.2,.48,.43,"6d7276")
    for x in (-4.51,0.,4.5):
        for dx in (-.59,.59):
            top.block(x+dx,7.39,9.50,.079,.09,1.59,"554d44")
            top.beam((x+dx,7.41,10.97),(x+dx,8.94,9.24),.057,"665c50",square=True)
        top.block(x,7.39,10.33,1.48,.085,.065,"60574a")
    for x in (-9.38,-3.63,3.63,9.38):
        stone.block(x,8.41,3.84,1.06,.85,4.39,"5c626b")
        stone.block(x,8.41,4.01,1.08,1.01,.56,"414955")
        for k in range(5):
            tint=("747980","797d84","696e77")[k%3]
            stone.block(x,7.969,4.57+.703*k,1.06,.052,.681,tint)
        stone.block(x,8.41,8.08,1.19,1.09,.163,"464b55")
        top.block(x,8.41,8.243,.43,.45,.93,"d5d4cb")
    for side in (-1,1):
        top.block(side*6.51,8.39,8.27,5.62,.25,.13,"c9cbc7")
        top.block(side*6.51,8.39,8.39,.15,.22,.57,"c3c6c5")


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


def detail(m):
    t = m.original_triangles(229)
    removed = np.zeros(len(t), dtype=bool)
    gallery(m, t, removed)
    entry(m, t, removed)
    steps(m, t, removed)
    for lo, hi in np.flatnonzero(np.diff(np.r_[False,removed,False])).reshape(-1,2):
        m.cut(229,int(lo),int(hi-lo))
    m.retain(229,~removed)
    axis(m)
