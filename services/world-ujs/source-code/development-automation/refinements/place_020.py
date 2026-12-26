"""江苏大学体育馆，面向西门看向东。参照馆体甲乙和场馆补照02。

The old alignment is kept for the west approach and adjacent road. Local +X
points towards the south wall, +Y towards the five-bay rear annex. Sizes are
estimates in campus units. The roof springs from the front and back walls.
"""
from math import cos, pi, radians, sin

ANCHOR = (526., -732.)
YAW = radians(-82)
# Include the entire plaza. Aim between the west paving and east annex.
FRAME = (ANCHOR[0]+22*sin(YAW), ANCHOR[1]-22*cos(YAW), 15.5, 238.)
STONE = "e3e3de"
RIB = "f3f1e8"
REVEAL = "979eaa"
TRIM = "c3c6ca"
STEEL = "cfd4d7"
GLASS = ("59697a", "697789", "526271", "66788b", "586876")
PALE = ("929aa5", "8993a0", "a1a9ae", "939fad", "acafb0")
PLAZA = .32
LANDING = 5.62
# The wall at the back of the recess is set in from the last walkable
# platform cell. A rotated one-unit cell extends beyond its centre.
SILL = -42.5
RECESS = 1.65
DOOR = SILL+RECESS-.11


def pane(p, x, y, z, width, height, cols, rows, light=False, seed=0):
    """Recessed vertical glazing. The caller maps face coordinates to XYZ."""
    colors = PALE if light else GLASS
    p(x, y, z, width, .18, height, "414f5e")
    sx, sz = width/cols, height/rows
    for i in range(cols):
        a = x-width/2+(i+.5)*sx
        p(a, y-.118, z+.06, sx-.07, .082, height-.12, colors[(seed+i)%len(colors)])
        if i:
            p(a-sx/2, y-.155, z, .092, .12, height, STEEL)
    for j in range(rows+1):
        p(x, y-.18, z+j*sz-.044, width, .122, .088, TRIM if 0<j<rows else RIB)
    for side in (-1, 1):
        p(x+side*width*.5, y-.16, z, .11, .15, height, TRIM)


def main_hall(m):
    wall = m.part("020-01 外墙及五开间附楼", 170, "wall")
    wall.block(0, -2.5+RECESS/2, -.28, 58, 80.-RECESS, 19.06, STONE)
    wall.block(0, SILL+RECESS/2, -.28, 58, RECESS, LANDING+.28, "bcb6ab")
    for side in (-1, 1):
        wall.block(side*25., SILL+RECESS/2, LANDING, 8, RECESS, 13.16, STONE)
    wall.block(0, 43, -.2, 37.6, 11.4, 19.96, STONE)
    for sign in (-1, 1):
        wall.block(sign*25.25, -45.7, .2, 7.5, 6.4, 21.8, STONE)
        wall.block(sign*22.5, -49.6, .22, 13.0, 7.8, 5.4, "d5d6d5")
    windows = m.part("020-02 南北立面七组高窗与窄横窗", 170)
    fins = m.part("020-03 浅色柱列、窗台和阴角", 170)
    for side in (-1, 1):
        def facade(x, y, z, w, d, h, color):
            windows.block(side*(29-y), x, z, d, w, h, color)
        for i in range(7):
            y = -26.4+i*8.1
            pane(facade, y, -.05, 5.76, 7.04, 8.62, 6, 7, seed=i)
            pane(facade, y, -.05, 1.15, 7.04, 3.49, 5, 2, seed=i+1)
            fins.block(side*29.25, y, 4.67, .58, 7.3, .93, "c5c7c8")
            fins.block(side*29.3, y, 14.58, .61, 7.3, .39, TRIM)
        for i in range(8):
            y = -30.45+8.1*i
            fins.block(side*29.18, y, .28, 1.0, .91, 16.1, REVEAL)
            fins.block(side*29.49, y, .31, .83, .67, 16.48, RIB)
        for y,w in [(-39.94, 17.9), (31.87, 10.91)]:
            for z in [1.48, 6.64, 10.76, 14.64]:
                pane(facade, y, -.04, z, w, .9, int(w/2.3), 1, seed=int(z))
            pane(facade, y, -.31, 4.57, 1.32, 11.34, 2, 6)
        for y in [-48.6, -42.4, 37.2]:
            fins.block(side*29.14, y, .24, .57, .62, 18.69, STONE)
        fins.block(side*29.03, -5.7, 18.12, .62, 86.48, .74, RIB)
    back = m.part("020-04 东侧五开间窗带与竖梃", 170)
    def rear(x, y, z, w, d, h, color):
        back.block(x, 48.75-y, z, w, d, h, color)
    for i in range(5):
        x = -14.72+i*7.36
        pane(rear, x, 0, 1.1, 6.64, 2.45, 6, 2, seed=i)
        pane(rear, x, 0, 4.4, 6.64, 1.27, 6, 1, seed=i)
        pane(rear, x, 0, 13.1, 6.64, 6.03, 6, 4, seed=i)
        rear(x, -.03, 9.9, 6.64, .12, .12, TRIM)
    for i in range(6):
        rear(-18.4+i*7.36, -.23, .19, .87, .89, 19.7, RIB)
    back.block(0, 43., 19.9, 39.6, 14.7, .38, "b2b9bd")
    for side in (-1, 1):
        back.block(side*26.75, 42.2, 16.85, 14.3, 10.5, .35, "b6b8b6")
        for x in (21.4, 32.):
            wall.block(side*x, 46., -.2, .91, .94, 17.14, STONE)


