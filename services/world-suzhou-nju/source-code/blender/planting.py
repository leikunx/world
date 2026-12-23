"""Bake cutouts from the original high-detail nursery for crossed tree crowns.

Tree and bush centres, width, orientation, height and autumn colours come
from the Blender instance fields. The projection includes the actual limbs.
"""
import gzip
import io
import struct
import cv2
import numpy as np
from PIL import Image
from source import CACHE, COLOR, NAMES, OBJECTS, OUT, flora, read
from raster import draw

species = ["broad.0","canopy.3","maple.2","ginkgo.1","pine.1","fir.0","willow.1","cherry.2",
           "camphor.2","rubrum.1","acer.3","cypress.0","bush.1","ball.0","reed.0","clump.1"]
keys = [s.split(".")[0] for s in species]
W,H = 200,256
atlas = np.zeros((4*H,4*W,4), dtype="u1")
# Each baked sprite has a small transparent gutter to protect mipmaps.
for n, kind in enumerate(species):
    depth = np.full((H*2,W*2), -20, dtype="f")
    ids = np.zeros_like(depth,dtype="u2")
    pool = [o for o in OBJECTS if o[0]==98 and o[2].split()[0] == kind]
    assert pool,kind
    for o in pool:
        p,t,m=read(o)
        v=p[:,[0,2,1]]*np.array([W*.8,-H*1.84,-1],"f")+np.array([W,H*1.89,0],"f")
        draw(v,t,depth,ids,m[0]+1)
    bark = np.array(["bark" in k for k in NAMES])[ids.astype(int)-1]
    valid=ids>0
    assert valid.sum() > 300,kind
    # Bake depth variation and sky exposure with a separate bark mask.
    light=np.where(valid,depth,0)
    y,x=np.mgrid[0:H*2,0:W*2]
    lum=np.clip(.61+.31*light+.42*(1-y/(2*H))-.13*(x/W-1),.34,1.17)
    lum+=np.clip((light-cv2.GaussianBlur(light,(0,0),3))*.7,-.19,.19)
    rgba=np.zeros((*depth.shape,4),"u1")
    rgba[:,:,:3]=np.clip(lum[:,:,None]*np.where(bark[:,:,None],[89,73,57],[171,191,121]),0,255)
    rgba[:,:,3]=valid.astype("u1")*255
    rgba=cv2.resize(rgba,(W,H),interpolation=cv2.INTER_AREA)
    rgba[:,:,3]=np.where(rgba[:,:,3]>44,255,0)
    atlas[(n//4)*H:(n//4+1)*H,(n%4)*W:(n%4+1)*W]=rgba
Image.fromarray(atlas).save(CACHE/"planting.png")
# Store as a single internally compressed byte stream split by the build.
def webp(img,q):
    buf=io.BytesIO()
    img.save(buf,"WEBP",quality=q,method=5)
    return buf.getvalue()
(OUT/"crowns.bin").write_bytes(webp(Image.fromarray(atlas),78))

# Keep the high plants throughout campus. Thin only tiny ground cover and
# distant municipal planting. A compact row expands into instanced geometry.
variants={o[2]:int(read(o)[2].max()) for o in OBJECTS if o[0]==99}
plants=[]
for kind,proxy,rows in flora():
    k=kind.split(".")[0]
    if k=="far":
        k="canopy"
    if k not in keys:
        continue
    idx=keys.index(k)
    color=COLOR[variants[proxy]].astype("f")
    for i,(x,y,z,sx,sy,h,rx,ry,rz) in enumerate(rows):
        if abs(x)>890 or abs(y)>735 or h<.47:
            continue
        if idx>=12 and i%3:
            continue
        if h>2 and abs(x)>760 and i%2:
            continue
        rgb=np.clip((color/[167,183,123]*191).round(),40,255).astype(int)
        plants.append((round(32*x),round(-32*y),round(64*z),
                       min(255,round(12*max(sx,sy))),min(255,round(9*h)),
                       round(rz*40.74)%256,idx,*rgb,0))
plants.sort(key=lambda r: (r[1]//3072, r[0]//3072, r[5], r[1]))
for x in range(4):
    for z in range(4):
        region = [r for r in plants if max(0,min(3,r[0]//12288+2))==x and max(0,min(3,r[1]//12288+2))==z]
        if region:
            raw=b"".join(struct.pack("<hhh8B",*r) for r in region)
            (OUT/f"flora-{x}{z}.bin").write_bytes(gzip.compress(raw,mtime=0))

# Poly Haven diffuse sources packed in the scene. Neutralize mean color
# so the material swatch remains the colour reference in the renderer.
for name,filename in [("pavers","granite_tile_03"),("grass","leafy_grass"),
                      ("brick","brick_wall_09"),("roof","grey_roof_tiles_02")]:
    im=Image.open(CACHE/(filename+"_Diffuse.jpg")).convert("L").resize((384,384),Image.Resampling.LANCZOS)
    p=np.asarray(im).astype(float)
    p=np.clip(141+(p-p.mean())*min(2.1,28/max(p.std(),1)),0,255).astype("u1")
    (OUT/(name+".webp")).write_bytes(webp(Image.fromarray(p),80))

# Directional ground-shadow mask derived from the actual scene and tree
# positions. Does not require an animated shadow pass on a phone.
nav=np.load(CACHE/"nav.npz")
top=nav["top"]
ground=nav["floor"]
def shadows(field):
    shade=field.copy()
    for k in [1,2,4,8,16,32,64,128]:
        dy,dx=2*k,3*k
        np.maximum(shade[:-dy,dx:], shade[dy:,:-dx]-k*2.5, out=shade[:-dy,dx:])
    return np.clip((shade-ground-.28)*1.8,0,1)
canopy=np.zeros_like(top)
for x,z,y,r,h,turn,n,*_ in plants:
    if n>=12:continue
    cv2.circle(canopy,(round(x/16+1536),round(z/16+1344)),max(1,round(r*.136)),float(y/64+h/10),-1)
tree_shadow=shadows(canopy)
static=shadows(top)
baked=np.stack([static,tree_shadow,np.zeros_like(tree_shadow)],axis=2)
baked=cv2.resize(baked,(1536,1344),interpolation=cv2.INTER_AREA)
img=Image.fromarray((cv2.GaussianBlur(baked,(3,3),.56)*255).astype("u1"))
(OUT/"shade.bin").write_bytes(webp(img,74))
print("Plants",len(plants),"byte sizes",[(k,(OUT/k).stat().st_size) for k in ["crowns.bin","shade.bin"]])
