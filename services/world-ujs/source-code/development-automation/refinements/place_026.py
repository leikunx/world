"""Northern platform and east bank of the pool west of Sanjiang.

The board surface follows 前场复核甲乙 and 桥北复核03–06. Retain
the original water and use its north shore as the outer limit of the wood.
The model datum and sparse depth estimates have different vertical origins.
"""
from math import pi, cos, sin
from place_024 import willow
from place_028 import tree

ANCHOR = (0.,0.)
YAW = 0.
FRAME = (282.,-537.,4.,76.)


def broadleaf(m,stem,wood,leaf,x,y,h,autumn=False):
    """Broad, high-forking crowns over the platform and diagonal walk."""
    phase=m.rng.uniform(-pi,pi)
    base=(x,y,1.35)
    fork=(x+.13*cos(phase),y+.14*sin(phase),h*.5)
    stem.beam((x,y,-.3),base,.29,"babbac",5)
    wood.beam(base,fork,.23,"5b5046",6)
    rgb=("776d30","797e3a","838139","536b31") if autumn else (
        "425f35","40612c","36532a","52763a")
    for i in range(8):
        a=phase+i*2.39996
        r=h*(.271-.018*i)
        knee=(fork[0]+.43*r*cos(a+.12),fork[1]+.43*r*sin(a+.12),h*(.679+.016*i))
        tip=(x+r*cos(a),y+r*sin(a),h*(.79+.014*i))
        wood.beam(fork,knee,.131,"5f5140",5)
        wood.beam(knee,tip,.078,"695a47",5)
        leaf.crown(*tip,h*.2,h*.186,h*.122,rgb,7,4,.231)
    leaf.crown(x,y,h*.89,h*.21,h*.193,h*.121,rgb,7,4,.181)


def detail(m):
    deck=m.part("026-01 北岸木平台和下部承托",4,"pave")
    boards=m.part("026-02 木地板纵缝与封边",4)
    steps=m.part("026-03 北侧石阶与浅灰铺地",4,"pave")
    trim=m.part("026-04 石阶侧墩和压顶",4,"wall")
    # The platform stands on the dry shelf above the -0.508 waterline.
    # Stop short of both inward bends of the north bank.
    deck.block(281.,-530.67,-.64,18.6,4.32,.718,"634130")
    boards.block(281.,-532.837,-.36,18.78,.12,.45,"7f4630")
    for j in range(96):
        x=271.7+(j+.5)*18.6/96
        tint=("99684c","98664d","945b43","895d4c","9a6146","955d4b")[j%6]
        boards.block(x,-530.67,.077,18.6/96-.008,4.32,.036,tint)
    for i in range(3):
        steps.block(281.,-528.03+i*.94,-.1,7.38,.94,.31+.118*i,"d2cbbb")
    steps.block(281.,-524.76,-.08,9.43,1.85,.523,"bdb7a8")
    # 西坪核图02/05. Sloping approach from the upper platform to the
    # transverse walk. The trees flank the open middle of the flight.
    steps.mesh([(x,y,z) for y,z in [(-523.84,.438),(-519.22,.303)]
                for x in (276.3,285.7)],[(0,1,3,2)],"c6bfb3")
    for side in (-1,1):
        for i in range(3):
            trim.block(281.+side*4.06,-528.03+i*.94,-.11,.74,.94,.67+.118*i,"b8b09d")
            trim.block(281.+side*4.06,-528.03+i*.94,.56+.118*i,.81,.94,.122,"d6cfc2")

    stem=m.part("026-05 水边树脚",284,"stem")
    wood=m.part("026-06 树干与临水枝",284)
    willowleaf=m.part("026-07 池东垂柳与临水垂枝",284)
    leaf=m.part("026-08 岸侧常绿乔木",291)
    willow(m,stem,wood,willowleaf,301.5,-535.3,8.3,3.62,pi)
    willow(m,stem,wood,willowleaf,301.6,-543.6,7.4,3.39,3.62)
    for x,y,h in ((301,-527,8.7),(302,-551.4,9.),(293.5,-525.6,6.1)):
        tree(m,stem,wood,leaf,x,y,h)
    for x,y,h in [(274.4,-525.1,11.9),(278.6,-521.4,12.3),(288.,-524.5,12.6)]:
        broadleaf(m,stem,wood,leaf,x,y,h,True)
