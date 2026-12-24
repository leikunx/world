"""Bake a one-unit walking grid from extract.py's campus.bin + campus.json."""
import json, sys, math
import numpy as np
from pathlib import Path
from PIL import Image
src = Path(sys.argv[1])
objects=json.loads((src/'campus.json').read_bytes())
points=np.memmap(src/'campus.bin',dtype='f',mode='r').reshape(-1,4)[:,:3]
N=1800
ground=np.full((N,N),-100.,dtype='f')
water=np.zeros_like(ground,dtype=bool)
water_z=ground.copy()
roads=np.zeros_like(water)
wall=np.zeros_like(water)
for obj in objects:
    name=obj['name']
    terrain=name.startswith('地形')
    lake='水面与浅滩' in name
    road=name.startswith(('路网','慢行','一号门','三江楼','图书馆','二号门','梅园','三山楼与讲堂群'))
    if name.startswith(('简模','边界','字标','标识')): continue
    tri=points[obj['start']:obj['start']+obj['count']].reshape(-1,3,3)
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
            if terrain: np.maximum.at(ground,(y,x),z)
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
out=np.clip(np.round(ground*10)+30,1,254).astype('u1')
out[(ground< -5)|(water&~roads)|wall]=0
# Compress into a portable byte grid for the Bun build.
import gzip
dest=Path(__file__).resolve().parents[2]/'models'
dest.mkdir(exist_ok=True)
water_bytes=np.where(water&~roads&~wall,np.clip(np.round(water_z*10)+30,1,254),0).astype('u1')
(dest/'water.bin.gz').write_bytes(gzip.compress(water_bytes.tobytes(),mtime=0))
print('water',np.count_nonzero(water_bytes))
(dest/'ground.bin.gz').write_bytes(gzip.compress(out.tobytes(),mtime=0))
debug=np.where(out==0,0,np.where(roads,255,115)).astype('u1')
Image.fromarray(debug[::-1]).crop((370,1150,620,1550)).resize((500,800)).save(src/'route.png')
print('valid',np.count_nonzero(out))
