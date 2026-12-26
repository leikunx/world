"""Eastern library forecourt and the shallow terraces of the library inlet.

Use the library frame from place_002. A south-facing entrance, hard central
approach and east-side bank are visible on 馆前底图02 and 实拍014. The
turns in the wall and extent of the eastern paving follow 馆岸核图01–05
and 水湾核图01–04. All dimensions, grades and stall counts are estimates.
"""
from collections import Counter, defaultdict
from math import cos, sin, radians, pi
import numpy as np
from waterfront import offset, signed_distance, ribbon, segments

ANGLE = radians(-10)
ROT = np.array([[cos(ANGLE), sin(ANGLE)], [-sin(ANGLE), cos(ANGLE)]])
ORIGIN = np.array([-389., -193.])
WATER = 3.3464
WALK = 4.68

# 从东向西退入临水台地，再转向南侧木台。保留东岸的花丛与垂柳。
INLET = [(57.,-92.5),(53.9,-93.),(52.,-91.),(51.7,-87.),(54.4,-83.5),
         (60.3,-79.6),(65.2,-77.8),(66.8,-76.7),(66.8,-74.5),
         (60.2,-76.1),(54.7,-78.4),(52.2,-81.1),(47.3,-83.2),
         (47.6,-83.9),(43.3,-85.5),(36.8,-86.3),(36.8,-95.8),
         (38.,-98.6),(41.,-100.5)]
LIPS = [
    [(36.8,-67.2),(49.,-67.2),(56.3,-68.1),(60.,-69.3),(64.4,-71.4),(66.8,-72.3)],
    [(36.8,-72.7),(42.,-73.3),(47.4,-73.4),(52.1,-72.8),(56.1,-72.7),
     (61.9,-72.9),(66.8,-73.3)],
    [(36.8,-79.7),(43.,-79.8),(47.1,-79.4),(51.6,-77.8),(55.2,-76.4),
     (55.,-75.7),(59.3,-74.4),(63.,-74.1),(66.8,-73.9)],
    list(reversed(INLET[8:16])),
]


def world(xy):
    return np.asarray(xy) @ ROT + ORIGIN


def local(xy):
    return (np.asarray(xy)-ORIGIN) @ ROT.T


def triangles(boundary):
    """Triangulate a simple ring, checking winding and surface area."""
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    points=np.array(boundary, dtype=float)
    ids=tessellate_polygon([[Vector((x,y,0.)) for x,y in points]])
    if len(ids)!=len(points)-2:
        raise ValueError("Incomplete triangulation")
    p=points[ids]
    a,b=(p[:,1]-p[:,0]).T,(p[:,2]-p[:,0]).T
    areas=a[0]*b[1]-a[1]*b[0]
    x,y=points.T
    total=abs(x@np.roll(y,-1)-y@np.roll(x,-1))
    if (abs(areas)<1.e-5).any() or abs(abs(areas).sum()-total)>.0001:
        raise ValueError("Crossed or collapsed edge")
    return [tuple(face) if area>0 else tuple(reversed(face)) for face,area in zip(ids,areas)]


