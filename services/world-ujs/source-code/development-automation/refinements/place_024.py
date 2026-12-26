"""体育馆西北水塘。平面来自池岸底图、池岸核图和过水核图。
体育实拍01和场馆补照02用于石岸、低篱、垂柳、廊架。年份差异见建模记录。
All heights and planting stations are estimates in the original campus frame.
"""
from math import sin, cos, pi, atan2, hypot, ceil
import numpy as np
from waterfront import POND, LEVEL, offset, segments, ribbon, water
from place_028 import tree

ANCHOR = (0., 0.)
YAW = 0.
FRAME = (416., -650., 5., 167.)
LOW, HIGH = .125, 1.085
LAUREL = ("476423", "53752d", "71952f", "5d8528")
BUSH = ("3a5d26", "496430", "416330", "547738")
WILLOW = ("668c38", "537c32", "77993d", "85a749")
STONE = ("997767", "a48473", "928171", "ab937d", "887469", "957f77")
RUN = [(348.,-630.4),(360.,-630.4),(363.7,-631.1),(365.8,-633.6),
       (366.35,-637.8),(367.9,-651.5),(371.9,-677.7),(373.1,-682.3),
       (375.4,-686.),(378.8,-688.),(382.,-688.9),(386.,-688.9),
       (398.7,-685.5),(411.,-683.3),(421.6,-683.3),(426.2,-682.3),
       (437.2,-674.9),(446.2,-668.9),(461.,-648.5),(477.,-616.),(487.,-603.2)]


def detail(m):
    m.replace(2)
    water(m,2,"01",POND,"塘面")
    shoreline(m)
    paths(m)
    gallery(m)
    landscape(m)


def shoreline(m):
    rng=m.rng
    rock=m.part("024-02 岸石和近水碎块",2)
    # Staggered courses of split boulders, buried below the free surface.
    # Profile widens below the waterline. Use unequal split planes so facets
    # carry light from the side as well as from above.
    for rank,ring in enumerate((POND,offset(POND,.46))):
        for i,(x,y,a,d) in enumerate(segments(ring,1.19 if not rank else .88,True)):
            if rank and rng.random()>.42:
                continue
            top=rng.uniform(.08,.66) if not rank else rng.uniform(-.33,.18)
            if i%13==0 and not rank:
                top+=.31
            along=.66*d if not rank else .51*d
            depth=rng.uniform(.5,.83) if not rank else .47
            dx,dy=cos(a),sin(a)
            tilt=rng.uniform(-.19,.19)
            co=[]
            for z,size in ((LEVEL-.47,1.06),(top-.24,1.),(top,.69)):
                for u,v in ((-1,-.66),(-.48,-1),(.72,-.97),(1,.18),(.54,1),(-.82,.83)):
                    tu=along*(u*size+rng.uniform(-.14,.14))
                    tv=depth*(v*size+rng.uniform(-.19,.19))
                    co.append((x+tu*dx-tv*dy,y+tu*dy+tv*dx,z+u*tilt+rng.uniform(-.065,.065)))
            f=[(j+k,j+(k+1)%6,j+(k+1)%6+6,j+k+6) for j in (0,6) for k in range(6)]
            colour=STONE[int(rng.integers(len(STONE)))]
            rock.mesh(co,f+[tuple(range(12,18))],
                      ["756354" if k<6 else colour for k in range(12)]+["b19b85" if i%3 else "a69386"])
    p=m.part("024-03 沿岸浅色碎石小路",2,"pave")
    stripe=m.part("024-04 小路包边和接缝",2)
    ribbon(p,offset(POND,-2.33),1.96,LOW,"c6b393",closed=True)
    for r in (1.41,3.26):
        ribbon(stripe,offset(POND,-r),.09,LOW+.015,"948574",.08,True)
    for x,y,a,d in segments(offset(POND,-2.33),1.48,True):
        stripe.block(x,y,LOW,.024,1.76,.006,"978574",a)


def grade(part,line,inner,outer,z0,z1,colour):
    """A strip with individually graded shoulders. Tops have +Z normals."""
    n=len(line)
    pts=[(x,y,z) for w,z in ((inner,z0),(outer,z1)) for x,y in offset(line,w,False)]
    part.mesh(pts,[(i,i+1,n+i+1,n+i) for i in range(n-1)],colour)


