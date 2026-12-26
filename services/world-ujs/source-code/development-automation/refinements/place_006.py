"""North approach to Yudai Bridge. Local estimates in blend-v1.

桥北复核01–07, 桥北底图01–02, 前场复核03 and 实拍003 cover
different parts of this junction. Preserve the surveyed direction of the
street, existing height samples, river opening and the movable traffic lanes.
"""
from math import cos, sin, pi
import numpy as np
from place_028 import tree

ANCHOR = (0., 0.)
YAW = 0.
FRAME = (332., -636., 7., 410.)


def island(m):
    basin=m.part("006-01 桥北树池花岗石基座",175,"wall")
    trim=m.part("006-02 树池压顶分缝和种植土",175)
    small=m.part("006-03 暖色地被和内圈绿篱",175)
    bark=m.part("006-04 路心树主干和分叉枝",175)
    leaves=m.part("006-05 路心树枝冠",175)
    cx,cy=324.,-558.

    def point(i,r):
        return cx+r*cos(i*pi/24),cy+r*sin(i*pi/24)

    basin.prism([point(i,4.55) for i in range(48)], .11, .494, "b3a89a")
    trim.prism([point(i,4.14) for i in range(48)],.49,.616,"5d4535")
    for i in range(48):
        a,b=i+.011,i+.989
        trim.prism([point(a,4.08),point(a,4.62),point(b,4.62),point(b,4.08)],
                   .479,.723,("d9cbb6","cdbfa9","d4c7b1")[i%3])
        small.crown(*point(i,3.54),.751,.55,.5,m.rng.uniform(.26,.44),
                    ("9c4429","b65129","c06531","993e22"),6,3,.17)
        if not i%2:
            small.crown(*point(i,2.54),.895,.81,.77,.62,
                        ("485725","636630","727940"),6,3,.17)

    # 院网02 / 实拍001 show a tiered evergreen inside the ring. 冠层核图01
    # gives a high eastern leader and lower west limb. The survey mesh
    # fuses the intervening openings. Their height here is estimated.
    tip=(cx+1.76,cy+.12,20.87)
    def leader(z):
        return (cx+.004*z*z,cy+.38*sin(z*.31),z)
    for z0,z1,radius in [(.6,5.,.51),(5.,9.,.4),(9.,14.,.33),
                         (14.,18.,.19),(18.,tip[2],.115)]:
        bark.beam(leader(z0),leader(z1),radius,"554a3e",8)
    shade=("263f2a","324c33","3d5735","4d653b")
    # The west rim of the tree is low, about five units above the road in
    # 冠层核图01. The southern crown is much higher (14 to 19), leaving a
    # gap between the trunk whorls and the broad upper branches.
    for j,(h,reach,n) in enumerate([(3.27,2.48,6),(4.86,3.86,8),
                                   (8.7,5.87,7),(14.54,6.83,10),
                                   (16.02,6.28,9),(18.05,4.96,7),(20.,2.41,5)]):
        for k in range(n):
            a=k*2*pi/n+j*1.93+m.rng.uniform(-.15,.15)
            dx,dy=cos(a),sin(a)
            if j==2 and dx>-.25:
                continue
            r=reach*m.rng.uniform(.82,1.1)
            start=leader(h-.39)
            joint=(start[0]+.54*r*dx,start[1]+.54*r*dy,h+.38)
            outer=(start[0]+r*dx,start[1]+r*dy,h+m.rng.uniform(-.21,.41))
            bark.beam(start,joint,.12 if j<5 else .082,"604e42",5)
            bark.beam(joint,outer,.069,"695443",4)
            for xx,yy,zz in (joint,outer):
                leaves.crown(xx,yy,zz+.23,1.03+.14*r,1.32+.098*r,
                             .47+.046*r,shade,7,4,.25)
            for sign in (-1,1):
                lateral=(outer[0]-.22*r*dx-.17*r*dy*sign,
                         outer[1]-.22*r*dy+.17*r*dx*sign,outer[2]+.3*sign)
                bark.beam(joint,lateral,.049,"645444",4)
                leaves.crown(*lateral,1.04+.12*r,1.16+.092*r,.56,shade,6,3,.28)
    leaves.crown(*tip,1.58,1.57,1.06,shade,7,4,.17)