def extended_basin(m):
    """Reuse the six old rim edges to join the two top and bottom skins."""
    src=m.campus_triangles(7).astype(float)
    low,level=src[:,:,2].min(),src[:,:,2].max()
    edge=Counter(tuple(sorted((tuple(a[:2]),tuple(b[:2]))))
                 for face in src[(src[:,:,2]==level).all(1)]
                 for a,b in zip(face,np.roll(face,1,axis=0)))
    links=defaultdict(list)
    for (a,b),n in edge.items():
        if n==1:
            links[a].append(b)
            links[b].append(a)
    ring=[min(links)]
    while True:
        q=next(p for p in links[ring[-1]] if len(ring)==1 or p!=ring[-2])
        if q==ring[0]:
            break
        if q in ring:
            raise ValueError("Repeated point in the source shoreline")
        ring.append(q)
    if len(ring)!=269 or abs(level-WATER)>.0001 or not np.allclose(
            local([ring[85],ring[91]]),[(61.812,-90.323),(45.234,-102.729)],atol=.004):
        raise ValueError("Check the library bank")
    remove=np.array([len(set(map(tuple,f[:,:2])))==2 and
                     set(map(tuple,f[:,:2]))<=set(ring[85:92]) for f in src])
    if remove.sum()!=12:
        raise ValueError("Source edge changed")
    m.omit_faces(7,remove)
    m.retain(7,~remove)
    chain=np.vstack([ring[85],world(INLET),ring[91]])
    footprint=np.vstack([chain,ring[90:85:-1]])
    top=triangles(footprint)
    n=len(footprint)
    faces=top+[tuple(i+n for i in reversed(face)) for face in top]
    faces.extend((i+n,i+n+1,i+1,i) for i in range(len(chain)-1))
    vertices=[(x,y,z) for z in (level,low) for x,y in footprint]
    part=m.part("017-04 图书馆东南水湾",7,"water")
    part.mesh(vertices,faces,"264c4d")
    return np.vstack([ring[:86],world(INLET),ring[91:]]), chain


def grade(x,y):
    # The game's central waterway is one continuous plane above the
    # old forecourt. Join the existing stair and bank with two grades.
    # Keep the east-west path to the willows on the stair's lower datum.
    # A level strip between 22 and 28.4 lets all four wheels stand
    # on the same cross-section. Keep the transverse crossing below it.
    east=min(1.,max(0.,(x-10.5)/11.5))*.80+min(1.,max(0.,(x-28.4)/2.6))*.20
    rise=min(east,max(0.,(-y-45.)/17.))
    south=min(1.,max(0.,(y+108.5)/12.5))
    tie=min(1.,max(0.,(x-23.8)/17.4))
    return .545+(WALK-.545)*rise*south+3.16*tie*(1-south)


