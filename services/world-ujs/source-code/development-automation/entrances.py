"""Exterior-only stairs. Keep the original Blender faces immutable.

Sampling the highest surface at each XY above the terrain would select
the canopy or the roof. Take the upward tread faces from the reviewed
source objects and limit the walkable runs to individual flights.
"""
import json
from pathlib import Path
import numpy as np
from refine import VERTEX

# Source name, first top triangle, step stride, count, landing triangle.
FLIGHTS = {
    "001": ("三江楼 | 弧形裙楼与内凹玻璃门廊", 9494, 24, 21, 8834),
    "002": ("图书馆 | 六层主体、双翼与中庭", 3026, 12, 10, 3146),
    "009": ("大礼堂 | 西向六柱门厅、台阶与校前浮雕", 9836, -24, 22, 9320),
}


def bake_steps(source: Path, ground, water, wall, flights):
    objects = {o["name"]: o for o in json.loads((source/"campus.json").read_bytes())}
    vertices = np.memmap(source/"campus.bin", dtype=VERTEX, mode="r")
    pedestrian = np.zeros_like(wall)
    for pid, (name, start, stride, count, platform) in FLIGHTS.items():
        obj = objects[name]
        t = vertices["p"][obj["start"]:obj["start"]+obj["count"]].reshape(-1,3,3)
        steps = t[start+np.arange(count)*stride].astype("f8")
        edge = steps[0,2,:2]-steps[0,1,:2]
        right = edge / np.linalg.norm(edge)
        forward = np.array([-right[1], right[0]])
        foot = (steps[0,2,:2]+steps[0,1,:2])*.5
        depth = (steps[:,1,:2]-foot)@forward
        rise = steps[:,1,2]
        if (np.any(np.diff(depth)<=0) or np.any(np.diff(rise)<=0)
                or np.max(np.ptp(steps[:,:,2],axis=1))>.001
                or abs(float(t[platform,1,2])-rise[-1])>.05):
            raise ValueError("Tread faces changed "+pid)
        oy, ox = np.rint(foot[::-1]).astype(int)
        y,x = np.mgrid[oy-36:oy+37,ox-36:ox+37]
        local = np.stack((x-foot[0],y-foot[1]),axis=2)
        d,side = local@forward,np.abs(local@right)
        half = (steps[:,2,:2]-steps[:,1,:2])@right*.5
        step = np.clip(np.searchsorted(depth,d,side="right")-1,0,count-1)
        top = (t[platform,1,:2]-foot)@forward
        z = np.where(d>=top,t[platform,1,2],rise[step])
        # Stay outside the leading face of the closed doors/columns.
        # Rail posts occupy less than a grid cell. Reserve their full runs.
        if pid=="001":
            extent = (d>=0)&(d<9.95)&(side<=9.5)
            clear = (side<8.32)&(d<9.25)
            # Two forward freestanding piers project from the new portico.
            clear &= (d<7.54)|(np.abs(side-3.63)>.85)
            clear &= (d<8.65)|((np.abs(side-1.76)>.6)&(np.abs(side-5.29)>.6))
        elif pid=="002":
            extent = (d>=0)&(d<23.7)&(side<=half[step]+.12)
            clear = (side<half[step]-.85)&(d<22.85)
            clear &= (d>9.15)|(np.abs(side-6.2)>.85)
            clear &= (d<12.2)|(side<12.25)
            # The vestibule has a curved glass screen.
            clear &= d<23.0-.033*side**2
        else:
            extent = (d>=0)&(d<11.4)&(side<14.71)
            clear = (side<13.5)&(d<10.33)
            clear &= (side>7.28)|(d>5.85)
        iy,ix=y[extent]+850,x[extent]+900
        if water[iy,ix].any() or pedestrian[iy,ix].any():
            raise ValueError("Conflicting steps "+pid)
        wall[iy,ix] = ~clear[extent]
        usable = extent&clear
        iy,ix=y[usable]+850,x[usable]+900
        ground[iy,ix] = z[usable]
        pedestrian[iy,ix] = True
        print("Exterior steps",pid,len(iy),"cells",len(rise),"treads",flush=True)
    # The gym's replacement mesh includes only the treads and top landing
    # in its flight group. Never punch through the door, piers or railings.
    active = flights > -5
    if active.any():
        if (active & (water | pedestrian)).any():
            raise ValueError("Conflicting exterior stair footprints")
        if np.any(flights[active] < ground[active]-.01):
            raise ValueError("Steps hidden by the surrounding pavement")
        clear = active & ~wall
        ground[clear] = flights[clear]
        pedestrian[clear] = True
    # Store runs in the existing atlas. This needs no new network request.
    edges = np.diff(np.r_[0,pedestrian.ravel(),0])
    return np.stack((np.flatnonzero(edges==1),np.flatnonzero(edges==-1)),axis=1).tolist()