def spring_tree(m,bark,branch,leaf,x,y,h,lean=0.):
    """The tall rows show light terminal growth and open forks in 院网02."""
    rgb=("829047","88924a","a3ab62","a0a456","758743")
    base=(x,y,1.36)
    leader=(x+lean*.09,y+.12,h*.41)
    bark.beam((x,y,-.29),base,min(.44,h*.019),"bdb89e",5)
    branch.beam(base,leader,h*.014,"6b624d",7)
    phase=m.rng.uniform(-pi,pi)
    for k in range(7):
        a=k*2.39996+phase
        reach=h*(.25-.025*k)
        joint=(x+.32*lean+cos(a)*reach*.42,y+sin(a)*reach*.48,h*(.623+.019*k))
        shoulder=(x+.78*lean+cos(a+.11)*reach*.78,y+sin(a+.11)*reach*.72,
                  h*(.726+.023*k))
        tip=(x+lean+cos(a)*reach,y+sin(a)*reach,h*(.816+.022*k))
        branch.beam(leader,joint,h*.0064,"635d4b",5)
        branch.beam(joint,shoulder,h*.0043,"72614f",5)
        branch.beam(shoulder,tip,h*.0029,"756654",4)
        for j in range(4):
            direction=a+j*2*pi/4
            span=h*m.rng.uniform(.071,.122)
            side=(tip[0]+span*cos(direction),tip[1]+span*sin(direction),
                  tip[2]+span*.43*sin(direction))
            twig=(side[0]+.32*cos(a),side[1]+.47*sin(a),side[2]+.54)
            branch.beam(shoulder,side,h*.00193,"6c5c49",4)
            branch.beam(side,twig,h*.00128,"735f4b",4)
            if (k+j)%3!=0 or k>4:
                leaf.crown(*twig,span*.81,span*.89,span*.67,rgb,6,3,.29)


def markings(m):
    paint=m.part("006-06 桥北三道人行横道",192)
    # East-west road grades differ on the two sides of the junction.
    # Keep every stripe above the road and between the existing curbs.
    for i in range(20):
        x=318.+i*.91
        paint.block(x,-577.6+(x-327)*.08,.199,.421,3.96,.014,"eee8da",.086)
    for j in range(9):
        paint.block(303.38,-564.61+j*.954,.191,3.58,.439,.015,"e9e3d6",.045)
        paint.block(342.,-558.44+j*.929,.353,3.38,.427,.016,"eee9dd",.041)
    # Two hooked streetlights beside the approach and one at each crossing.
    pole=m.part("006-07 桥头灯柱和基脚",175,"post")
    heads=m.part("006-08 弧形灯臂和灯头",175)
    for x,y,side in [(315.73,-576.5,1),(338.14,-582.2,-1),
                     (300.17,-566.41,1),(345.93,-549.17,-1)]:
        pole.beam((x,y,-.14),(x,y,.79),.22,"555753",8)
        pole.beam((x,y,.75),(x,y,7.82),.084,"56605f",8)
        for i in range(5):
            def elbow(t):
                a=(.5*pi)*t/5
                return x+side*1.67*(1-cos(a)),y,7.76+1.27*sin(a)
            heads.beam(elbow(i),elbow(i+1),.063,"6a706c",6)
        heads.crown(x+side*1.88,y,9.02,.53,.234,.132,("495352",),8,4,0)
        heads.block(x+side*1.93,y,8.899,.68,.308,.05,"e8e1c3")


def banks(m):
    # Remove complete source trees, including stems. Other river groups
    # begin farther east. Replace the avenue on its own strip of dry ground.
    for slot in range(282,296):
        plant=m.campus_triangles(slot).reshape(-1,34,3,3)
        x,y=plant[:,:6,:,:2].mean((1,2)).T
        within=(x>290)&(x<=351)&(y<=-554)&(y>-615)
        south_edge=(x>315)&(x<345)&(y<=-615)&(y>-655)
        # Source stems inside the eastern walk were already retired by 028.
        east_walk=(np.abs(x-349.22+.136*(y+617.7))<3.55)&(y>-642)&(y<-599)
        m.omit_faces(slot,np.repeat((within | south_edge) & ~east_walk,34))
    bark=m.part("006-09 桥北两岸乔木树基",291,"stem")
    branch=m.part("006-10 河岸树干和分枝",291)
    leaf=m.part("006-11 河岸与路口成片乔木",291)
    # High canopies flank the carriageway. The gap at x=303 is the
    # western pedestrian approach and the eastern sidewalk stays open.
    for x,y,h in [
        (294,-570,17),(289,-588,16),(299,-578,22),(294,-592,18),
        (300,-596,12),(305,-586,21),(305.6,-575,22),(302,-592,17),
        (346,-565,16),(342,-570,16),(348,-577,18),(344,-582,15),
        (350,-591,9),(342.6,-599.7,10),(344.3,-608.4,8)
    ]:
        if h>=15:
            spring_tree(m,bark,branch,leaf,x,y,h)
        else:
            tree(m,bark,branch,leaf,x,y,h)
    # 冠层核图02/04 distinguish the high southern row from the northern
    # group. Do not grow trunks out of the current river or the bridge deck.
    for x,y,h,lean in [(318.4,-635.1,29.2,4.17),(347.25,-634.2,28.,-6.44),
                       (319.2,-645.5,28.7,5.87),(349.,-644.5,28.2,-6.82)]:
        spring_tree(m,bark,branch,leaf,x,y,h,lean)


def detail(m):
    island(m)
    markings(m)
    banks(m)
