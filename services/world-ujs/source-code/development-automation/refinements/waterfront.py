"""East campus shoreline construction in the campus master frame, north is +Y.

Shared by 024 (ornamental pond) and 028 (river and terrain). The 2026-12-26
campus map surveys constrain plan and topology. Heights, short connections
under trees, colours and road tie-ins are estimates, not survey elevations.
"""
from collections import Counter
from math import atan2, ceil, cos, hypot, sin, pi
import numpy as np

LEVEL = -.5076
# CCW. All shores use the same points for the cut, visible edge and water mask.
POND = [
    (373.6,-639.2), (374.6,-649.1), (375.7,-656.9), (376.9,-665.3),
    (378.2,-676.6), (379.1,-679.6), (381.2,-681.1), (383.6,-681.2),
    (389.4,-679.6), (396.9,-676.9), (404.1,-675.1), (413.4,-674.7),
    (418.2,-675.3), (420.9,-674.1), (421.5,-671.6), (420.7,-668.3),
    (418.3,-661.2), (416.7,-655.5), (415.3,-648.0), (415.0,-639.1),
    (415.7,-633.3), (415.2,-630.9), (413.1,-629.8), (410.2,-630.0),
    (400.1,-632.9), (392.4,-634.1), (382.9,-633.2), (378.5,-633.0),
    (375.6,-634.1), (374.1,-636.3)
]
# Keep the old 006 bridge and the road bridge on their existing axes. The
# water enters its new channel just below the carriageway, not at the pond.
# (Easting, northing, vertical half-width).
SPINE = [(326.,-624.7,7.21),(335.,-623.5,6.9),(346.,-617.6,6.3),
         (355.,-613.7,5.85),(371.,-608.8,5.34),(392.,-603.4,5.18),
         (416.,-597.3,5.13),(442.,-589.9,5.25),(466.,-582.8,4.65),
         (483.7,-578.1,4.35),(507.,-571.7,4.95),(525.,-568.3,5.07),
         (542.,-566.5,4.84),(566.,-566.3,4.92),(583.55,-566.4,4.93),
         (590.,-566.8,3.44)]
RIVER = ([(x,y-r) for x,y,r in SPINE]+[(591.7,-568.65),(591.6,-565.12)]+
         [(x,y+r) for x,y,r in reversed(SPINE)])
# The model does not resolve the junction under the trees. Retain the land
# strip between open water and the east end instead of inventing a passage.
EAST_POOL = [(606.8,-539.9),(610.,-542.4),(621.3,-543.1),(634.7,-542.2),
             (648.4,-540.9),(663.7,-541.3),(681.7,-543.3),(697.5,-545.4),
             (704.2,-544.9),(710.5,-541.6),(714.3,-536.2),(715.,-528.6),
             (714.6,-517.1),(712.4,-507.8),(706.2,-503.1),(698.5,-501.9),
             (681.,-502.3),(658.,-506.9),(638.,-514.9),(630.,-519.8),
             (624.,-525.3),(617.,-530.4),(611.1,-534.9),(607.7,-537.3)]
SHORES = (POND,RIVER,EAST_POOL)


def offset(line, width, closed=True):
    """Positive distances go left along a chain, inward on a CCW ring."""
    q=np.asarray(line,dtype=float)
    d=np.diff(np.vstack([q,q[0]]) if closed else q,axis=0)
    length=np.linalg.norm(d,axis=1)
    if np.any(length<.001):
        raise ValueError("Duplicate point in a shoreline or path")
    n=np.column_stack((-d[:,1],d[:,0]))/length[:,None]
    a,b=(np.roll(n,1,axis=0),n) if closed else (np.vstack([n[0],n]),np.vstack([n,n[-1]]))
    scale=1+(a*b).sum(1)
    if np.any(scale<.1):
        raise ValueError("Reversed path or excessive miter")
    inset=(a+b)/scale[:,None]
    return q+inset*width


def signed_distance(t, ring):
    """Vectorized distance to the polygon. Negative values lie in the pool."""
    p=np.atleast_2d(t).astype(float)
    x,y=p.T
    inside=np.zeros(len(x),bool)
    distance=np.full(len(x),np.inf)
    a,b=ring[-1]
    for c,d in ring:
        u,v=c-a,d-b
        if v:
            inside ^= ((b>y)!=(d>y)) & (x < a+(y-b)*u/v)
        along=np.clip(((x-a)*u+(y-b)*v)/(u*u+v*v),0.,1.)
        distance=np.minimum(distance,(x-a-along*u)**2+(y-b-along*v)**2)
        a,b=c,d
    return np.sqrt(distance)*np.where(inside,-1,1)


def segments(path, step, closed=False):
    for p,q in zip(path, list(path[1:])+([path[0]] if closed else [])):
        a,b=p
        dx,dy=q[0]-a,q[1]-b
        length=hypot(dx,dy)
        n=ceil(length/step)
        for i in range(n):
            t=(i+.5)/n
            yield a+t*dx,b+t*dy,atan2(dy,dx),length/n


