"""玉带河东段. Check 东段底图甲乙, 东段核图甲丙 and 过水核图甲乙丙.
The two pools are not connected across land. The original 006 deck is kept.
"""
from math import atan2, cos, sin, pi
import numpy as np
from waterfront import RIVER, EAST_POOL, SPINE, offset, ribbon, segments, signed_distance, water, ground_patch

ANCHOR=(0.,0.)
YAW=0.
FRAME=(503.,-594.,5.,485.)


def detail(m):
    m.replace(11)
    ground_patch(m)
    # Join the western Yudai reach below the original 006 carriageway.
    tail=[(286.17,-618.04),(287.1,-620.2),(288.71,-621.81),(294.47,-623.89)]
    west=tail+[(326.,-631.91),(326.,-617.49),(315.8,-615.8),(293.37,-610.41),
               (290.32,-610.57),(289.78,-611.73),(293.17,-613.8),(297.28,-615.23)]
    water(m,11,"02",west,"玉带河桥西接水面")
    water(m,11,"03",RIVER,"北侧河面")
    water(m,11,"04",EAST_POOL,"球场以北水面")
    bridges(m)
    riverbanks(m)
    housing_paths(m)
    planting(m)


def guard(rails, trim, x, y, angle, span, level):
    """Open panels with grounded posts. A continuous curb is the blocker."""
    ux,uy=cos(angle),sin(angle)
    rails.block(x,y,level,span,.23,.21,"827c74",angle)
    bays=max(2,round(span/1.93))
    for j in range(bays+1):
        t=span*(j/bays-.5)
        cx=x+ux*t
        cy=y+uy*t
        trim.block(cx,cy,level+.18,.22,.22,.86,"d6d0c4",angle)
        trim.block(cx,cy,level+1.04,.28,.29,.095,"b8b5b1",angle)
    for z in (.39,.89):
        trim.block(x,y,level+z,span,.105,.13,"b3ada0",angle)
    for j in range(bays):
        for i in range(1,6):
            t=span*((j+i/6)/bays-.5)
            trim.block(x+ux*t,y+uy*t,level+.51,.055,.047,.39,"878378",angle)


def bridges(m):
    deck=m.part("028-05 浅色步桥与两侧引道",193,"crossing")
    east=m.part("028-06 车道桥和两侧步道",192,"crossing")
    base=m.part("028-07 桥台及边梁",11)
    rails=m.part("028-08 护栏底座",193,"barrier")
    trim=m.part("028-09 栏板与过街线",193)
    # The narrow crossing lines up with a path running between the red loop
    # and the athletics ground. Its yaw is set from two ends, not one pixel.
    for x,y,dx,dy,width,span,z in [(483.5,-578.,-1.,7.,3.83,14.8,.38),
                                   (349.22,-617.7,-.136,1.,4.1,18.4,.505),
                                   (583.51,-566.4,-.053,1.,13.4,15.18,.24)]:
        a=atan2(dy,dx)
        station=east if x>550 else deck
        road=x>550
        station.block(x,y,z-.44,span,width,.44,"737475" if road else "c2bbad",a)
        base.block(x,y,z-.52,span,width-.18,.12,"615e58",a)
        if road:
            for j in range(9):
                trim.block(x+(j-4)*.79-.41,-557.63,.185,.36,3.35,.015,"e9e4ca",a-pi/2)
            for j in (-1,0,1):
                trim.block(x+cos(a)*4.8*j,y+sin(a)*4.8*j,z,2.33,.1,.014,"e3e2d7",a)
        for k in (-1,1):
            edge=(width/2-.18)*k
            if road:
                delta=k*(width/2-1.48)
                station.block(x-sin(a)*delta,y+cos(a)*delta,z,span,2.96,.105,"b5afa7",a)
            guard(rails,trim,x-sin(a)*edge,y+cos(a)*edge,a,span,z+(.105 if road else 0))
            t=(span*.5-.34)*k
            base.block(x+cos(a)*t,y+sin(a)*t,-1.28,.69,width,1.19,"787269",a)
        if not road:
            for i in range(1,round(span)):
                t=span*(i/round(span)-.5)
                trim.block(x+cos(a)*t,y+sin(a)*t,z,.032,width-.58,.007,"8c8981",a)
    # Do not disturb the continuous pavement and parapets of 006.
    ribbon(deck,[(487.2,-605.),(484.42,-584.45)],3.5,.168,"c8bdab")
    ribbon(deck,[(482.54,-571.25),(479.4,-549.36)],3.5,.17,"c8bdab")
    ribbon(deck,[(352.24,-639.9),(350.34,-625.81)],3.6,.46,"b9b4a9")


