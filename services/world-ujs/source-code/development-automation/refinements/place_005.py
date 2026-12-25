"""005 中门. Photo 013 gives asymmetry and materials, GIS views constrain the
plan. Dimensions, module counts behind trees and colors remain estimates.
The signed red stone and English baseline are retained verbatim.
"""
from math import atan, cos, sin, pi, atan2, hypot

ANCHOR = (349.,-743.)
YAW = atan(.135)
FRAME = (346.,-746.,7.6,96.)
SLOT = 218
STONE = ("d4d1c9","d6d2ca","d0cfc9","d3cfc4","cecac4")
TOWER = ("b6b7b8","b8b8b8","bbbaba","bcbbbb","b9babb")
BRONZE = "413835"


def tiled(part,x,y,z,w,d,h,yaw=0,rows=1,cols=1,colors=STONE,gap=.022):
    part.block(x,y,z,w-.013,d-.028,h-.008,"7a7774",yaw)
    for row in range(rows):
        for col in range(cols):
            dx = w*((col+.5)/cols-.5)
            part.block(x+dx*cos(yaw),y+dx*sin(yaw),z+h*row/rows+gap*.5,
                       w/cols-gap,d,h/rows-gap,colors[(row*3+col)%len(colors)],yaw)


def portal(model):
    # Two parallel open stone frames and their returns form one deep tower.
    stone = model.part("005-01 西门塔石材",SLOT,"wall")
    iron = model.part("005-02 菱形透窗和钢格",SLOT)
    cx,cy = -15.35,.38
    for direction in range(4):
        angle = direction*pi/2
        def xy(t):
            return (cx+t*cos(angle)+2.24*sin(angle),cy+t*sin(angle)-2.24*cos(angle))
        def slab(t,z,w,h,r,c):
            tiled(stone,*xy(t),z,w,.76,h,angle,r,c,TOWER,.034)
        for side in (-1,1):
            slab(side*1.86,2.29,1.5,12.8,16,2)
        slab(0,2.29,2.22,.8,1,3)
        slab(0,3.09,.63,6.4,8,1)
        slab(0,9.49,2.22,1.6,2,3)
        slab(0,13.49,2.22,1.6,2,3)
        for k in (-1,1):
            pt = xy(k*1.05)
            iron.beam((*pt,11.1),(*pt,13.49),.067,BRONZE,square=True)
        a,b,c,d = [(u,v,z) for (u,v),z in (
            (xy(0),13.48),(xy(.91),12.23),(xy(0),11.14),(xy(-.91),12.23))]
        for p,q in [(a,b),(b,c),(c,d),(d,a)]:
            iron.beam(p,q,.100,BRONZE,square=True)
        for h in [11.1,11.88,12.68,13.49]:
            iron.beam((*xy(-1.1),h),(*xy(1.1),h),.052,BRONZE,square=True)
    stone.block(cx,cy,1.48,5.44,5.44,1.15,"77736e")
    iron.block(cx,cy,2.63,5.42,5.42,.11,"a19a90")


def wings(model):
    pier = model.part("005-03 西侧七跨与东弧墙立柱",SLOT,"wall")
    beam = model.part("005-04 浅色横梁与石缝",SLOT)
    for side in (-1,1):
        count = 7 if side<0 else 10
        def pt(i):
            if side<0:
                return -18.45-3.35*i,1.16
            theta = i*.142
            return 13.0+24*sin(theta),-22.5+24*cos(theta)
        for i in range(count+1):
            x,y = pt(i)
            a = 0 if side<0 else -.142*i
            bottom = 2.18 if side<0 else 1.45+1.7*(i/count)**1.42
            tiled(pier,x,y,bottom,1.03,1.14,5.65-bottom,a,5,1)
            if i==count:
                continue
            x2,y2 = pt(i+1)
            length = hypot(x2-x,y2-y)
            angle = atan2(y2-y,x2-x)
            if side<0:
                angle-=pi
            tiled(beam,(x+x2)/2,(y+y2)/2,5.65,length+.12,1.18,1.60,angle,2,4)
            beam.block((x+x2)/2,(y+y2)/2,7.25,length+.16,1.22,.09,"938c82",angle)
        tiled(beam,*pt(0),5.65,1.02,1.18,1.60,0,2)
        tiled(beam,*pt(count),5.65,1.02,1.18,1.60,0 if side<0 else -1.42,2)


