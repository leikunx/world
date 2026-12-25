"""012 • lake garden, two elbows in the timber crossing.

EW15 (2011): about 200 square metres, 7 m from bank, washed aggregate,
stone, wood, seats and a banyan. J05-14, M: current outline and plan.
Position, divisions and dimensions of individual parts are estimates.
Blender +Y faces the bank. Use the same layout for the walking model.
"""
from pathlib import Path
from math import pi, sin, cos, hypot, atan2, ceil
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("012")
# The low-water datum is below the foot surface. Only the lower
# courses of the wall are continued below zero by the runtime.
rx, rz, level = 9.22, 6.91, .22
box("岛岸", 0, 0, .11, rx*2, rz*2, level, "roundgranite")
box("树坛", .25, -.34, .397, 3.65, 3.13, .38, "stone")
box("树坛泥面", .25, -.34, .59, 3.43, 2.91, .04, "shadow", 1)
solid = [[.25,.34,3.65,3.13,0,.61]]
shrubs = []
def block(label,x,z,h,w,d,depth,surface,tier=0,yaw=0):
    box(label,x,-z,h,w,d,depth,surface,tier,yaw)
def wall(x,z,w,d,yaw,cap):
    solid.append([round(k,5) for k in [x,z,w,d,yaw,cap]])
for n in range(52):
    a = n*pi/26
    x, z = rx*sin(a), -rz*cos(a)
    if z<0 and -3.45<x<.85:
        continue
    d = hypot(rx*cos(a), rz*sin(a))
    yaw = -atan2(rz*sin(a),rx*cos(a))
    w = d*pi/26
    block("湖石驳岸",x,z,.155,w+.021,.33,.31,"stone",0,yaw)
    block("上缘",x,z,.33,w+.027,.39,.064,"paver",1,yaw)
    wall(x,z,w,.35,yaw,.36)
    # Planted edges alternate with long timber benches, preserving
    # breaks at both the approach and the lake overlooks.
    if 3<=n<=9 or 24<=n<=32 or 41<=n<=48:
        shrubs.append([round(x*.933,4),round(z*.912,4)])
    if 11<=n<=17 or 34<=n<=38:
        block("弧椅",x*.957,z*.936,.55,w+.01,.55,.14,"cedar",1,yaw)
        block("弧椅背板",x,z,.762,w+.026,.13,.66,"cedar",1,yaw)
        block("椅墩",x*.964,z*.944,.34,.245,.39,.31,"stone",1,yaw)
        wall(x*.965,z*.94,w,.57,yaw,1.1)
    if n in (2,10,21,33,40,49):
        block("灯座",x*.91,z*.89,.484,.14,.14,.541,"iron",1,yaw)
        block("灯罩",x*.91,z*.89,.824,.158,.157,.19,"bulb",1,yaw)
        wall(x*.91,z*.89,.155,.155,yaw,.92)
# Round table and fixed stone stools under the main canopy.
for x,z,r,h in [(3.64,1.82,.637,.78),(2.59,1.82,.248,.43),(4.71,1.82,.248,.43),
                (3.64,.77,.248,.43),(3.64,2.87,.248,.43)]:
    block("台座",x,z,level+h/2,.331,.331,h,"roundgranite",1)
    block("石面",x,z,level+h-.03,r*2,r*2,.09,"roundgranite",1)
    wall(x,z,1.85*r,1.85*r,0,level+h+.015)
# Local Z points toward the open lake. Split at each landing so
# no pair of board top faces is coplanar over the same area.
first,last,mid,start,end,w = 2.05,-1.35,-11.6,-17.2,-6.46,1.68
half = w/2
walk = [[first,(start+mid-half)/2,w,mid-half-start],
        [(last+first)/2,mid,first-last+w,w],
        [last,(mid+half+end)/2,w,end-mid-half]]
for i,(x,z,sx,sz) in enumerate(walk):
    block("木栈桥",x,z,.16,sx,sz,.12,"cedar")
    n=round(max(sx,sz)/.189)
    for j in range(n):
        step=(j+.5)/n-.5
        if i==1:
            block("横木",x+sx*step,z,.222,sx/n-.012,sz,.008,"capping",1)
        else:
            block("横木",x,z+sz*step,.222,sx,sz/n-.012,.008,"capping",1)
rails=[]
for s in (-1,1):
    offset=s*(half-.055)
    rails.extend([(first+offset,start,first+offset,mid+offset),
                  (first+offset,mid+offset,last+offset,mid+offset),
                  (last+offset,mid+offset,last+offset,end)])
for x0,z0,x1,z1 in rails:
    span = hypot(x1-x0,z1-z0)
    x,z=(x0+x1)/2,(z0+z1)/2
    yaw=atan2(z0-z1,x1-x0)
    for h in (.39,1.175):
        block("木栏",x,z,h,span+.099,.116,.091,"cedar",0,yaw)
    wall(x,z,span+.092,.102,yaw,1.22)
    count=ceil(span/1.45)
    for i in range(count*6+int(z1==end)):
        t=i/(count*6)
        px,pz=x0+(x1-x0)*t,z0+(z1-z0)*t
        if i%6==0:
            block("栏柱",px,pz,.739,.126,.126,1.077,"cedar")
            block("栈桥柱基",px,pz,.081,.156,.156,.162,"cedar",1)
        else:
            block("竖条",px,pz,.772,.044,.044,.736,"cedar",2)
# EW15-20 shows washed stone with square inserts in a straight
# strip between darker kerbs. J05-14 still shows the approach.
# Keep the strip clear of the tree bed. Joint widths are estimates.
for side in (-1,1):
    block("沿石",last+.642*side,-4.54,.223,.116,3.841,.006,"border",1)
for j in range(6):
    v=-6.46+(j+.5)*.64
    block("水洗石",last,v,.222,1.168,.634,.004,"aggregate",1)
    block("踏石",last,v,.225,.625,.472,.004,"paver",1)
parts=export("012")
# Only the bridge's repeated planks and pickets are regenerated.
for key in ["capping1","cedar2"]:
    assert len(parts.pop(key))>50
def pack(items):
    return [[round(k,4) for k in row] for row in items]
assert abs(rx*rz*pi-200)<.2
write("qixia-islet.json",{"x":50,"z":-231,"yaw":-.765,"rx":rx,"rz":rz,"level":level,
      "walk":pack(walk),"rails":pack(rails),"shrubs":shrubs,"blocks":solid,"parts":parts})