def riverbanks(m):
    banks=m.part("028-10 水道石砌挡岸",11)
    sides=m.part("028-11 护岸顶石",11)
    path=m.part("028-12 树下河岸小径",193,"pave")
    # Distances to the original road are checked before placement. The
    # outlet behind the trees east of the road is an unresolved blind spot.
    for sign in (1,-1):
        for line in [[(x,y+sign*r) for x,y,r in SPINE[3:9]]+[(480.,-579.1+sign*4.4)],
                     [(487.1,-577.2+sign*4.43)]+[(x,y+sign*r) for x,y,r in SPINE[10:14]]+
                     [(575.,-566.34+sign*4.93)]]:
            for i,(x,y,a,l) in enumerate(segments(line,2.52)):
                banks.block(x,y,-1.07,l+.056,.5,1.13,("827a67","817768","787163","878070")[i%4],a)
                sides.block(x,y,.065,l-.014,.63,.095,"b0a58e",a)
            if sign==1:
                # The retained stone seat at x=533 sits north of this bank.
                ribbon(path,offset(line,1.69,False),1.57,.145,"b2a590")
    for i,(x,y,a,l) in enumerate(segments(EAST_POOL,3.2,True)):
        banks.block(x,y,-.87,l+.084,.55,1.07,"878072" if i%4 else "938573",a)
        sides.block(x,y,.2,l-.025,.7,.126,"a69985",a)
    # Shallow north-side walkway. Keep the separate eastern inlet unclaimed.
    ribbon(path,offset(EAST_POOL[11:20],-2.54,False),2.84,.32,"bbb3a5")


def housing_paths(m):
    path=m.part("028-13 楼间通路与停车坪",193,"pave")
    detail=m.part("028-14 车位边线和地坪分缝",193)
    # The old three spurs terminated inside the original blocks. Remove the
    # buried paths and curbs but retain the existing north/south carriageway.
    for slot in (193,194):
        t=m.campus_triangles(slot)
        x,y,_=t.mean(1).T
        stop=np.where(y>-615,564.,np.where(y>-647,563.6,567.2))
        mask=(x>520)&(x<stop)&(y>-671)&(y<-598)
        m.omit_faces(slot,mask)
    for start,end in [((488.,-621.5),(565.8,-610.5)),((491.9,-650.7),(565.,-640.4)),
                      ((495.6,-681.),(570.,-670.55)),((488.,-601.),(498.,-691.))]:
        ribbon(path,[start,end],3.2,.148,"b0aa9b")
    path.block(516.6,-589.8,-.09,51.2,16.77,.231,"a8a497",.13963)
    for i in range(16):
        x=3.02*i-22.65
        for k in (-1,1):
            y=k*5.44
            detail.block(516.6+cos(.13963)*x-sin(.13963)*y,-589.8+sin(.13963)*x+cos(.13963)*y,
                         .142,.102,4.87,.011,"edeada",.13963)
    # Setback below the low annex keeps cars and pedestrians on dry land.
    ribbon(path,[(539.,-586.8),(557.,-584.5),(578.6,-584.5)],3.5,.157,"8c887d")
    ribbon(path,[(482.,-600.3),(497.,-598.1),(505.,-596.1)],2.6,.16,"c4baaa")