def ground(m,ring,chain):
    """Tie new shore breaklines to the exact original terrain perimeter."""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    src=m.campus_triangles(0)
    x,y=local(src.mean(1)[:,:2]).T
    mask=(x>12)&(x<78)&(y>-110)&(y<-37)
    rows=src[mask].astype(float)
    edges=Counter(tuple(sorted((tuple(p),tuple(q)))) for face in rows
                  for p,q in zip(face,np.roll(face,1,axis=0)))
    seam=[key for key,n in edges.items() if n==1]
    boundary=sorted({p for e in seam for p in e})
    if (len(rows),len(seam),len(boundary))!=(1223,119,119):
        raise ValueError("Check the original terrain seam")
    index={p:i for i,p in enumerate(boundary)}
    vertices=[tuple(np.rint(np.array(p)*[210,210,252])/[210,210,252]) for p in boundary]
    lines=[(index[p],index[q]) for p,q in seam]
    for shift,z in ((-.42,3.64),(0.,WATER),(.36,2.92)):
        start=len(vertices)
        for i,(x,y) in enumerate(offset(chain,shift,False)):
            # The stepped shelves meet the last lip, not the top of
            # the grassy bank. Keep the soil below the shallow pool bed.
            h=3.48 if shift<0 and 9<=i<=16 else z
            vertices.append((x,y,h))
        lines.extend((i,i+1) for i in range(start,len(vertices)-1))
    # The source corners either side of the old water seam remain dry.
    # Pin the bank here to prevent triangles from the new bed emerging
    # beneath the toe of the flower beds.
    for p in ((65.,-86.2),(68.,-84.7),(70.,-83.8),(73.,-82.7)):
        vertices.append((*world(p),3.66))
    # Pin existing lake-side vertices along the retained part of the rim.
    for p in local(ring[79:85]):
        vertices.append((*world(p),WATER))
    # Bridge the shallow change of grade below the southern end stones.
    for x,y,z in ((36.7,-98.1,3.81),(36.72,-99.2,3.77),(37.6,-99.1,3.58),
                  (67.,-86.45,3.13),(66.22,-85.94,3.44)):
        vertices.append((*world((x,y)),z))
    for x in (32.,34.,35.2):
        vertices.append((*world((x,-108.5)),grade(x,-108.5)-.052))
    # Retain the outer ground. Rebuild only the beds of the removed gardens,
    # the link to the embankment and the part of the old slope now underwater.
    pts=np.array(sorted({tuple(p) for p in rows.reshape(-1,3)}-set(boundary)))
    dist=signed_distance(pts[:,:2],ring)
    for (a,b,z),(x,y),d in zip(pts,local(pts[:,:2]),dist):
        if 16<x<71 and -105<y<-43:
            continue
        if 71<=x<75 and -99<y<-52:
            z=max(z,min(3.73,grade(x,y)-.13)-(x-71)*.37) if d>1.3 else z
        vertices.append((a,b,z))
    grid=np.array([(x,y) for x in np.arange(16.8,71.,2.5) for y in np.arange(-104.,-43.,2.5)])
    shelves=[*LIPS[0],*reversed(LIPS[-1])]
    for (x,y),(a,b),d,shelf in zip(grid,world(grid),signed_distance(world(grid),ring),
                                    signed_distance(grid,shelves)):
        if abs(d)<.79:
            continue
        if d<0:
            z=2.12
        elif x>51.1 and y<-76.5 or x>64 and y<-64:
            z=3.57+min(.26,.06*d)
        elif x>36.4 and y<-67:
            z=3.46
        else:
            z=grade(x,y)-(.67 if x<31 and -63<y<-44 else .22)
        if 65<x<71 and -87<y<-81 and d>0:
            z=3.58
        if 59<x<68 and -72<y<-65:
            z=max(z,4.58-.22*max(x-60.5,0.))
        if 34<x<37 and -102<y<-96:
            z=grade(x,y)-.05-.22*max(0.,x-35.)
        if 62<x<71 and y>-76:
            z=z*(71-x)/9+min(3.62,grade(x,y)-.26)*(x-62)/9
            if -67<y<-56:
                z=max(z,grade(x,y)-.15-.125*max(x-64.,0.))
            if -68<y<-56:
                z=max(z,grade(x,y)-.13-.275*max(0.,x-69.)-.17*max(0.,-y-63.))
            if y>-62:
                z=min(z,grade(x,y)-.10)
        if shelf<.83:
            z=min(z,3.44)
        vertices.append((a,b,z))
    xy=[Vector(p[:2]) for p in vertices]
    _,_,tri,ids,_,_=delaunay_2d_cdt(xy,lines,[],1,.0001,True)
    if any(len(row)!=1 for row in ids):
        raise ValueError("Intersecting terrain constraints")
    points=np.array([vertices[row[0]] for row in ids])
    f=points[tri]
    areas=np.cross(f[:,1]-f[:,0],f[:,2]-f[:,0])[:,2]
    edges=Counter(tuple(sorted((ids[a][0],ids[b][0]))) for t in tri
                  for a,b in zip(t,(t[1],t[2],t[0])))
    if ((areas<.00001).any() or {e for e,n in edges.items() if n==1}!=
            {tuple(sorted(e)) for e in lines[:len(seam)]} or
            any(edges[tuple(sorted(e))]!=2 for e in lines[len(seam):])):
        raise ValueError("Open ground seam or degenerate face")
    m.omit_faces(0,mask)
    floor=m.part("017-05 临水草坡与湾底",0,"ground")
    floor.mesh(points.tolist(),tri,["54644d" if z<3.32 else "74894e" for z in f[:,:,2].mean(1)])


