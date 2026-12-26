"""Sanjiang approach in blend-v1 coordinates, south at the bottom of the plan.

The independent observations 前场复核乙丙 and 桥北复核乙丙 locate a row
of parked cars between the pool and the six stone panels, scooters on the
east and by the western lawn (西坪核图乙). The eastern lawn is wider at
its south end. Counts and model units are estimates.
The stone panels, roundel and steps remain with building 001. See 006 for
the intersection and 026 for the timber platform and water's edge.
"""
from math import sin, cos, pi, atan2, hypot
import numpy as np
from waterfront import ribbon
from place_028 import tree
from place_026 import broadleaf

ANCHOR = (0., 0.)
YAW = 0.
FRAME = (309., -481., 7., 246.)

PAINT = ("e5e2db", "a33932", "47515a", "efeeeb", "3d5973", "272e35", "cfccc4")


def car(shell, trim, x, y, z, angle, paint):
    """The long axis follows the stall. Only the body blocks the ground."""
    c, s = cos(angle), sin(angle)

    def pos(u, v):
        return x+u*c-v*s, y+u*s+v*c

    def plate(p, u, v, h, length, width, thick, tint):
        p.block(*pos(u, v), z+h, length, width, thick, tint, angle)

    plate(shell, 0, 0, .18, 4.42, 1.85, .64, paint)
    # Tapered cabin. Front glass has a shallower rake than the rear.
    verts = [(*pos(u,v), z+h) for h,a,b,w in ((.81,-1.72,1.33,.904),(1.39,-1.11,.67,.718))
             for u,v in ((a,-w),(b,-w),(b,w),(a,w))]
    trim.mesh(verts, [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],
              ["374550","506475","34424e","364654",paint])
    plate(trim, -.21, 0, 1.389, 1.84, 1.5, .055, paint)
    for side in (-1,1):
        for u in (-1.42,1.31):
            # Recess the tire slightly into the wheel well.
            trim.beam((*pos(u,side*.81),z+.327), (*pos(u,side*.959),z+.327),
                      .327,"262a30",7)
            trim.beam((*pos(u,side*.957),z+.327), (*pos(u,side*.986),z+.327),
                      .186,"939797",6)
        plate(trim, 2.213, side*.636, .56, .036, .45, .152, "eee8ce")
        plate(trim, -2.213, side*.634, .58, .04, .50, .152, "9d3726")
        trim.beam((*pos(-.08,.91*side),z+.83), (*pos(-.08,.72*side),z+1.4),
                  .052,"292e35",square=True)
    plate(trim, 2.219, 0, .32, .057, .62, .18, "416580")


def scooter(body, trim, x, y, z, a, tint):
    c, s = cos(a), sin(a)

    def pt(u, v, h):
        return x+u*c-v*s,y+u*s+v*c,z+h

    body.block(x, y, z+.19, 1.65, .52, .17, tint, a)
    body.block(*pt(-.35,0,.36), .86, .49,.31,tint,a)
    trim.block(*pt(-.36,0,.66),.92,.48,.105,"333034",a)
    for u in (-.622,.62):
        trim.beam(pt(u,-.104,.246),pt(u,.104,.246),.246,"27282b",7)
    trim.beam(pt(.63,0,.25),pt(.425,0,1.12),.088,tint,5)
    trim.beam(pt(.425,-.33,1.12),pt(.425,.33,1.12),.041,"282a31",5)
    trim.block(*pt(.525,0,.83),.16,.25,.171,"dee0cb",a)