def flight(p,trim,x,y,angle,length=3.,width=2.88):
    # From lower path towards the running path. Keep the actual nose of each
    # tread in the pedestrian mask, including in front of the pergola.
    for i in range(6):
        top=LOW+(HIGH-LOW)*(i+1)/6
        d=length*(i+.5)/6
        cx,cy=x+d*cos(angle),y+d*sin(angle)
        p.block(cx,cy,-.08,length/6,width,top+.08,"d2c5b1" if i%2 else "ded5c3",angle)
        trim.block(cx-.45*length/6*cos(angle),cy-.45*length/6*sin(angle),
                   top,.046,width,.012,"a49986",angle)
        for side in (-1,1):
            trim.block(cx-side*width*.5*sin(angle),cy+side*width*.5*cos(angle),
                       -.1,length/6,.14,top+.185,"b8ac97",angle)


def paths(m):
    path=m.part("024-05 西南折返红步道",2,"pave")
    slope=m.part("024-06 缓坡与红步道两侧草坡",2,"pave")
    steps=m.part("024-07 南岸两道短阶和廊前石阶",2,"flight")
    kerb=m.part("024-08 石阶边缘与红道压条",2)
    # The elevated south run joins two stairs. The west and east approaches
    # grade down to the original ground without a jump or a floating ribbon.
    road=RUN[5:17]
    ribbon(path,road,3.2,HIGH,"af5642")
    for side in (-1,1):
        ribbon(kerb,offset(road,side*1.58,False),.13,HIGH+.012,"d4a083",HIGH-.09)
    # Cut a 2.8-unit opening through the outer shoulder for the south stair.
    for line in (road[:7]+[(388.,-688.365)],[(390.83,-687.607)]+road[7:]):
        grade(slope,line,-4.93,-1.6,.025,HIGH,"69853c")
    # Allow for the two stone stair openings on the north side of this berm.
    for line in (road[:5]+[(381.5,-688.78)],[(385.2,-688.9)]+road[6:9]+[(418.28,-683.3)],
                 [(422.02,-683.22)]+road[10:]):
        grade(slope,line,1.6,4.68,HIGH,.028,"85a94a")
    # Rectangular upper landings. Top and bottom meet different paving levels.
    for x,y in ((383.4,-684.46),(420.,-678.83)):
        path.block(x,y-3.7,-.18,3.45,1.5,HIGH+.18,"ad513e")
        steps.block(x,y+.5,-.12,2.88,1.0,LOW+.12,"c6b393")
        flight(steps,kerb,x,y,-pi/2)
    for route,up in ((RUN[:6],True),(RUN[16:],False)):
        levels=[.165]*len(route)
        levels[-1 if up else 0]=HIGH
        n=len(route)
        # Use the same corner normals on both sides of the high/low seam.
        start=0 if up else 16
        for a,b,top,low,rgb in ((-1.6,1.6,1.,1.,"ad5545"),
                                (-4.93,-1.6,0.,1.,"6e8b3e"),(1.6,4.68,1.,0.,"759445")):
            co=[]
            for side,ratio in ((a,top),(b,low)):
                q=offset(RUN,side,False)[start:start+n]
                q[-1 if up else 0]=offset(road,side,False)[0 if up else -1]
                co.extend((x,y,.018+(lev-.018)*ratio) for (x,y),lev in zip(q,levels))
            slope.mesh(co,[(i,i+1,n+i+1,n+i) for i in range(n-1)],rgb)
    # A third narrow staircase links the upper lane to the road on the south.
    a=atan2(3.4,12.7)
    for j in range(6):
        z=HIGH-(j+1)*.139
        depth=1.6+(j+.5)*.63
        steps.block(389.415+sin(a)*depth,-687.986-cos(a)*depth,
                    -.16,2.77,.63,z+.16,"d0c5b4",a)
    ribbon(path,[(390.8,-693.14),(394.4,-697.8)],2.67,.229,"baa990")
    ribbon(path,[(374.,-629.87),(368.,-632.6),(360.2,-631.6)],1.97,LOW,"b9a284")
    ribbon(path,[(411.2,-627.8),(428.,-619.3),(446.2,-616.8),(459.4,-619.2),
                 (477.6,-621.3)],1.45,.165,"b19977")
    # White path coming down from the north through the trees.
    ribbon(path,[(420.2,-635.),(423.,-625.9),(429.,-619.),(436.7,-613.)],
           2.47,.18,"d1c5ac")
    flight(steps,kerb,418.6,-648.,0.,4.7,2.2)