def retire_gardens(m):
    # The two beds in the old eastern apron, two low plinths and three
    # lamps intersect the new raised walk. Replant the five verge trees
    # above it. Keep all trees on the continuous eastern shore.
    site=m.campus_triangles(173)
    if len(site)!=10896 or not np.allclose(local(site[372,0,:2]),[67.777,-39.227],atol=.004):
        raise ValueError("Unexpected original garden")
    m.cut(173,372,252)
    m.cut(173,768,36)
    m.cut(173,840,36)
    m.cut(173,5916,828)
    for slot in (286,287,289,290,291,293):
        trees=m.campus_triangles(slot).reshape(-1,34,3,3)
        x,y=local(trees[:,:6,:,:2].mean((1,2))).T
        omit=(x>38)&(x<55)&(y<-46)&(y>-104)
        omit |= (abs(x-28.39)<.02)&(y<-54)&(y>-106)
        if int(omit.sum())!={286:2,287:5,289:1,290:4,291:4,293:1}[slot]:
            raise ValueError("Unexpected garden planting stations")
        m.omit_faces(slot,np.repeat(omit,34))


def panel(part,l,r,b,t,color,lift=.046):
    """Paved rectangle with a vertex on each change of grade."""
    coords=[(l,b),(r,b),(r,t),(l,t)]
    p=[(*world((x,y)),grade(x,y)+lift) for x,y in coords]
    # Split across the high ridge of the two meeting slopes. Splitting
    # along the valley produces a steep diagonal and sinks the paving.
    split = [(0,1,3),(1,2,3)] if p[1][2]+p[3][2]>p[0][2]+p[2][2] else [(0,1,2),(0,2,3)]
    part.mesh(p,split,color)


def plaza(m):
    pave=m.part("017-06 临水坡道和横向广场",173,"pave")
    trim=m.part("017-07 东广场石板与车位线",173)
    # North of the rise keep a full-width level through route on the
    # same datum as the first library tread. East of the walkway, the
    # upper north landing and planted verge turn towards the water.
    xs=[10.5,12.5,14.,16.,18.,20.,22.,23.2,25.8,28.4,31.,32.,35.,36.8,42.,49.,55.,60.,65.]
    ys=[-108.5,-105.,-102.,-99.,-96.,-91.,-86.3,-81.,-76.,-71.,-67.2,
        -65.,-62.,-59.,-56.,-53.,-50.,-47.,-45.,-42.,-39.3]
    for l,r in zip(xs,xs[1:]):
        for b,t in zip(ys,ys[1:]):
            if (r>36.8 and b<-67.2) or (r>35 and b<-96):
                continue
            if r<=31 and b>=-45:
                continue
            if (r>49 and b<-65) or (r>60 and b<-62):
                continue
            foot=r>=32 and t<=-62
            tint="ac9481" if foot else "949492" if r>20 else "b8b6ac"
            panel(pave,l,r,b,t,tint)
            # A narrow edge band between panels, perpendicular to the axis.
            if t-b>.8:
                panel(trim,l,r,b,b+.092,"8b7865" if foot else "686966",.074)
    for x in (12.5,20.,28.4,31.,34.84,36.28,42.,49.,55.,60.):
        bottom=-105 if x<32 else -96 if x<36.8 else -62
        for b,t in zip(ys,ys[1:]):
            if b>=bottom and (x>=31 or t<=-45):
                panel(trim,x,x+.106,b,t,"685a52" if x>=31 and t<=-62 else "716e6a",.078)
    # The south end turns onto the grass before the open-water corner.
    panel(pave,35.,35.65,-98.5,-96.,"9f8e7b")
    # Extend the level part out to the lawn on the east. Seed the
    # northern edge at the lower datum and taper into the existing slope.
    for b,t in zip(ys,ys[1:]):
        if b>=-62:
            panel(pave,65.,68.9,b,t,"a7a39c")
            panel(trim,68.47,68.9,b,t,"877d70",.066)
    # Close all exposed pavement edges down to the soil. Keep the
    # vertical faces separate from the walkable top and its sampling.
    def edge(a,b):
        p=[(*world(pt),grade(*pt)+.046-d) for d in (0.,1.07) for pt in (a,b)]
        trim.mesh(p,[(0,2,3),(0,3,1)],"877d70")
    for b,t in zip(ys,ys[1:]):
        if b>=-62:
            edge((68.9,b),(68.9,t))
        if t<=-96:
            edge((35.,b),(35.,t))
    for l,r in zip(xs,xs[1:]):
        if r<=35:
            edge((l,-108.5),(r,-108.5))
        if l>=31:
            edge((r,-39.3),(l,-39.3))
    edge((68.9,-39.3),(65.,-39.3))
    edge((60.,-62.),(68.9,-62.))
    edge((60.,-65.),(60.,-62.))


