"""Rasterize traversable levels, wall silhouettes and overflight clearance.

The field uses the same metric origin as the visible scene and independent
samples for the supporting terrain and the roofs/obstacles above it.
"""
import gzip
import re
import struct

import cv2
import numpy as np
from PIL import Image

from source import CACHE, COLOR, HEIGHT, NAMES, OBJECTS, OUT, WIDTH, flora, read
from raster import draw

W, H = WIDTH*2, HEIGHT*2
terrain = np.full((H, W), -10, "f")
ids = np.zeros((H,W), "u2")
edges = np.zeros((H,W), "u1")


def projected(p):
    return p * np.array([2, -2, 1], "f") + np.array([W/2, H/2, 0], "f")


for o in OBJECTS:
    if o[0] == 1 and "湖" not in o[2]:
        p, t, m = read(o)
        draw(projected(p), t, terrain, ids, m[0])

floor = terrain.copy()
top = terrain.copy()
surface = ids.copy()
for o in OBJECTS:
    g, _, name = o[:3]
    if g in (1, 98, 99, 16, 13, 14, 28):
        continue
    p, t, m = read(o)
    if (p[:,0].min()>WIDTH/2 or p[:,0].max()<-WIDTH/2 or
            p[:,1].min()>HEIGHT/2 or p[:,1].max()<-HEIGHT/2):
        continue
    v = projected(p)
    draw(v,t,top,ids,m[0])
    if g == 11 or re.search("灯杆|花穗|叶牡丹|车棚|护栏|标线|校名石|黄杨|浅池|栏杆|扶手|香樟",name):
        continue
    # Bridges over water and the terraces in front of Bei Dalou use their
    # source deck heights. A canopy is not a second ground surface.
    raised = re.search("叠台|院坪|大礼堂.*平台|回游梯|石阶|跨水|桥台|白石桥|门廊与退台",name)
    # The loop joining Bei Dalou to the auditorium is a three-metre deck,
    # including a planted island above it. Do not walk over the island.
    if "落客环道" in name or "接坡与环路" in name:
        draw(v,t,floor,surface,m[0],terrain,3.27)
    elif name.startswith("苏式园林 · ") and name.endswith((" · east.花岗石", " · stone")):
        # The garden paving and footbridges stand above the grass plinth.
        # Include their stone decks, without promoting rocks or railings.
        draw(v,t,floor,surface,m[0],terrain,1.55)
    else:
        draw(v,t,floor,surface,m[0],terrain,5.55 if raised else .56)

for o in OBJECTS:
    g, _, name = o[:3]
    if g in (1, 16, 98, 99, 13, 14, 28):
        continue
    p,t,m=read(o)
    if p[:,2].min() > 7 and g != 4:
        continue
    v = projected(p)
    draw(v,t,top,None,0,floor,1.8,edges)

# A solid horizontal slab spanning the avatar is also an obstacle. Use one
# conservative half-metre sample per pixel. Preserve the space under arcades.
body = floor.copy()
for o in OBJECTS:
    if o[0] in (1, 16, 98, 99, 13, 14, 28):
        continue
    p,t,m = read(o)
    if p[:,2].max() < .45 or p[:,2].min() > 7 and o[0] != 4:
        continue
    draw(projected(p),t,body,None,0,floor,1.78)
blocked = (edges != 0) | (body > floor+.57)
for name, _, rows in flora():
    x,y,h,_,_,size,*_ = rows.T
    keep = (size>3.25) & (abs(x)<WIDTH/2-1) & (abs(y)<HEIGHT/2-1)
    blocked[np.rint(H/2-y[keep]*2).astype(int),np.rint(W/2+x[keep]*2).astype(int)] = True

water_tags = np.array([bool(re.search('water|池水|镜池水|镜潭|湖面|水面', n, re.I)) for n in NAMES])
water = (floor < -1.23) | water_tags[surface]
blocked |= water
# Do not allow pop-through between diagonal wall samples.
cv2.setNumThreads(1)
barrier = cv2.morphologyEx(blocked.astype("u1"),cv2.MORPH_CLOSE,
                           cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3))) != 0
slope = cv2.dilate(floor, np.ones((3,3),"u1")) - cv2.erode(floor,np.ones((3,3),"u1"))
stairs = (slope>.32) & ~barrier
barrier |= slope>1.35
# Keep only surfaces connected to outdoor routes. This also removes sealed
# courtyards on the wrong level and tiny islands inside building shells.
n,labels,stats,centres=cv2.connectedComponentsWithStats((~barrier).astype("u1"),connectivity=4)
barrier |= stats[labels,cv2.CC_STAT_AREA] < 250
print("Floor",float(terrain.min()),float(terrain.max()),"water",water.mean(),"blocked",barrier.mean(),"steps",stairs.mean())
# Traversability is global for route planning, but 3 cm support heights are
# requested by region. The coarser ground remains usable across cell seams.
clearance = np.clip(np.rint((top-floor)*2),0,255).astype("u1")
def save(name,raw):
    (OUT/name).write_bytes(gzip.compress(raw,compresslevel=7,mtime=0))
def mask(v):
    return np.packbits(v,bitorder="little").tobytes()
roof = clearance.reshape(H//2,2,W//2,2).max(axis=(1,3))

save("land.bin",struct.pack("<II",W//8,H//8)+np.rint(terrain[::8,::8]*16).astype("<i2").tobytes())
for x in range(4):
    for z in range(4):
        rows, cols = slice(z*H//4,(z+1)*H//4), slice(x*W//4,(x+1)*W//4)
        tile = floor[rows,cols]
        overhead = roof[z*H//8:(z+1)*H//8, x*W//8:(x+1)*W//8]
        save(f"nav-{x}{z}.bin",mask(barrier[rows,cols])+mask(stairs[rows,cols])+overhead.tobytes())
        levels = np.rint(tile*32).astype("<i2")
        levels[:,1:] = np.diff(levels,axis=1)
        save(f"walk-{x}{z}.bin",levels.tobytes())
color = COLOR[ids].copy()
color[water & (top<0)] = [49,129,158]
cv2.imwrite(str(CACHE/"plan.png"),color[:,:,::-1])
color = (color*.48+116).astype('u1')
color[barrier] = [80,42,51]
color[water] = [17,93,138]
color[~barrier & stairs]=[206,167,94]
cv2.imwrite(str(CACHE/"movement.png"),color[:,:,::-1])
# Small textured radar in model coordinates with architectural footprints.
dark = COLOR[surface].astype("f")
dark = dark*.55+[43,54,50]
dark[top-floor>3] = [195,197,185]
dark[water] = [56,134,157]
Image.fromarray(cv2.resize(dark.astype("u1"),(1024,896),interpolation=cv2.INTER_AREA)).save(OUT/"radar.webp",quality=81)
np.savez(CACHE/"nav.npz",floor=floor,terrain=terrain,top=top,blocked=barrier,water=water,stairs=stairs,ids=ids)
