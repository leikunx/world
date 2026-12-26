"""Bake a one-unit walking grid from extract.py's campus.bin + campus.json."""
import json, sys, math
import numpy as np
from pathlib import Path
from PIL import Image
src = Path(sys.argv[1])
from refine import load
from entrances import bake_steps
mesh,objects,_=load(src)
points=mesh['p']
N=1800
ground=np.full((N,N),-100.,dtype='f')
water=np.zeros_like(ground,dtype=bool)
water_z=ground.copy()
roads=np.zeros_like(water)
wall=np.zeros_like(water)
# Rasterize the elevated roadway before testing the parapet or any other
# obstacles against the ground. Keep ordinary road cuts elsewhere unchanged.
deck=np.full_like(ground,-100.)
crossings=np.full_like(ground,-100.)
pavement=np.full_like(ground,-100.)
terrace=np.full_like(ground,-100.)
flights=np.full_like(ground,-100.)
stems=np.zeros_like(water)
def over_bridge(x,y):
    # 006, Yudai River. Bridge rail endpoints in blend-v1 are (319,-605) to
    # (325,-650) and (341,-602) to (347,-648). Include the two approach ramps.
    return (y>=-681)&(y<=-571)&(np.abs(x-333.2+.135*(y+626))<=10.5)

lane_objects=[o for o in objects if o['name'].startswith(('路网 |','慢行 | 石板步道'))]
# The old drive and footpaths run over the river. Determine each new deck
# before the ground pass, then test obstructions relative to its upper face.
# Otherwise the road over a recessed bed would be classified as a wall.
spans=[o for o in objects if o.get("role")=="crossing"]
other=[o for o in objects if o.get("role")!="crossing"]
for index,obj in enumerate(lane_objects+spans+other):
    elevated=index<len(lane_objects)
    name=obj['name']
    role=obj.get("role")
    if role=="none":
        continue
    terrain=name.startswith('地形') or role=="ground"
    lake='水面与浅滩' in name or role=="water"
    road=name.startswith(('路网','慢行','一号门','三江楼','图书馆','二号门','梅园','三山楼与讲堂群'))
    if name.startswith(('简模','边界','字标','标识')): continue
    tri=points[obj['start']:obj['start']+obj['count']].reshape(-1,3,3)
    library_frame=name=='图书馆 | 大门框、架空檐廊与屋顶天窗'
    if library_frame:
        # Reserve the window piers, the narrow infill alongside the stairs
        # and the end posts even where a vertical face falls between samples.
        # The old solid fascia used to cover their footprint from above.
        iy,ix=np.mgrid[-243:-205,-461:-328]
        c,s=math.cos(math.radians(-10)),math.sin(math.radians(-10))
        offset=np.abs((ix+389)*c+(iy+193)*s+.373)
        depth=-(ix+389)*s+(iy+193)*c
        edge=(depth>=-35.58)&(depth< -29.95)&(offset<61.4)
        clear=(offset>20.8)&(offset<57.15)&(depth< -31.32)
        wall[iy+850,ix+900] |= edge & ~clear
    if library_frame or name=='图书馆 | 门廊格顶、扶手与广场导向带':
        # Ignore only the high steelwork over the open part of each wing.
        # Retain the back and side screens along the remaining elevations.
        c,s=math.cos(math.radians(-10)),math.sin(math.radians(-10))
        front=-(tri[:,:,0]+389)*s+(tri[:,:,1]+193)*c
        tri=tri[(tri[:,:,2].min(1)<29)|(front.min(1)>-31.32)|(front.max(1)>0)]
    if role=="stem":
        # The 011 and 017 lower stem meshes contain only white bases. Their
        # elevations vary across the hillside, so one global minimum would
        # silently discard most of them. Each capped cylinder has five sides
        # and sixteen triangles. Only the footing touches the walking grid.
        units=tri.reshape(-1,16*3,3)
        if np.any(np.ptp(units[:,:,2],axis=1)>1.82):
            raise ValueError("Recheck stem base geometry")
        for tree in units:
            foot=tree[tree[:,2]<tree[:,2].min()+.15]
            # Four hexagonal bases also divide into groups of 16 faces.
            # Verify each cylinder before any of its points reach the grid.
            base=np.unique(foot[:,:2],axis=0)
            if len(base)!=5 or len(np.unique(tree,axis=0))!=10 or np.ptp(tree[:,:2],axis=0).max()>1.:
                raise ValueError("Recheck five-sided trunk base in "+name)
            if name.startswith(("006-", "015-", "017-", "019-", "024-", "026-", "028-")):
                # A trunk can sit almost on a cell boundary.
                # Cover all cells intersected by its actual trunk footprint.
                center=base.mean(0)
                radius=np.linalg.norm(base-center,axis=1).max()
                cx,cy=np.rint(center).astype(int)
                for x in range(cx-1,cx+2):
                    for y in range(cy-1,cy+2):
                        gap=np.maximum(np.abs([x,y]-center)-.5,0)
                        if np.linalg.norm(gap)<=radius:
                            stems[y+850,x+900]=True
            else:
                x,y=np.rint(foot[:,:2].mean(0)).astype(int)
                stems[y+850,x+900]=True
        continue
    if role=="parked":
        # A cell centre can miss an entire scooter, particularly on a slope.
        # Test the projected body against each square it touches. The bounding
        # box covers X and Y. The remaining separating axes are edge normals.
        for face in tri[:,:,:2].astype(float):
            x0,y0=np.ceil(face.min(0)-.5).astype(int)
            x1,y1=np.floor(face.max(0)+.5).astype(int)
            if x0< -900 or x1>=900 or y0< -850 or y1>=950:
                raise ValueError("Vehicle outside campus")
            cells=np.mgrid[x0:x1+1,y0:y1+1].reshape(2,-1).T
            edges=np.roll(face,-1,axis=0)-face
            axes=edges[:,::-1]*[1,-1]
            margin=np.abs(axes).sum(1)*.5
            shape=face@axes.T
            centers=cells@axes.T
            hit=((centers>=shape.min(0)-margin)&(centers<=shape.max(0)+margin)).all(1)
            x,y=cells[hit].T
            wall[y+850,x+900]=True
        continue
    if role in ("barrier", "net"):
        # Project the lowest 22 cm of each Jingjiang frame so an overhead
        # crossbar never closes the mouth of a goal. The raked back net and
        # side braces need their whole projection at walking height. Keep the
        # tennis fence runs separate to retain the two east entrances.
        cap=tri[:,:,2].min()+.22 if role=="barrier" else math.inf
        for face in tri:
            if face[:,2].min()>cap:
                continue
            for p, q in zip(face, np.roll(face, 1, axis=0)):
                if max(p[2],q[2]) > cap:
                    continue
                distance=np.linalg.norm(q[:2]-p[:2])
                samples=np.linspace(p[:2],q[:2],max(2,math.ceil(distance*8)+1))
                for dx,dy in ((-.06,0),(.06,0),(0,-.06),(0,.06)):
                    x,y=np.rint(samples+[dx,dy]).astype(int).T
                    wall[y+850,x+900]=True
        continue
    if role=="post":
        # Thin poles are normally missed by centre sampling. Do not block
        # players under lamp arms which are well above the ground.
        base=tri.reshape(-1,3)
        base=base[base[:,2]<=base[:,2].min()+.4]
        x,y=np.rint(base[:,:2]).astype(int).T
        wall[y+850,x+900]=True
        continue
    if role in ("pave", "terrace", "flight", "crossing"):
        n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        tri=tri[n[:,2]>.93*np.linalg.norm(n,axis=1)]
    if elevated:
        # Only nearly horizontal upward-facing pavement can be a walking surface.
        normal=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        zone=tri.mean(axis=1)
        tri=tri[(normal[:,2]>.98*np.linalg.norm(normal,axis=1))&
                (np.abs(zone[:,0]-333)<35)&(np.abs(zone[:,1]+626)<85)]
    # Rasterize triangles in batches, using bounding-box area buckets.
    lo=np.ceil(tri.min(1)[:,:2]).astype(int)
    dims=np.floor(tri.max(1)[:,:2]).astype(int)-lo+1
    areas=dims.prod(1)
    for power in range(21):
        ids=np.where((areas>=2**power)&(areas<2**(power+1)))[0]
        for start in range(0,len(ids),max(1,500000>>power)):
            idx=ids[start:start+max(1,500000>>power)]
            ii=np.repeat(idx,areas[idx])
            offsets=np.arange(len(ii))-np.repeat(areas[idx].cumsum()-areas[idx],areas[idx])
            x,y=(lo[ii]+np.column_stack((offsets%dims[ii,0],offsets//dims[ii,0]))).T
            a,b,c=tri[ii].transpose(1,2,0)
            u,v=b-a,c-a
            det=u[0]*v[1]-u[1]*v[0]
            dx,dy=x-a[0],y-a[1]
            with np.errstate(divide='ignore',invalid='ignore'):
                s=(dx*v[1]-dy*v[0])/det
                t=(dy*u[0]-dx*u[1])/det
                mask=(s>=0)&(t>=0)&(s+t<=1)&(x>=-900)&(x<900)&(y>=-850)&(y<950)
            y,x=y[mask]+850,x[mask]+900
            z=a[2,mask]+s[mask]*u[2,mask]+t[mask]*v[2,mask]
            if elevated:
                valid=over_bridge(x-900,y-850)
                np.maximum.at(deck,(y[valid],x[valid]),z[valid])
            elif role=="pave":
                np.maximum.at(pavement,(y,x),z)
            elif role=="crossing":
                np.maximum.at(crossings,(y,x),z)
            elif role=="terrace":
                np.maximum.at(terrace,(y,x),z)
            elif role=="flight":
                np.maximum.at(flights,(y,x),z)
            elif role=="wall":
                wall[y,x]=True
            elif terrain:
                np.maximum.at(ground,(y,x),np.maximum(z,crossings[y,x]))
                valid=deck[y,x]>-5
                np.maximum.at(ground,(y[valid],x[valid]),deck[y[valid],x[valid]])
                roads[y[valid],x[valid]]=True
            elif lake:
                water[y,x]=True
                np.maximum.at(water_z,(y,x),z)
            else:
                delta=z-ground[y,x]
                if road:
                    ok=(delta>-.2)&(delta<.65)
                    roads[y[ok],x[ok]]=True
                    np.maximum.at(ground,(y[ok],x[ok]),z[ok])
                tall=(delta>.7)&(delta<100)
                wall[y[tall],x[tall]]=True
# A thin diagonal parapet may pass between integer sampling points. Cover
# all grid cells intersected by its centerline as well as the rasterized faces.
# Endpoints are the centers of the two end sections in the source mesh.
for p,q in [((319.27,-604.82),(325.45,-650.48)),((340.95,-601.88),(347.12,-647.55))]:
    xy=np.linspace(p,q,200)
    for dx in [-.36,.36]:
        xx,yy=np.rint(xy+[dx,0]).astype(int).T
        wall[yy+850,xx+900]=True
built=pavement>-5
if np.any(water&built):
    raise ValueError("Pavement conflicts with water")
ground[built]=np.maximum(ground[built],pavement[built])
roads[built]=True
# Only the actual upper deck can supersede water. Keep the bank, handrails
# and nearby trees solid. The river bed is always below this surface.
on_deck=crossings>-5
if on_deck.any():
    if np.any(on_deck & stems) or np.any(crossings[on_deck] <= water_z[on_deck]):
        raise ValueError("Blocked or submerged bridge")
    if np.any(ground[on_deck]<crossings[on_deck]-.001):
        raise ValueError("Missing terrain under a deck")
    roads[on_deck]=True
# The creek in the plum garden lies above the underlying terrain.
# Only the modeled approach faces and the new terrace carry pedestrians.
# Keep the planted islands, adjacent creek and the lip outside the walk.
active=terrace>-5
if active.any():
    if np.any((water|stems)&active):
        raise ValueError("Terrace overlaps a tree or a water cell")
    y,x=np.where(active)
    if np.any(np.hypot(x-900+324.16,y-850-265.65)>4.84):
        raise ValueError("Terrace outside the original landing")
    # Leave a dry margin along the southern drop. At the north end,
    # connect the last row of the circle to the four-unit-wide approach.
    inner=active.copy()
    inner[y,x]=(np.hypot(x-900+324.16,y-850-265.65)<4.42)|((y-850>=266)&(abs(x-900+324)<=2))
    wall[inner]=False
    ground[inner]=terrace[inner]
wall[stems]=True
steps=bake_steps(src,ground,water,wall,flights)
out=np.clip(np.round(ground*10)+30,1,254).astype('u1')
out[(ground< -5)|(water&~roads)|wall]=0
# Compress into a portable byte grid for the Bun build.
import gzip
dest=Path(sys.argv[2]) if len(sys.argv)>2 else Path(__file__).resolve().parents[2]/'models'
dest.mkdir(exist_ok=True)
(dest/'stairs.json').write_text(json.dumps(steps,separators=(',', ':'))+'\n',encoding='utf8',newline='\n')
water_bytes=np.where(water&~roads&~wall,np.clip(np.round(water_z*10)+30,1,254),0).astype('u1')
(dest/'water.bin.gz').write_bytes(gzip.compress(water_bytes.tobytes(),mtime=0))
print('water',np.count_nonzero(water_bytes))
(dest/'ground.bin.gz').write_bytes(gzip.compress(out.tobytes(),mtime=0))
debug=np.where(out==0,0,np.where(roads,255,115)).astype('u1')
Image.fromarray(debug[::-1]).crop((370,1150,620,1550)).resize((500,800)).save(src/'route.png')
print('valid',np.count_nonzero(out))