def basin_details(m):
    # Three low folded lips below the straight timber landing. The
    # individual shelves are very shallow, with an olive-coloured bed.
    # They are enclosed by stone walls, separate from boatable water.
    lip=m.part("017-08 折线石岸与挡墙",7,"wall")
    wet=m.part("017-09 三级浅池石底和水草",7,"wall")
    slab=m.part("017-10 木平台与滨水步道",173,"pave")
    wood=m.part("017-11 防腐木铺板和压条",173)
    outline=m.part("017-12 浅池压边与分缝",7)
    for i,path in enumerate(LIPS):
        side=world(path)
        z=(WALK+.05,4.14,3.86,3.61)[i]
        ribbon(lip,side,.39 if i else .64,z,"a69886" if i else "91745d",2.65)
        ribbon(outline,side,.46 if i else .68,z+.081,"d7ceb7",z-.02)
        if not i:
            continue
        ring=world([*path,*reversed(LIPS[i-1])])
        faces=triangles(ring)
        top=z-.052
        wet.mesh([(x,y,top) for x,y in ring],faces,("615d3e","555737","464b35")[i-1])
    # On the west the footpath ends at a short boardwalk parallel to the
    # edge. All elevated drops have a solid stone coping, also at the ends.
    side=world([(35.7,-98.56),(36.69,-96.),(36.69,-86.3),(36.69,-67.15)])
    ribbon(lip,side,.61,WALK+.095,"beb19e",2.47)
    ribbon(outline,side,.68,WALK+.181,"ddd1b9",WALK+.08)
    # The low retaining wall separates the boardwalk from open water.
    # Give the solid core enough width for the same one-unit collision
    # grid as the rest of the campus. End stones step into the south bank.
    ribbon(lip,world([(35.6,-98.4),(36.25,-96.),(36.25,-86.1)]),
           1.13,WALK+.095,"b3a58d",2.93)
    ribbon(lip,world([(49.,-67.4),(56.2,-68.05),(60.4,-69.35)]),
           2.,WALK+.076,"ae9a80",2.82)
    # Narrow paved return between the timber platform and the bent wall.
    for a,b in zip(LIPS[0][1:],LIPS[0][2:]):
        (x1,y1),(x2,y2)=a,b
        u,v=min(x2,61.4),min(x1,61.4)
        if u<=v:
            continue
        south=y1+(y2-y1)*(u-v)/(x2-x1)
        slab.mesh([(*world(pt),WALK+.027) for pt in
                   ((v,y1+.14),(u,south+.14),(u,-64.96),(v,-64.96))],
                  [(0,1,2),(0,2,3)],"ab9077")
    for y,x in ((-69.7,62.6),(-68.6,62.8),(-67.5,63.0)):
        hedge_top=WALK+.04
        lip.block(*world((x,y)),3.19,2.67,1.19,hedge_top-3.19,"8c785d",ANGLE)
        for j in (-.79,.04,.92):
            outline.crown(*world((x+j,y)),hedge_top+.19,.88,.81,.68,
                          ("384f2d","486634","647337","586335"),6,4,.24)
    for x,y,length,width,a in [(34.26,-91.,9.91,3.,pi/2),(51.33,-65.64,18.62,2.68,0)]:
        u,v=world((x,y))
        slab.block(u,v,3.17,length,width,1.619,"745443",ANGLE+a)
        count=round(length/.212)
        for j in range(count):
            d=length*((j+.5)/count-.5)
            xy=world((x+d*cos(a),y+d*sin(a)))
            tint=("ac8061","b2876a","987459","b28970")[j%4]
            wood.block(*xy,4.786,length/count-.016,width,.037,tint,ANGLE+a)
        for f in (-1,1):
            xy=world((x+sin(a)*width*.468*f,y-cos(a)*width*.468*f))
            wood.block(*xy,4.819,length,.071,.022,"78543b",ANGLE+a)
    # Weathered edge blocks and small tufts on the three shelves.
    for i,path in enumerate(LIPS[1:]):
        z=(4.14,3.86,3.61)[i]
        for j,(x,y,a,_) in enumerate(segments(world(path),1.18)):
            outline.block(x,y,z+.075,.019,.449,.008,"8e8a7d",a)
            if (j+2*i)%4==0 and x< -340:
                for k in range(4):
                    tip=(x-.61*sin(a)+.17*cos(1.43*k),y+.61*cos(a)+.17*sin(1.43*k))
                    outline.crown(*tip,z-.033,.29,.26,.116,
                                  ("869347","797c42","887d3f","70743e"),5,3,.26)

    # Small patches in the middle and upper shelves, as in 馆岸核图.
    # Use a separate stream so that changes here leave the tree crowns intact.
    rng=np.random.default_rng(1709)
    for cx,cy,z,rx,ry in ((42.,-70.8,4.088,1.2,1.1),(53.,-71.,4.088,1.5,.76),
                          (48.,-76.6,3.808,1.84,1.5),(44.,-76.,3.808,.98,.72),
                          (42.,-81.3,3.558,1.22,.77)):
        for j in range(18):
            a=j*2.4
            t=rng.uniform(.24,1.)
            q=world((cx+rx*t*cos(a),cy+ry*t*sin(a)))
            rad=rng.uniform(.12,.41)
            pts=[(q[0]+rad*cos(a+k*pi/3),q[1]+rad*.73*sin(a+k*pi/3),
                  z+.012+.019*sin(a+k)) for k in range(6)]
            outline.mesh(pts+[(q[0],q[1],z+.026)],
                         [(k,(k+1)%6,6) for k in range(6)],
                         ("7e8036","8d8137","636536","75783c","938735")[j%5])