def planters(model):
    edge = model.part("005-05 挡土花坛与砌石",SLOT,"wall")
    planting = model.part("005-06 草坪与修剪球灌",SLOT)
    masonry=("9f9585","c3b39d","b4a590","c7baa7","bcae97")
    leaf=("455925","4c6028","586f33","6e8135","5b7431","57682d")
    # Three square beds on the west, continuous crescent on the east.
    for x in [-22.,-29.6,-37.2]:
        y=-4.20
        edge.block(x,y,2.18,4.9,4.16,.85,"b7a281")
        planting.block(x,y,3.03,4.63,3.9,.07,"737839")
        for k in range(3):
            planting.crown(x+1.25*(k-1),y+.3*cos(4*k),3.77,.91,.94,.92,leaf)
        for side in [-1,1]:
            edge.block(x,y+side*2.05,2.99,5.01,.26,.15,"d9c6a9")
            edge.block(x+side*2.37,y,2.99,.25,4.31,.15,"d5c4a3")
    def curve(theta,r):
        return (12.8+r*sin(theta),-22.5+r*cos(theta))
    def bed(t,r):
        return 2.04+1.02*t
    for i in range(24):
        a,b=.04+i*.045,.04+(i+1)*.045
        pts=[curve(a,15.2),curve(b,15.2),curve(b,18.85),curve(a,18.85)]
        z=bed(b,0)
        edge.prism(pts,1.50,z+.70,"9b8d74")
        planting.prism(pts,z+.70,z+.81,"84914c")
        for j in range(3):
            for r in [15.1,18.90]:
                p,q = curve(a,r),curve(b,r)
                edge.block((p[0]+q[0])/2,(p[1]+q[1])/2,z-.10+j*.29,
                           r*.045-.015,.27,.272,masonry[(j+i)%5],-(a+b)/2)
        for r in [15.09,18.88]:
            p,q = curve(a,r),curve(b,r)
            edge.block((p[0]+q[0])/2,(p[1]+q[1])/2,z+.76,r*.045+.015,.37,.125,"d1bfa7",-(a+b)/2)
        for r in [15.75,18.27]:
            x,y=curve((a+b)/2,r)
            planting.crown(x,y,z+.84,.53,.45,.29,("737d36","879845","72862d"),6,4,.11)
    for a in [.145,.445,.755,1.001]:
        x,y=curve(a,17)
        planting.crown(x,y,bed(a,0)+1.75,1.35,1.32,1.28,leaf,19,11,.048)