def western_entrance(m):
    glass = m.part("020-05 西立面六开间双层玻璃及窗间墙", 170)
    frame = m.part("020-06 西门七柱及平台横檐", 170)
    doors = m.part("020-07 凹廊防风门与竖向拉手", 170)
    jambs = m.part("020-08 前廊落地柱和侧挡墙", 170, "wall")
    for i in range(6):
        x = -17.5+7*i
        frame.block(x, -44.67+RECESS/2, 8.41, 7.1, 4.49+RECESS, 14.68, "d7d6d0")
        pane(glass.block, x, -47.03, 10.09, 6.33, 7.65, 6, 3, True, i)
        pane(glass.block, x, -47.03, 18.85, 6.33, 3.66, 6, 1, False, i+1)
        frame.block(x, -47.03, 17.89, 6.52, .52, .76, RIB)
        pane(doors.block, x, DOOR, 5.68, 6.23, 2.65, 4, 1, seed=i)
        doors.block(x, DOOR-.21, 7.98, 6.33, .16, .092, STEEL)
        doors.block(x, DOOR-.12, LANDING, 6.4, .36, .055, "8a8e92")
        frame.block(x+3.5, DOOR+.01, LANDING, .77, .42, 2.8, STONE)
        if i in (1, 2, 3, 4):
            for sign in (-1, 1):
                doors.block(x+sign*.16, DOOR-.32, 6.49, .048, .09, 1.18, "e0ddcc")
                for h in (6.52,7.64):
                    doors.block(x+sign*.16, DOOR-.23, h, .046, .19, .047, STEEL)
    frame.block(-21, DOOR+.01, LANDING, .77, .42, 2.8, STONE)
    for i in range(7):
        x = -21+7*i
        frame.block(x, -47.14, LANDING, .84, 1.08, 17.8, REVEAL)
        frame.block(x, -47.59, LANDING, .64, .62, 17.87, RIB)
        jambs.block(x, -47.32, .22, .97, 1.36, 5.4, TRIM)
        jambs.block(x, -47.35, LANDING, .92, 1.38, 3.29, STONE)
    for side in (-1, 1):
        for z in (9.52, 13.7, 17.88):
            pane(glass.block, 25.23*side, -48.94, z, 6.87, 1.02, 3, 1)
        pane(glass.block, 22.8*side, -53.55, 1.6, 11.49, 1.24, 7, 1)
        frame.block(25.22*side, -46.17, 21.88, 8.2, 6.33, 1.25, RIB)
    frame.block(0, -46.74, 22.86, 44.4, 2.24, .64, RIB)
    frame.block(0, -47.22, 8.49, 42.18, 1.44, 1.49, STONE)
    # No invented lettering. Original title geometry stays in the mother file.
    frame.block(0, -45.1, 23.48, 44.5, 5.43, .28, "9ca4aa")
    frame.block(0, -50.09, 5.01, 56.22, 6.54, .57, "c8c9c9")
    platform = m.part("020-09 西门平台及三列踏步", 170, "flight")
    platform.block(0, -47.26, .12, 31.8, 9.68, LANDING-.12, "d3cbc2")
    trim = m.part("020-10 石阶鼻口、护栏与立杆", 170)
    # Centre stair and the recessed narrow flights have a common top.
    for x, width in [(0, 20.0), (-13., 4.08), (13., 4.08)]:
        for i in range(26):
            y = -65.1+(i+.5)*.5
            z = PLAZA+(LANDING-PLAZA)*(i+1)/26
            platform.block(x, y, .17, width, .5, z-.17, ("cabeb1","c2b7aa")[i%2])
            trim.block(x, y-.21, z, width, .079, .018, "f3ebe0")
    for side in (-1, 1):
        for x in (10.48, 15.53):
            a = side*x
            for i in range(26):
                z = PLAZA+(LANDING-PLAZA)*(i+1)/26
                jambs.block(a, -65.1+(i+.5)*.5, .1, .98, .5, z+.44, STONE)
                if i%5==0:
                    trim.beam((a,-64.85+i*.5,z+.48), (a,-64.85+i*.5,z+1.0), .048, STEEL)
            trim.beam((a, -65, PLAZA+1.17),(a,-52.14,LANDING+1.08),.091,"a5a8a7")
        jambs.block(side*16.0, -47.45, .1, .98, 10.05, 6.3, STONE)
        frame.block(side*15.98, -44.22, 6.4, .74, 6.78, 2.01, TRIM)