def planting(m):
    """Preserve trees outside the changed ground. Replace the two obsolete
    lines of river willows, plants in housing and trees growing on the decks.
    The new gallery, bank shrubs and willows belong to the pond model.
    """
    for slot in range(282,296):
        trees=m.campus_triangles(slot).reshape(-1,34,3,3)
        pts=trees[:,:6,:,:2].mean((1,2))
        x,y=pts.T
        planting_strip=(x>351)&(x<496)&(y>-690)&(y<-563)
        yards=(x>=496)&(x<574)&(y>-685)&(y<-573)
        on_deck=((np.abs(x-349.22+.136*(y+617.7))<3.55)&(y>-642)&(y<-599))
        drive=(x>575.4)&(x<592)&(y>-588)&(y<-557)
        old_thalweg=(x>483)&(x<593)&(y<-655)&(y>-685)&np.isin(slot,[284,285])
        new_water=(signed_distance(pts,RIVER)<.96)|(signed_distance(pts,EAST_POOL)<1.02)
        # Main bridge 006 and the retained approach alleys have their own trees.
        mask=planting_strip|yards|on_deck|drive|old_thalweg|new_water
        m.omit_faces(slot,np.repeat(mask,34))
    bark=m.part("028-15 水道与院落树基",291,"stem")
    wood=m.part("028-16 树干和斜枝",291)
    leaves=m.part("028-17 常绿与秋色乔木",291)
    for x,y in [(356,-601),(363,-598),(370,-597),(379,-593),(385,-591),(393,-590),
                (402,-587),(409,-584),(415,-584),(423,-583),(430,-580),(436,-580),
                (442,-576),(451,-576),(457,-572),(464,-570),(472,-568),(493,-563),
                (503,-562),(514,-559),(521,-557),(546,-559),(560,-557),
                (565,-575),(573,-577),(512,-580),(502,-581),(496,-582),
                (492,-610),(493,-616),(495,-625),(497,-638),(501,-652),(501,-666),
                (503,-672),(514,-681),(524,-680),(542,-677),(558,-675),
                (514,-650),(520,-649),(541,-646.5),(554,-644.5),
                (510,-621),(524,-619),(532,-618),(551,-615),
                (433,-599),(440,-602),(448,-598),(461,-595),(467,-594),
                (448,-620),(461,-615),(468,-608),(478,-605),
                (456,-634),(464,-622),(480,-622),(476,-632),(472,-639),(456,-646),
                (483,-645),(476,-650),(466,-659),(457,-663),(490,-658),(485,-673),
                (464,-679),(494,-687),(568,-651),(571,-593),(575,-597),
                (600,-549),(618,-548),(629,-550),(647,-547),(660,-549),
                (671,-549),(684,-552),(699,-551),(709,-550),(718,-542)]:
        tree(m,bark,wood,leaves,x,y,m.rng.uniform(7.1,12.6))


def tree(m,bark,wood,leaves,x,y,h):
    """Stratified primary limbs with one bent terminal shoot per branch."""
    rng=m.rng
    phase=rng.uniform(-pi,pi)
    trunk=(x+.13*cos(phase),y+.13*sin(phase),h*.42)
    bark.beam((x,y,-.32),(x,y,1.31),h*.021,"b5b2a0",5)
    wood.beam((x,y,1.31),trunk,h*.017,"594942",5)
    foliage=(("38542d","496537","55763d","426833"),
             ("48613e","3d592d","54713a","344e31"),
             ("898a3a","939341","aa993f","8a8931"),
             ("45602b","5d7c40","6e8245","5a7936"))
    rgb=foliage[int(rng.integers(len(foliage)))]
    for j in range(5):
        theta=phase+j*2.39996+rng.uniform(-.23,.23)
        radius=h*(.17-.024*j)
        limb=(trunk[0]+radius*.73*cos(theta),trunk[1]+radius*.73*sin(theta),
              h*(.51+j*.047))
        tip=(trunk[0]+radius*cos(theta+.16),trunk[1]+radius*sin(theta+.16),
             h*(.593+j*.064))
        wood.beam(trunk,limb,h*.009,"544538",4)
        wood.beam(limb,tip,h*.005,"6d5940",4)
        leaves.crown(*tip,h*.20,h*.185,h*(.19 if j!=4 else .16),rgb,6,4,.22)