def parking(m):
    shell = m.part("015-01 停车带轿车车身",176,"wall")
    trim = m.part("015-02 玻璃车顶轮毂与尾灯",176)
    line = m.part("015-03 两排斜列泊位和西排标线",176)
    scooter_base = m.part("015-04 方格道东侧与西坪两轮车底座",176,"wall")
    bike = m.part("015-05 车把坐垫与车轮",176)
    # Cars on the two wings point out from the southern edge of the plaza.
    # Keep the through aisle north of the bays and the central opening clear.
    for side, x, y, angle in ((-1,294.,-487.,-.278),(1,329.,-485.,.392)):
        # 前场复核02: estimate pitch from nine car centres on each side
        # relative to the width of the front stair, not cadastral units.
        pitch=2.50 if side<0 else 2.55
        for j in range(-3,6):
            dx=side*j*pitch
            cx,cy=x+dx*cos(angle),y+dx*sin(angle)
            for offset in ((-1,1) if j==-3 else (1,)):
                u=side*offset*pitch/2
                line.block(cx+u*cos(angle),cy+u*sin(angle),.424,.079,5.32,.018,
                           "f1eee1",angle)
            if j==3 and side==1:
                continue
            a=angle+pi/2 + (pi if (side+j)%4==0 else 0)
            car(shell,trim,cx,cy,.426,a,PAINT[(3*j+side)%len(PAINT)])

    # The stone bands in 001 lie at a slight angle to the facade. Reuse
    # their longitudinal alignment here. The western edge has extra paving
    # between the water and the first row of car wheels.
    def center(y):
        return 320.91-.1305*(y+535)

    pave = m.part("015-06 临塘停车带与东侧车棚前缘",176,"pave")
    for side, span, offset in [(-1,5.6,-6.35),(1,2.82,6.41)]:
        points=[(center(y)+offset,y) for y in (-516.4,-536.,-549.8)]
        ribbon(pave, points, span, .371 if side<0 else .373,
               "c7c2b8" if side<0 else "b8b3a7")
    for j in range(-5,7):
        y=-532.+j*2.814
        cx=center(y)-6.22
        a=.1298
        line.block(cx+.18,y-1.395,.38,5.23,.076,.014,"f4ecda",a)
        if j==6:
            continue
        car(shell,trim,cx,y,.383,a+(pi if j%3==0 else 0),PAINT[(j+1)%len(PAINT)])
    for j in range(-15,16):
        y=-532.+j*.966
        x=center(y)+6.74
        a=.136 + .16*sin(1.68*j)
        scooter(scooter_base,bike,x,y,.382,a+pi,
                ("4e5f63","2e3539","b1b1a5","983e34","e3dfd6")[j%5])
    # A continuous wheel stop keeps the sub-grid scooter rack solid.
    a=atan2(1,-.1305)
    scooter_base.block(center(-532)+7.43,-532,.365,30.25,.19,.125,"887e71",a)

    # 西坪核图01/03. Park at the uphill edge, perpendicular to the
    # diagonal stone walk. Leave both ends of the paving open.
    a=atan2(-9.3,19.)
    for j in range(20):
        t=j-9.5
        x=282.5+cos(a)*t-sin(a)*2.76
        y=-502.25+sin(a)*t+cos(a)*2.76
        scooter(scooter_base,bike,x,y,.336,a-pi/2+.093*sin(j*2.1),
                ("e2e2da","353637","c7cad2","919085","363536","615459")[j%6])
    scooter_base.block(282.5-sin(a)*3.46,-502.25+cos(a)*3.46,.326,
                       20.,.18,.12,"938876",a)
    pave.block(282.5-sin(a)*2.61,-502.25+cos(a)*2.61,-.07,
               20.81,2.13,.404,"aba89e",a)


def planters(m):
    border=m.part("015-07 方格外侧草地和入口斜路",176,"pave")
    # Narrow at the head. Leave both cross-campus walks unconstrained.
    walk=[(266.,-492.7),(273.,-497.6),(292.,-506.9),(304.,-513.6)]
    ribbon(border,walk,3.22,.302,"bbafa2")
    for a,b in zip(walk,walk[1:]):
        angle=atan2(b[1]-a[1],b[0]-a[0])
        length=hypot(b[0]-a[0],b[1]-a[1])
        n=round(length/.78)
        for i in range(n):
            t=(i+.5)/n
            border.block(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),.302,
                         length/n-.029,3.14,.019,"cbc2b4" if i%3 else "b7afa4",angle)

    # The panel face and two end posts are visible in 桥北复核03 and 05.
    # Its lettering isn't resolved. Keep the grassy side free of inferred text.
    sign=m.part("015-08 草坪展板支脚与白色端头",176,"barrier")
    facing=m.part("015-09 草坪长板和红色包边",176)
    x,y,a=345.,-541.82,-.158
    facing.block(x,y,1.13,18.3,.21,2.19,"ded4bd",a)
    for j in (-1,1):
        u=j*8.659
        facing.block(x+u*cos(a),y+u*sin(a),1.13,1.14,.23,2.21,"a13732",a)
    for j in range(-3,4):
        u=j*3.
        sign.block(x+u*cos(a),y+u*sin(a),-.13,.145,.21,3.54,"d7d2c8",a)
        sign.block(x+u*cos(a),y+u*sin(a),-.13,.56,.61,.54,"a6a49b",a)