def height(y):
    # North eave points, relative to the ground at the square. The rear
    # quarter falls more steeply and sits just above the annex.
    return 31.45-.00312*(y+11.7)**2


def roof(m):
    panels = m.part("020-11 筒形屋盖及渐变板缝", 171)
    edge = m.part("020-12 南北金属封檐与排水管", 171)
    truss = m.part("020-13 两侧外挑屋檐下三角桁架", 171)
    end = m.part("020-14 西面横桁及东翼支承", 171)
    windows = m.part("020-15 拱下深色高窗及压条", 170)
    # Each row uses the same chord ends for the fascia and roofing. Avoid
    # internal coplanar end faces, including those hidden by the end caps.
    def band(part, x1, x2, y1, y2, z0, z1, rgb, caps=False):
        verts = [(x, y, height(y)+z) for z in (z0, z1)
                 for x,y in [(x1,y1), (x2,y1), (x2,y2), (x1,y2)]]
        faces = [(0,3,2,1), (4,5,6,7), (1,2,6,5), (3,0,4,7)]
        if caps or y1 == -54:
            faces.append((0,1,5,4))
        if caps or y2 == 42:
            faces.append((2,3,7,6))
        part.mesh(verts, faces, rgb)
    for j in range(32):
        a = -54+3*j
        b = a+3
        band(panels,-35.9,35.9,a,b,0,.44,["bec0bd","bcbdbb","b7bdbb"][j%3])
        for side in (-1, 1):
            x = 35.86*side
            band(edge, x-.18,x+.18,a,b,-.39,.53,STEEL)
        for k in range(37):
            x = (k-18)*1.941
            band(panels,x-.029,x+.029,a,b,.439,.501,"979e9e")
        if 4 <= j <= 29:
            for side in (-1,1):
                x=28.65*side
                low = min(height(a),height(b))-2.92
                if low<19.15:
                    windows.block(x,(a+b)*.5,18.75,.26,3.0,.49,REVEAL)
                    continue
                windows.block(x,(a+b)*.5,18.75,.22,3.,low-18.75,GLASS[j%5])
                for y in (a,a+1.5):
                    windows.block(x+side*.15,y,18.75,.2,.12,low-18.61,TRIM)
                band(windows,x-.16,x+.16,a,b,-3.0,-2.79,STEEL)
    for y in (-39,-24,-9,6,21,36):
        edge.block(0,y,height(y)+.45,71.9,.12,.11,"92999b")
    # Open triangular steelwork overhangs the walls. Keep daylight visible
    # between top and bottom chords and support the corners independently.
    for side in (-1,1):
        for x in (29.2,34.16):
            for j in range(16):
                a=-54+j*6
                b=a+6
                def pt(y,drop=0):
                    return (side*x,y,height(y)-drop)
                for drop,r in ((.21,.128),(2.78,.157)):
                    truss.beam(pt(a,drop),pt(b,drop),r,STEEL)
                for y in (a,b):
                    truss.beam(pt(y,.22),pt(a+3,2.77),.091,RIB,6)
                if x>30:
                    truss.beam(pt(a,2.78), (side*28.94,a,height(a)-2.78),.095,TRIM,6)
                    truss.beam(pt(a,2.78), (side*29.24,a,height(a)-.1),.084,RIB,6)
        for y in (-41.8,-30.45,-14.25,1.95,18.15,33.99):
            top = height(y)-2.66
            truss.beam((side*29.2,y,18.7),(side*29.2,y,top),.21,TRIM)
            truss.beam((side*29.2,y,18.54),(side*34.16,y,top),.108,RIB)
        for y in (-41.6,33.8):
            edge.beam((side*29.59,y,.25),(side*29.59,y,height(y)-.1),.099,"858f98")
    for y in (-53.53,-48.,37.5):
        h=height(y)
        for dz in (.18,2.65):
            end.beam((-34.,y,h-dz),(34.,y,h-dz),.155,STEEL)
        for i in range(16):
            x=-34.+i*4.25
            for d in [0,4.25]:
                end.beam((x+d,y,h-.18),(x+2.125,y,h-2.65),.091,RIB,6)
            if i%2==0:
                end.beam((x,y,h-.18),(x,y,h-2.65),.093,TRIM,6)
    for i in range(7):
        x=-21+i*7
        end.beam((x,-47.38,23.45),(x,-48.,height(-48)-2.61),.176,STEEL)
        end.beam((x,-47.38,23.45),(x,-53.53,height(-53.53)-2.61),.116,STEEL)
    # Clerestory behind the western truss.
    for i in range(14):
        x=(i-6.5)*4
        windows.block(x,-42.41,21.45,4,.32,4.66,GLASS[i%5])
        windows.block(x,-42.62,21.52,.156,.16,4.58,TRIM)
    for i in range(6):
        x=(i-2.5)*7.36
        end.beam((x,37.5,19.21),(x,37.5,height(37.5)-2.64),.161,STEEL)