def parking(m):
    from place_015 import car, scooter, PAINT
    bodies=m.part("017-13 馆前停车带与车身",173,"parked")
    trim=m.part("017-14 车轮车窗与车位线",173)
    mopeds=m.part("017-15 岸边两轮车与停车架",173,"parked")
    bikes=m.part("017-16 鞍座和车把",173)
    hedge=m.part("017-17 临水树池与矮篱",173,"wall")
    stems=m.part("017-18 步道沿线树基与灯柱",291,"stem")
    upper=m.part("017-19 分枝挑杆和灯头",291)
    leaves=m.part("017-20 球形树冠和东坡灌木",291)
    # Flat stalls between the cross slope and the bank. Leave gaps
    # opposite the timber landing and the southern end of the walk.
    for i in range(13):
        y=-63.9-i*2.57
        panel(trim,22.2,28.2,y+1.24,y+1.32,"e8e2d5",.085)
        if i not in (3,8):
            car(bodies,trim,*world((25.35,y)),grade(25.35,y)+.036,
                ANGLE+(pi if i%4 else 0),PAINT[(i*5+3)%7])
    panel(trim,22.2,28.2,-96.07,-95.99,"e8e2d5",.085)
    # Across the sloping northern end the long axes are on the slope.
    # Pitch each rigid body and both axles together with the pavement.
    def on_grade(parts,x,y,build):
        starts=[len(p.vertices) for p in parts]
        center=world((x,y))
        # Account for the flat at the base of each seven-sided tire.
        h=grade(x,y)+.037
        build(*center,h)
        tilt=-np.arctan((WALK-.545)/17.)
        for obj,start in zip(parts,starts):
            pts=np.array(obj.vertices[start:])
            xy=(pts[:,:2]-center)@ROT.T
            z=pts[:,2]-h
            pts[:,2]=h+z*cos(tilt)+xy[:,1]*sin(tilt)
            xy[:,1]=xy[:,1]*cos(tilt)-z*sin(tilt)
            pts[:,:2]=xy@ROT+center
            obj.vertices[start:]=pts.tolist()

    for i in range(11):
        x=32.6+i*2.71
        for low,high in ((-50.,-47.),(-47.,-45.)):
            panel(trim,x-1.39,x-1.31,low,high,"eee8de",.078)
        if i not in (3,6,7):
            on_grade((bodies,trim),x,-47.59,lambda u,v,z:
                     car(bodies,trim,u,v,z,ANGLE+pi/2,PAINT[(i+2)%7]))
    for k in range(3):
        x=37.94+4.49*k
        for i in range(9):
            y=-53.-i*1.01
            on_grade((mopeds,bikes),x,y,lambda u,v,z:
                     scooter(mopeds,bikes,u,v,z,ANGLE+pi+.048*sin(i),
                             ("46565d","373940","9a3641","b4c0ca","e0dcd4")[(i+k)%5]))
        for y in (-60.,-57.,-54.):
            panel(mopeds,x+.78,x+1.12,y-1.5,y+1.5,"a3998c",.15)
    # The planting strip separates the line of cars from the waterfront.
    # Stagger the five small trees and three lamps along the same verge.
    for j in range(32):
        if j in (8,9,23):
            continue
        y=-62.6-j*1.075
        x=29.95
        u,v=world((x,y))
        hedge.crown(u,v,grade(x,y)+.454,.97,1.,.625,
                    ("3f5833","52652e","5e7839","49703c"),6,4,.19)
    for j,(x,y) in enumerate([(30.,-56.),(30.,-68.2),(30.,-80.2),
                              (30.,-92.3),(30.,-104.3),(39.7,-63.5),
                              (44.8,-63.4),(56.1,-63.2),(58.5,-62.9)]):
        h=grade(x,y)+.05
        u,v=world((x,y))
        stems.beam((u,v,h-.27),(u,v,h+1.15),.167,"e5dfcb",5)
        top=3.87+.73*sin(j*3.56)
        upper.beam((u,v,h+1.15),(u,v,h+top),.139,"62523f",6)
        for k in range(6):
            a=k*2.4+j
            end=(u+1.08*cos(a),v+1.08*sin(a),h+top+.73*sin(1.55*k))
            upper.beam((u,v,h+1.71),end,.086,"68543c",4)
            leaves.crown(*end,1.52,1.35,1.49,("485f31","4f732e","5e773e","678040"),6,4,.2)
        leaves.crown(u,v,h+top+.8,1.62,1.53,1.38,("5a782e","617f35","72903c"),7,4,.18)
    for y in (-60.87,-78.6,-96.4):
        h=grade(29.25,y)+.05
        x,y0=world((29.25,y))
        stems.beam((x,y0,h-.17),(x,y0,h+1.19),.148,"606771",5)
        upper.beam((x,y0,h+1.19),(x,y0,h+6.74),.112,"5c6162",6)
        for sign in (-1,1):
            tx,ty=world((29.25+sign*.89,y))
            upper.beam((x,y0,h+6.),(tx,ty,h+6.51),.083,"4e5255",5)
            upper.beam((tx,ty,h+6.51),(tx,ty,h+7.14),.287,"f0e9cb",6)
            upper.beam((tx,ty,h+7.14),(tx,ty,h+7.26),.324,"505055",6)


def detail(m):
    ring,chain=extended_basin(m)
    ground(m,ring,chain)
    retire_gardens(m)
    plaza(m)
    basin_details(m)
    parking(m)