def canopy(m,bark,wood,leaf,x,y,h):
    """Layered broadleaf crowns on the eastern lawn in 冠层核图03."""
    base=(x,y,1.35)
    fork=(x+.22,y-.12,h*.49)
    bark.beam((x,y,-.28),base,.33,"bcb39d",5)
    wood.beam(base,fork,min(.29,.021*h),"584b3f",6)
    # The high northern group spreads west over the junction between
    # the checkered paving and the narrow walk. The edge falls towards
    # the open lawn. Keep the original basal radii and stem positions.
    drift=-1.82 if x<=328 else -.35
    shade=("39542b","45612b","4e7135","638043","577933")
    for i in range(7):
        a=i*2.39996+x
        span=(.254-.023*i)*h
        knee=(x+.32*drift+cos(a)*span*.41,y+sin(a)*span*.41,h*(.65+.021*i))
        tip=(x+drift+cos(a)*span,y+sin(a)*span,h*(.792+.018*i))
        wood.beam(fork,knee,min(.14,.01*h),"534633",5)
        wood.beam(knee,tip,min(.084,.006*h),"67513c",4)
        for j in range(4):
            d=a+pi*j/2+m.rng.uniform(-.16,.16)
            reach=m.rng.uniform(.06,.123)*h
            center=(tip[0]+reach*cos(d),tip[1]+reach*sin(d),
                    tip[2]+reach*m.rng.uniform(-.24,.47))
            wood.beam(tip,center,h*.0024,"67573a",4)
            r=h*m.rng.uniform(.074,.103)
            leaf.crown(*center,r,r*.86,r*.79,shade,6,3,.24)
    leaf.crown(x+drift,y,h*.90,h*.168,h*.166,h*.12,shade,7,4,.16)


def planting(m):
    # Remap the entire approach, not just one species. The older scene put
    # ginkgo, willows and conifers at the same point in the parking strip.
    for slot in range(282,296):
        trees=m.campus_triangles(slot).reshape(-1,34,3,3)
        x,y=trees[:,:6,:,:2].mean((1,2)).T
        inside=(x>278)&(x<365)&(y>-554)&(y<-490)
        m.omit_faces(slot,np.repeat(inside,34))
    bases=m.part("015-10 绿地乔木树基",291,"stem")
    limbs=m.part("015-11 绿地乔木树干与分枝",291)
    leaf=m.part("015-12 三角草坪两侧与前场乔木",291)
    # Curtain of trees east of the axis. Keep the lawn open towards
    # the junction. West of the entry an angled path cuts through a lawn.
    # 03: relative to the road near 5.3, treetops reach 17–18 at the
    # north-west corner of this lawn, falling to 7–13 near its middle.
    # Use the same tree bases for all seasons. Heights are estimates.
    for x,y,h in [
        (322,-495,17.8),(328,-493,16.9),(342,-495,13.9),
        (350,-495,15),(326,-501,14.),(332,-503,8.3),(340,-503,13.9),
        (349,-502,15),(359,-503,14),(352,-507,17),(343,-516,12.),
        (354,-517,18),(367,-531,14)
    ]:
        canopy(m,bases,limbs,leaf,x,y,h)
    for x,y,h in [
        (280,-495.6,8),(274,-507,9),(270,-513,10),(291,-500,6.7),
        (297,-504,7.6),(298,-500,10.5),(334,-494,12),(358,-494,13),
        (334,-509,10),(340,-508,13),(364,-516,12),
        (350,-524,13),(360,-525,13),(354,-532,11),
        (361,-540,13),(353,-545,8),(345,-546,7),(341,-547,6.6)
    ]:
        tree(m,bases,limbs,leaf,x,y,h)
    # 西坪核图01/04. High spreading canopy above the pale paving,
    # leaving the central lawn and the diagonal walk free of trunks.
    for x,y,h in [(293,-511.4,11.5),(301.7,-508.7,13.6),(300,-520,11.3),
                  (269,-506,11.2)]:
        broadleaf(m,bases,limbs,leaf,x,y,h)
    # The small tree north of this group is only about six units above
    # the paving in 西坪核图01, distinct from the tall southern canopy.
    tree(m,bases,limbs,leaf,301,-500,6.2)
    # The diagonal planting edge against the grass is distinct from the
    # linear line of two-wheelers. Do not place solid stems in the path.
    # This hedge is solid. Give it its own stream at the start of the
    # original 015 hedge mesh (14,887 complete draws and one half-word).
    # Changes to canopy detail must never move its collision boundary.
    m.rng=np.random.default_rng(15)
    m.rng.bit_generator.advance(14887)
    m.rng.integers(2**32,dtype=np.uint32)
    hedge=m.part("015-13 弧形绿篱和车位分隔",176,"wall")
    for i in range(22):
        t=i/21
        hedge.crown(333.9+19*t,-515.5-16*t,.52,1.1,1.06,.79,
                    ("517539","476430","567836"),6,4,.15)


def detail(m):
    parking(m)
    planters(m)
    planting(m)