def gallery(m):
    # Both aerial strip and oblique photo support a bent, open arcade.
    # Do not infer a solid roof from the white band in the aerial mosaic.
    paving=m.part("024-09 东岸折线白色铺地",2,"pave")
    column=m.part("024-10 花架方柱与柱脚",2,"barrier")
    beam=m.part("024-11 白色透空花架",2)
    seam=m.part("024-12 斜方砖铺地压缝",2)
    # Left and right edges in plan. Each section is subdivided along its
    # own diagonals so joints finish exactly on the edge, even on the turns.
    rows=[(429.3,435.5,-670.),(426.5,436.4,-665.3),(424.7,434.3,-660.),
          (423.2,436.,-654.2),(422.9,431.1,-649.3),(423.2,429.9,-643.6),
          (423.7,431.7,-639.9),(424.3,429.4,-636.7),(425.2,428.7,-633.3)]
    for i,((w,e,y),(a,b,t)) in enumerate(zip(rows,rows[1:])):
        poly=[(w,y),(e,y),(b,t),(a,t)]
        paving.prism(poly,-.12,HIGH,"e0d8c6" if i%2 else "ded8ca")
        for angle in (.605,.605+pi/2):
            dx,dy=cos(angle),sin(angle)
            xy=np.array(poly)
            key=xy@np.array([-dy,dx])
            for j in range(ceil(key.min()/2.65),ceil(key.max()/2.65)):
                cut=j*2.65
                hits=[]
                for u,v,lo,hi in zip(xy,np.roll(xy,-1,0),key,np.roll(key,-1)):
                    if min(lo,hi)<=cut<max(lo,hi):
                        hits.append(u+(v-u)*(cut-lo)/(hi-lo))
                if len(hits)==2:
                    length=np.linalg.norm(hits[0]-hits[1])
                    if length>.07:
                        seam.block(*np.mean(hits,axis=0),HIGH,length,.069,.015,"a79884",angle)
    for x,y,dx,dy in ((430.,-668.,-3.2,7.9),(426.8,-660.1,-1.65,8.4),
                      (425.15,-651.7,.35,8.58),(425.5,-643.12,1.22,7.2)):
        length=hypot(dx,dy)
        c,s=dx/length,dy/length
        a=atan2(dy,dx)
        for k in (-1,1):
            for j in (.08,.55):
                cx=x+dx*j-s*1.31*k
                cy=y+dy*j+c*1.31*k
                column.block(cx,cy,HIGH,.48,.48,.25,"bdb5ab",a)
                column.block(cx,cy,HIGH+.25,.31,.31,2.95,"f0eeea",a)
            beam.block(x+dx*.5-s*k*1.31,y+dy*.5+c*k*1.31,HIGH+3.13,length+.22,.19,.24,"dadad6",a)
        for t in np.linspace(.02,.98,12):
            beam.block(x+dx*t,y+dy*t,HIGH+3.37,.16,3.58,.2,"ebe9e3",a)
    for k in (-1,1):
        cx,cy=426.72-s*k*1.31,-635.92+c*k*1.31
        column.block(cx,cy,HIGH,.48,.48,.25,"bdb5ab",a)
        column.block(cx,cy,HIGH+.25,.31,.31,2.95,"f0eeea",a)


