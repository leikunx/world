"""Lecture complex. Compare the four arched-front bays in 风光09 with
实拍005. Retain the source metal characters. Neither image is calibrated.
"""
from math import pi, sin, cos, atan2, hypot
import numpy as np

ANCHOR = (80.7, -438.1)
YAW = pi/4
FRAME = (66.1, -407.8, 10.2, 135.)


def curved_skin(m):
    t = m.original_triangles(254)
    # Retain the four openings and the supporting geometry. Read the actual
    # façade stations so the fine stone joints stay tangent at each bend.
    stations = {}
    for x,y,z in t[:188].reshape(-1,3):
        if z < 11.1 and z > 11.0:
            key = round(float(x), 2)
            stations[key] = min(float(y), stations.get(key, 1.e4))
    line = sorted(stations.items())
    if len(line)!=24 or line[0][0]>-12.6 or line[-1][0]<12.6:
        raise ValueError(("Check the front curve",line))
    seam = m.part("008-01 弧形门廊分缝和石材分格", 254)
    edges = m.part("008-02 檐部压线和门洞滴水板", 254)
    for i,((u,v),(q,r)) in enumerate(zip(line,line[1:])):
        length = hypot(q-u,r-v)
        angle = atan2(r-v,q-u)
        if not 1.07 < length < 1.20:
            raise ValueError("Bad stone interval")
        # Vertical joints meet existing courses. Use planar stone reveals on
        # the face of the thick wall instead of adding another solid wall.
        def face(x1,x2,z1,z2,offset,color):
            def point(x,z):
                return (u+cos(angle)*x+sin(angle)*offset,
                        v+sin(angle)*x-cos(angle)*offset,z)
            seam.mesh([point(x,z) for x,z in
                       ((x1,z1),(x2,z1),(x2,z2),(x1,z2))],[(0,1,2,3)],color)
        face(0,.024,11.075,17.088,.028,"999083")
        for j in range(12):
            z = 11.0544+.489*j
            face(.02,length,z+.015,z+.488,.015,
                 ("d8d0c5","d5cdc1","d7ccbd","d4cbbc")[(i+j*3)%4])
            if j%2:
                face(.01,length,z,z+.021,.029,"b2a999")
        for z,h,d,col in ((11.04,.115,.22,"938877"),(17.11,.081,.15,"dad4cb")):
            edges.block((u+q)/2,(v+r)/2,z,length+.018,d,h,col,angle)
    # Keep clear returns on the three inner piers.
    for x in (-4.41,0,4.41):
        y=.19-.015*x*x
        angle=atan2(-.03*x,1)
        for j in range(22):
            seam.block(x,y-.025,.26+j*.49,1.47,.044,.018,"a8a195",angle)
        seam.block(x,y-.043,.26,.018,.042,10.77,"a29c96",angle)

    return np.array(line).T