def ribbon(p,path,width,top,rgb,bottom=-.11,closed=False):
    """Joined strip with individual walkable upper panels and a closed fascia."""
    a=offset(path,-width/2,closed)
    b=offset(path,width/2,closed)
    verts=[(x,y,z) for z in (bottom,top) for side in (a,b) for x,y in side]
    n=len(path)
    faces=[]
    for i in range(n if closed else n-1):
        j=(i+1)%n
        faces.extend([(2*n+i,2*n+j,3*n+j),(2*n+i,3*n+j,3*n+i),
                      (i,j,2*n+j,2*n+i),(n+j,n+i,3*n+i,3*n+j)])
    if not closed:
        faces.extend([(n,0,2*n,3*n),(n-1,2*n-1,4*n-1,3*n-1)])
    p.mesh(verts,faces,rgb)


def water(m,slot,number,ring,label):
    # Triangulate in Blender without a fan through the dry concave corners.
    from mathutils import Vector
    from mathutils.geometry import tessellate_polygon
    part=m.part(f"{m.pid}-{number} "+label,slot,"water")
    co=[Vector((x,y,LEVEL)) for x,y in ring]
    faces=tessellate_polygon([co])
    if len(faces)!=len(co)-2:
        raise ValueError("Invalid shoreline "+label)
    part.mesh([tuple(v) for v in co],faces,"3f695a")
    return part


def ground_patch(m):
    """Retriangulate only the footprint of the two old basins and the new ones.

    Copy every perimeter vertex to the same 210/252 grid as the base mesh.
    New hard breaklines tie the top and bottom of each bank to a single water
    polygon. Retain all other slopes, including the foot of the running track.
    """
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    src=m.campus_triangles(0)
    x,y,_=src.mean(1).T
    mask=(x>323)&(x<729)&(y>-697)&(y<-489)
    rows=src[mask].astype(float)
    edges=Counter(tuple(sorted((tuple(a),tuple(b)))) for f in rows
                  for a,b in zip(f,np.roll(f,1,axis=0)))
    seam=[k for k,v in edges.items() if v==1]
    boundary=set(p for e in seam for p in e)
    if len(seam)!=len(boundary) or len(boundary)!=346 or len(rows)!=16654:
        raise ValueError("The perimeter has changed")
    verts=[]; lines=[]
    outer={}
    for p in sorted(boundary):
        outer[p]=len(verts)
        verts.append(tuple(np.rint(np.array(p)*[210,210,252])/[210,210,252]))
    lines.extend((outer[p],outer[q]) for p,q in seam)
    # One margin below the waterline, one on dry land. Constrain the edge
    # at the exact elevation of the surface so player and mesh agree.
    for ring in SHORES:
        for width,z in ((-.74,-.035),(0.,LEVEL),(.59,-1.54)):
            start=len(verts)
            verts.extend((u,v,z) for u,v in offset(ring,width))
            lines.extend((start+i,start+(i+1)%len(ring)) for i in range(len(ring)))
    # Keep the old terrain samples on dry land. Retire only the depressed
    # beds which otherwise leave a trench below the new residential row.
    pts=np.array(sorted({tuple(p) for p in rows.reshape(-1,3)}-boundary))
    d=np.min([signed_distance(pts[:,:2],s) for s in SHORES],axis=0)
    for (x,y,z),gap in zip(pts,d):
        if gap<1.08:
            continue
        if x>325 and y < -609 and x<604:
            z=max(z,-.035)
        if 352<x<578 and -688<y<-563:
            z=min(z,.04)
        # Decimate the former dense bed after it has been filled.
        if z<-.03 and x>329 and gap>2.3 and int((x-y)*41)%3:
            continue
        verts.append((x,y,z))
    # The old bed has no vertices on the dry side of some straight sections.
    # Keep the grass and foundations from dipping under the new yards.
    for x in range(358,596,5):
        for y in range(-686,-623,5):
            if x<429 and y<-669 or x>=429:
                if min(signed_distance((x,y),s)[0] for s in SHORES)>2.:
                    verts.append((x,y,-.01))
    coord=[Vector(v[:2]) for v in verts]
    out,_,tri,orig,_,_=delaunay_2d_cdt(coord,lines,[],1,.0001,True)
    if any(len(v)!=1 for v in orig):
        raise ValueError("Shoreline or perimeter intersections detected")
    points=np.array([verts[v[0]] for v in orig])
    faces=np.array(tri)
    p=points[faces]
    area=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])[:,2]
    if (area<1.e-5).any():
        raise ValueError("Invalid uplift or degenerate ground triangles")
    structure=Counter(tuple(sorted((orig[a][0],orig[b][0]))) for f in tri
                      for a,b in zip(f,(f[1],f[2],f[0])))
    if ({e for e,n in structure.items() if n==1} != {tuple(sorted(e)) for e in lines[:len(seam)]}
            or any(structure[tuple(sorted(e))]!=2 for e in lines[len(seam):])):
        raise ValueError("Open terrain seam")
    m.omit_faces(0,mask)
    patch=m.part("028-01 两处河床与独立池塘边坡",0,"ground")
    colours=["526450" if z<LEVEL else "897550" if z<-.18 else "6f874a"
             for z in p[:,:,2].mean(1)]
    patch.mesh(points.tolist(),tri,colours)
    print("TERRAIN",len(seam),"seam vertices",len(tri),"triangles",flush=True)