def plaza(m):
    apron = m.part("020-16 西广场及绕馆铺面", 171, "pave")
    rings = m.part("020-17 广场同心拼石与五环", 171)
    joints = m.part("020-18 方砖分缝与边线", 171)
    apron.block(0,-2.5,-.08,66.8,103,.34,"c7c2b7")
    apron.block(0,-71.75,-.31,62.4,44.5,PLAZA+.31,"dcd6cb")
    for i in range(-12,13):
        joints.block(i*2.5,-71.74,PLAZA, .051,44.4,.008,"a39e96")
    for i in range(18):
        joints.block(0,-93.35+i*2.5,PLAZA,62.4,.049,.009,"a59f93")
    # North-up on the campus map, the ring rows run from north to south.
    # The inner radius was limited by the steps, not by the old disc.
    y0=-77.91
    def band(x,y,r0,r1,z,color,n=80):
        for i in range(n):
            t=2*pi*i/n
            u=2*pi*(i+1)/n
            p=[(x+r*cos(a),y+r*sin(a),z)for a,r in [(t,r0),(t,r1),(u,r1),(u,r0)]]
            rings.mesh(p, [(0,1,2),(2,3,0)], color)
    for a,b,z,co in [(.001,8.46,.335,"e2d8c5"),(8.44,13.77,.335,"bfb5ae"),
                      (8.21,8.85,.342,"4b4544"),(10.84,11.13,.342,"645c57"),
                      (13.44,13.88,.342,"3e4041")]:
        band(0,y0,a,b,z,co)
    for i in range(20):
        a=(i+.5)*pi/10
        rings.block(11.23*cos(a),y0+11.23*sin(a),.343,4.99,.43,.01,"454245",a)
    for i,x in enumerate([-4.69,-2.345,0,2.345,4.69]):
        band(x,y0+(-1.48 if i%2 else 1.48),1.89,2.48,.355+.001*i,"424448",48)
    for side in [-1,1]:
        base=m.part("020-L"+str(side)+" 灯座及灌木池", 171, "wall")
        pole=m.part("020-D"+str(side)+" 细杆圆盘高灯", 171)
        x,y=side*23.69,-76.9
        base.block(x,y,.3,6.28,7.24,.31,"777977")
        base.block(x,y,.61,5.81,6.77,.05,"687149")
        pole.beam((x,y,.65),(x,y,2.26),.38,"687881",12)
        pole.beam((x,y,2.26),(x,y,24.97),.153,"64717b",12)
        pole.beam((x,y,24.81),(x,y,25.38),.52,"7e8387",16)
        pole.beam((x,y,25.32),(x,y,25.52),2.01,"b8babe",32)
        pole.beam((x,y,25.5),(x,y,25.75),1.76,"dcdcdc",32)
        pole.beam((x,y,25.72),(x,y,25.94),.19,"696d73",12)
        for i in range(9):
            a=2*pi*i/9
            pole.crown(x+1.88*cos(a),y+2.36*sin(a),1.19,1.12,1.2,.93,
                       ["547036","446532","5f8041"],8,5,.15)


def detail(m):
    for slot in (170,171,172):
        m.replace(slot)
    main_hall(m)
    western_entrance(m)
    roof(m)
    plaza(m)
