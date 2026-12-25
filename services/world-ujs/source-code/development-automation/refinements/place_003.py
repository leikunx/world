"""003 south gate. The admissions photo shows a warm boulder, two-tone
planting, a clear paved entrance, and darker trees framing the name.
"""
from math import cos, sin, pi
import numpy as np

ANCHOR=(-453.,-556.)
YAW=-.17
FRAME=(-453.,-564.,4.3,132.)


def stone(m):
    # Preserve the exact shape of the inscription support and the old
    # lettering. Only the rock and its dark veins have new material slots.
    triangles=m.original_triangles(213)
    m.cut(213,0,290)
    m.retain(213,np.arange(len(triangles))>=290)
    rock=m.part("003-01 校名石和天然石脉",213,"wall")
    for i,t in enumerate(triangles[:290]):
        if i>=240:
            mat="887164"
        else:
            mat=("baa28b","bca58d","baa18c","b9a08a","b59b82","bda48d")[i%6]
        rock.mesh(t.tolist(),[(0,1,2)],mat)


def garden(m):
    flowers=m.part("003-02 花带与常绿地被",213)
    bark=m.part("003-03 校名石侧乔木主干",213,"post")
    leaves=m.part("003-04 石侧绿树与红叶乔木",213)
    rng=m.rng
    for i in range(42):
        x=-5.24+.24*i
        y=-1.01+.018*x*x
        flowers.crown(x,y,1.00,.30,.31,.20,("536036","586435","768142"),7,5,.10)
        for j in range(3):
            tint=("d4725b","cb5938","f0ad69","eba684")[(i+j)%4]
            flowers.crown(x+rng.uniform(-.22,.22),y+rng.uniform(-.22,.22),
                          1.22+rng.uniform(-.04,.08),.093,.097,.095,(tint,),5,3,.11)
    # Grass follows the established oval island. Keep the three uplights.
    for i in range(116):
        x=rng.uniform(-6.8,6.2)
        y=rng.uniform(-5.92,-1.45)
        if (x/9.1)**2+(y/6.0)**2>1 or (abs(y+2.30)<.3):
            continue
        flowers.crown(x,y,.84,.47,.32,.13,("637a36","72883f","748642"),7,3,.09)
    for x,y,height,radius,palette in [
            (-7.12,2.7,8.8,3.52,("344e2e","416735","527542","466333")),
            (6.23,.89,4.18,2.02,("562f34","694348","603137","704248"))]:
        bark.beam((x,y,.50),(x,y,height*.85),.18,"625549")
        for i in range(9):
            angle=i*2.4
            a,b=x+radius*.50*cos(angle),y+radius*.50*sin(angle)
            z=height+radius*.45*sin(.7*i)
            bark.beam((x,y,height*.52),(a,b,z),.076,"635846")
            leaves.crown(a,b,z,radius*.67,radius*.64,radius*.60,palette,9,6,.19)
        leaves.crown(x,y,height+radius*.53,radius*.66,radius*.58,radius*.56,palette,10,6,.16)


def forecourt(m):
    # Original groups contain independent, contiguous 34-face canopy units.
    # Move the eleven trees that were placed in the driveway to the verge.
    trunks=m.part("003-05 道路两侧树干",174,"post")
    row=m.part("003-06 道路两侧树冠",174)
    removed=[(282,4148),(283,4522),(287,8534),(288,15878),(288,16116),
             (289,16354),(291,34510),(291,34850),(291,34952),(293,16830),(295,12376)]
    for i,(slot,start) in enumerate(removed):
        m.cut(slot,start,34)
        x=(-1 if i%2 else 1)*(30.5+1.2*sin(i*.9))
        y=-10.6-6.9*(i//2)
        h=6.6+sin(i*2)
        trunks.beam((x,y,.02),(x,y,h),.19,"695946")
        for j in range(5):
            a,b=x+cos(j*1.257),y+sin(j*1.257)
            row.crown(a,b,h+.72*cos(j),2.05,1.95,2.2,
                      ("415d35","4e6934","385632","546a35"),9,5,.17)
    p=m.part("003-07 校门前场引道",174,"pave")
    q=m.part("003-08 广场分隔线与引导线",174)
    def height(y):
        return .485+.37*max(0,-y-38)/13
    for i in range(8):
        y1=-12.1-i*4.76
        y2=y1-4.76
        w1,w2=25.-i*.55,25.-(i+1)*.55
        p.mesh([(-w1,y1,height(y1)),(-w2,y2,height(y2)),(w2,y2,height(y2)),(w1,y1,height(y1))],
               [(0,1,2),(0,2,3)],"828289")
        for side in (-1,1):
            a,b=side*w1,side*w2
            p.mesh([(a,y1,-.5),(b,y2,-.5),(b,y2,height(y2)),(a,y1,height(y1))],[(0,1,2,3)],"6f6b67")
            q.beam((a,y1,height(y1)),(b,y2,height(y2)),.12,"d3cfc3",square=True)
            q.beam((side*13,y1,height(y1)+.014),(side*13,y1-2.35,height(y1-2.35)+.014),.068,"dfdcd0",square=True)
    y=-50.18
    p.mesh([(-20.6,y,-.45),(20.6,y,-.45),(20.6,y,height(y)),(-20.6,y,height(y))],[(0,1,2,3)],"6f6b67")
    for i in range(16):
        x=-19.6+2.6*i
        q.beam((x,-49.3,height(-49.3)+.018),(x,-46.6,height(-46.6)+.018),.22,"d6d4cd",square=True)


def detail(m):
    stone(m)
    garden(m)
    forecourt(m)