def bronze_letters(m, facade):
    # Both 实拍005 and 风光09 show metallic faces with darker returns.
    # Keep the original strokes, bevels and the tangent of each character.
    # The light is an estimate. The cap shadow sits on the curved stone
    # surface, behind the letters, with a small offset to prevent z-fighting.
    wall_x, wall_y = facade
    shade = m.part("008-07 弧墙上的题名投影", 254)
    for slot, char, count in ((259, "讲", 264), (260, "堂", 313), (261, "群", 404)):
        tri = m.original_triangles(slot)
        normal = np.cross(tri[:, 1]-tri[:, 0], tri[:, 2]-tri[:, 0])
        normal /= np.linalg.norm(normal, axis=1)[:, None]
        front = normal[:, 1] < -.95
        if front.sum() != count or not np.all(np.isfinite(normal)):
            raise ValueError(("Check lecture lettering", slot))
        # Dark bronze side walls, a fine highlight on the upper bevel
        # and a warmer gold face. Preserve metallic contrast in shade.
        part = m.part(f"008-{slot} 题名{char}金属面与包边", slot)
        rgb = np.full(len(tri), "513736")
        bevel = (normal[:, 1] < -.35) & ~front
        rgb[bevel] = "815441"
        rgb[bevel & (normal[:, 2] > .24)] = "e3bc80"
        rgb[front] = "bf8b4e"
        indices = np.arange(tri.size//3).reshape(-1, 3)
        part.mesh(tri.reshape(-1, 3).tolist(), indices.tolist(), rgb.tolist())
        cap = tri[front].copy()
        depth = np.interp(cap[:, :, 0], wall_x, wall_y)-cap[:, :, 1]
        if depth.min() < .23 or depth.max() > .29:
            raise ValueError(("Check wall clearance", slot))
        cap[:, :, 0] += .24*depth
        cap[:, :, 2] -= .48*depth
        cap[:, :, 1] = np.interp(cap[:, :, 0], wall_x, wall_y)-.043
        for points in cap:
            shade.mesh(points.tolist(), [(0, 1, 2)], "76635b")
        m.replace(slot)


def lamps(m):
    post=m.part("008-03 广场庭院灯立杆与基座",254,"post")
    shade=m.part("008-04 锥形宽帽、八棱灯罩和顶盖",254)
    # Both footings are on the forecourt. The exact offset from the
    # entrance is an estimate. Do not place anything on the door axes.
    for x,y in ((-11.45,-7.05),(11.47,-7.07)):
        post.beam((x,y,.19),(x,y,.63),.19,"343236",10)
        post.beam((x,y,.53),(x,y,3.51),.086,"343337",10)
        for z,radius in ((.56,.17),(.70,.126),(3.34,.117),(3.48,.17),(3.63,.24)):
            shade.beam((x,y,z),(x,y,z+.115),radius,"36353a",12)
        def skirt(low,high,r1,r2,col):
            n=16
            verts=[(x+cos(i*2*pi/n)*r,y+sin(i*2*pi/n)*r,z)
                   for r,z in ((r1,low),(r2,high)) for i in range(n)]
            faces=[list(reversed(range(n))),list(range(n,n*2))]
            for i in range(n):
                j=(i+1)%n
                faces.append((i,j,j+n,i+n))
            shade.mesh(verts,faces,col)
        skirt(3.66,3.77,.17,.37,"24252c")
        skirt(3.77,4.36,.282,.329,"88837c")
        for i in range(6):
            a=i*pi/3
            u,v=x+cos(a)*.34,y+sin(a)*.34
            shade.beam((u,v,3.75),(u,v,4.36),.029,"202127",5)
        skirt(4.33,4.385,.76,.76,"26272e")
        skirt(4.385,4.64,.75,.31,"3a383d")
        skirt(4.64,4.82,.30,.30,"242328")
        skirt(4.82,4.86,.33,.26,"4d4a49")
        shade.crown(x,y-.28,3.88,.092,.089,.097,("e0d6bf",),8,5,0)


def planting(m):
    trunk = m.part("008-05 广场西侧树干与分叉",253,"post")
    crown = m.part("008-06 林下步道树冠",253)
    # School GIS obliques 008-0 and 008-3 show trees between the lecture
    # complex and 三山楼, leaving the arched façade open to the east.
    # Stay on the west half of the paved area. From the R3 arrival and
    # the default player position, the arched opening must remain visible.
    for i,(x,y,h) in enumerate(((-27.5,6.3,8.2),(-23.55,-.4,9.9),(-29.8,-1.1,8.6))):
        trunk.beam((x,y,.01),(x,y,h*.91),.21,"5b5349")
        for j in range(8):
            a=j*2.4+i
            p,q=x+cos(a)*2.21,y+sin(a)*1.91
            z=h+sin(j*.9)
            trunk.beam((x,y,h*.47),(p,q,z),.09,"605346",6)
            crown.crown(p,q,z,2.30,2.24,2.55,
                        ("45602b","40572b","3c5b31","51672c"),10,6,.18)
        crown.crown(x,y,h+2.2,2.66,2.46,2.04,("607037","506935","56703a"),9,6,.15)


def detail(m):
    facade = curved_skin(m)
    bronze_letters(m, facade)
    lamps(m)
    planting(m)