def control(model):
    kiosk = model.part("005-07 门卫岗亭",SLOT,"wall")
    rail = model.part("005-08 抬杆机与人行隔离",SLOT,"wall")
    lamp = model.part("005-09 挑臂路灯",SLOT,"post")
    for side in (-1,1):
        x = side*4.18
        y = 2.1
        kiosk.block(x,y,1.78,2.14,2.90,1.2,"77746f")
        kiosk.block(x,y,2.98,2.02,2.76,1.63,"3d4848")
        for dx in [-.99,.99]:
            for dy in [-1.37,0,1.37]:
                kiosk.block(x+dx,y+dy,2.94,.08,.10,1.92,"c2c2be")
        for j in [-1,1]:
            kiosk.block(x,y+1.376*j,2.96,.075,.06,1.81,"c2c2be")
        kiosk.block(x,y,4.55,2.32,3.06,.24,"bebdb4")
        kiosk.block(x,y,4.79,2.50,3.25,.08,"6b706e")
        rail.block(side*5.88,.9,1.95,.46,.61,1.45,"d79a37")
        rail.block(side*5.88,.90,3.40,.52,.64,.14,"323936")
        rail.block(side*5.84,.56,2.41,.29,.09,.69,"313538")
        # Admission state is open. Keep the arm and railing away from the lane.
        for j in range(9):
            rail.block(side*6.07,.89,3.30+j*.37,.13,.16,.369,"b7473b" if j%2 else "eee3ce")
        for j in range(5):
            rail.beam((side*6.38,-3.37+j,1.95),(side*6.38,-3.37+j,3.35),.073,"b43c31")
            rail.beam((side*6.38,-3.37+j,3.02),(side*6.38,-3.37+j,3.19),.076,"f3eee0")
        for j in range(9):
            rail.block(side*6.38,-3.24+j*.45,3.26,.125,.454,.115,"cc493f" if j%2 else "ede6d2")
        # Short horizontal safety barriers at each booth.
        for j in range(7):
            rail.block(side*(4.22+.319*j),-.20,3.16,.319,.14,.14,"b73730" if j%2 else "efe5d0")
        px,py = side*11.95,3.0
        lamp.beam((px,py,1.4),(px,py,8.91),.112,"9b9c98")
        lamp.beam((px,py,1.4),(px,py,2.6),.21,"6e706b")
        lamp.beam((px,py,8.64),(px-side*1.76,py,8.07),.044,"8e908b")
        lamp.beam((px,py,7.59),(px-side*1.85,py,8.10),.064,"9fa098")
        lamp.crown(px-side*2.05,py,8.1,.56,.24,.16,("414d52",),8,5,0)
        lamp.block(px-side*2.05,py,7.965,.70,.28,.043,"fff9db")


def pavement(model):
    p = model.part("005-10 门前硬地和分流标线",SLOT,"pave")
    # The cut face at the campus boundary runs obliquely across the former
    # forecourt. Keep every top vertex 0.4 units inside that surveyed mesh.
    def edge(x):
        return max(-21.,-19.75-.333*x)
    def h(x,y):
        t=min(1,max(0,(-y-4.)/(-edge(x)-4.)))
        if x< -10:
            return 2.38+.30*min(1,(-x-10)/11)-.29*t
        if x>10:
            return 2.38+min(.6,(x-10)*.026)+.35*t-.16*max(0,(y+3)/5)
        return 2.38-.14*t-.041*max(0,y+4)
    def poly(corners):
        zs=[h(x,y) for x,y in corners]
        p.mesh([(x,y,z) for (x,y),z in zip(corners,zs)],[(0,1,2),(0,2,3)],"757479")
        for i in range(4):
            j=(i+1)%4
            a,b=corners[i],corners[j]
            p.mesh([(*a,1.3),(*b,1.3),(*b,zs[j]),(*a,zs[i])],[(0,1,2,3)],"65666a")
    for a,b in [(-42,-38),(-38,-32),(-32,-26),(-26,-20),(-20,-16),
                (-16,-12),(-12,-10),(-10,-9.4),(9.4,10),(10,13),(13,15),
                (15,21),(21,27),(27,33),(33,38)]:
        poly([(a,edge(a)),(b,edge(b)),(b,-4),(a,-4)])
        poly([(a,-4),(b,-4),(b,2),(a,2)])
    for a,b in [(-9.4,-6),(-6,-3),(-3,0),(0,3),(3,6),(6,9.4)]:
        poly([(a,edge(a)),(b,edge(b)),(b,-11.05),(a,-11.05)])
    # The two approach corridors stay clear of the central hatched zone.
    for side in (-1,1):
        for j in range(3):
            x=side*10.1
            y=-12+j*3.80
            p.block(x,y,h(x,y)+.018,.10,1.8,.014,"eee7d5")
    for i in range(5):
        x=10.+i*2.75
        y=-18.15
        p.block(x,y,h(x,y)+.035,.105,2.88,.025,"eae5d7",.24)


def detail(model):
    model.replace(SLOT)
    model.cut(175,24,24)
    model.cut(175,60,24)
    portal(model)
    wings(model)
    planters(model)
    control(model)
    pavement(model)