def willow(m,stem,wood,leaves,x,y,h,r,lean):
    """Branch forks and tapered pendant sprays with irregular lengths."""
    rng=m.rng
    stem.beam((x,y,-.22),(x,y,1.24),.162,"e2ded1",5)
    p=(x+.48*cos(lean),y+.48*sin(lean),h*.51)
    wood.beam((x,y,1.24),p,.147,"514b3d",6)
    leaves.crown(*p[:2],h*.86,r*.66,r*.62,h*.19,WILLOW,7,5,.11)
    for i in range(7):
        a=i*2.399963+lean
        cx=p[0]+r*.49*cos(a)
        cy=p[1]+r*.49*sin(a)
        cz=h*rng.uniform(.69,.87)
        mid=(cx-.42*cos(a),cy-.42*sin(a),cz-.36)
        wood.beam(p,mid,.081,"574b39",5)
        wood.beam(mid,(cx,cy,cz),.054,"605544",4)
        leaves.crown(cx,cy,cz,r*.44,r*.43,h*.17,WILLOW,7,4,.14)
        for da in (-.67,-.23,.25,.63):
            b=a+da
            drop=cz-rng.uniform(.58,2.55)
            span=r*rng.uniform(.41,.67)
            co=[]
            for t,u,v in ((0.,0.,.23),(.19,.73,.41),(.45,1.,.34),(.79,1.02,.18),(1.,1.1,.026)):
                for j in range(3):
                    phi=b+2*pi*j/3
                    co.append((cx+cos(b)*span*u+v*cos(phi),cy+sin(b)*span*u+v*sin(phi),cz-drop*t))
            f=[(k+j,k+(j+1)%3,k+3+(j+1)%3,k+3+j) for k in range(0,12,3) for j in range(3)]
            leaves.mesh(co,f+[(14,13,12)],WILLOW[int(rng.integers(4))])


def landscape(m):
    hedge=m.part("024-13 岸边低篱和坡上灌木",2,"wall")
    bark=m.part("024-14 乔木树脚",284,"stem")
    wood=m.part("024-15 柳干和分叉枝",284)
    leaf=m.part("024-16 柳冠和下垂细枝",284)
    crowns=m.part("024-17 绿地乔木冠层",291)
    rng=m.rng
    # Keep the steps, seats, sidewalk, road crossings and shore walk open.
    for start,end in ((0,5),(8,12),(14,18),(19,22),(23,26),(27,29)):
        ring=offset(POND,-3.98)[start:end+1]
        for x,y,a,d in segments(ring,1.02):
            if abs(y+648)<1.63 and x>410 or x>418 and y<-676:
                continue
            hedge.crown(x,y,.368,.85,.79,rng.uniform(.54,.72),LAUREL,6,4,.09)
    for x,y,h,r,a in [(380.2,-684.87,7.5,3.3,1.65),(392.7,-679.6,7.1,3.27,1.45),
                      (406.3,-676.1,6.46,2.72,1.83),(416.7,-676.15,7.67,3.23,1.3),
                      (421.47,-667.1,8.14,3.1,2.94),(418.57,-658.54,8.81,3.34,3.13),
                      (416.62,-650.5,6.67,2.98,2.97),(416.55,-632.34,8.84,3.4,2.57),
                      (373.6,-673.2,8.25,3.79,1.57),(392.51,-628.18,7.81,3.15,2.93)]:
        willow(m,bark,wood,leaf,x,y,h,r,a)
    for x,y,h in [(366.,-663.,10.),(362.,-673.,9.),(364.,-685.,11.),(374.,-692.,11.),
                  (382.,-695.,7.7),(400.,-691.,6.7),(411.,-687.,8.6),(428.,-688.,7.1),
                  (443.,-681.,9.6),(448.,-675.,9.2),(443.,-665.,12.),(438.,-660.,10.),
                  (441.,-646.,9.),(438.,-651.,7.),(434.,-638.,11.),(436.,-632.,9.5),
                  (446.,-642.,10.),(431.,-627.,11.3),(422.,-622.,9.6),(414.,-625.,9.6),
                  (403.,-625.,8.7),(386.,-621.,9.1),(368.,-623.,8.),(360.,-620.,7.8)]:
        tree(m,bark,wood,crowns,x,y,h)
    for x,y in ((362.,-644.),(365.,-658.),(414.,-690.),(435.,-682.),(456.,-670.),
                (440.,-656.),(437.,-641.),(431.,-635.),(427.,-631.),(441.,-624.),
                (404.,-624.),(382.,-625.),(366.,-628.)):
        for j in range(7):
            t=2*pi*j/7
            hedge.crown(x+1.46*cos(t),y+1.46*sin(t),.48,1.67,1.47,1.34,BUSH,6,4,.23)
