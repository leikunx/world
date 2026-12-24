"""Prepare the numbered map, entrances and the two original camera journeys."""
import csv
import gzip
import json
import math
import numpy as np
import cv2
from source import CACHE, ROOT, OUT, WIDTH, HEIGHT

# Map code, hand-checked framing extent and approach in east/south metres.
# Display centres are read from the source index and never used as spawns.
views = """
01 149 115 -133 145 north beidalou 行政楼
02 84 78 -120 163 hall auditorium 礼堂
03 91 111 -301 206 teaching
04 86 78 -393 360 library 图书馆
05 138 122 -426 217 research
06 126 122 -575 216
07 83 43 -231 253
08 83 42 -290 366
09 70 44 -430 232
10 70 45 -422 372
11 148 129 -258 512
12 136 57 -573 321
13 45 83 -637 486
14 105 57 -566 5 pool
15 115 126 -512 -117 gym
16 110 90 -565 -204 activity
17 102 70 -236 -5 cheng
18 82 89 -370 -118 pu
19 93 95 -206 -193 qin
20 78 42 -337 -426 zhen
21 48 66 -351 -288
22 24 19 -454 -226
23 27 21 -383 -211
24 84 37 -393 553 gate south 正门
25 39 31 -681 12 west 西大门
26 42 32 -376 -478 northgate
27 37 72 -236 362
28 60 55 -316 6
29 37 177 -378 -166 waterstreet
30 34 52 -329 -428 hospital
31 78 62 -261 -124
32 87 19 -557 566 tram
33 190 122 568 473 conference 会议中心 国际会议中心
34 173 171 498 343 innovation
35 78 86 421 135 zhiyuan
36 140 165 105 -191 nanyong
37 67 121 161 -275 tianshu
38 70 48 147 -288 wenzheng
39 72 58 115 -366 yuanhe
40 108 89 -23.19 -460.09 renyuan
41 95 63 -86 -438 yong
42 120 126 82 322 grove
43 120 142 120.3 89 hill zhuangli
44 50 95 362 -76 river
45 47 38 205 -306 east 东大门
46 40 35 633 515 southeast
47 63 26 229 -318
48 31 25 25 -515
49 53 35 9 -401
50 48 27 -83 -483
51 41 34 76 -289
52 40 46 611 264
53 46 68 91 -444
景01 120 175 313 108 track
景02 117 178 -447 -44 stadium
景03 95 135 -179 353 lake jingxin
景04 25 59 -675 221.5 arch 石门
景05 90 24 -6 36 pass 山坳
景06 30 30 191 264 pavilion
景07 41 80 140 -48 maple
景08 93 32 -141 31 garden
景09 59 48 636 364
景10 67 82 -232 100
景11 106 122 -393 438 lawn
"""

# Aim at the visible entrance or path where the map icon is off-axis.
# Check the follow camera behind the player using this same bearing.
# Values are east, south and player pitch in radians.
sightlines = {
    "02": (-133.5, 207, .29),    # Front colonnade across the drop-off loop
    "03": (-323, 147, 0.25),
    "08": (-282, 331, 0.322),
    "14": (-566, -17, 0.241),
    "15": (-534.46, -134.88, .26),
    "19": (-232, -221, 0.303),
    "21": (-408, -267, 0.195),
    "27": (-208, 322, 0.165),
    "36": (155, -166, .26),      # West entrance, outside the courtyards
    "37": (105, -260, .255),     # Forecourt, clear of the reflecting pool
    "42": (74, 305, 0.04),
    "43": (121.6, 105, .16),     # Follow mountain trail 12 uphill
    "44": (340, -99, -.06),    # Look along the river. The map pin is in the woods.
    "49": (34, -428, 0.24),
    "51": (62, -309, 0.203),
    "52": (586, 264, 0.262),
    "景03": (-151, 351, 0),
    "景05": (48, 26, .04),
    "景06": (194, 278, .205),     # Keep the pavilion beside the avatar
    "景07": (130, -83, 0.06),
    "景08": (-158, 24, .045),   # Frame the pavilion across the rock garden
    "景09": (625, 328, 0.01),
    "景10": (-258, 100, .143),  # Inside the courtyard, clear of the covered walkway
}

# When the bearing to the map marker is already correct, only adjust
# the pitch to frame both the entrance and the upper storeys.
arrival_pitch = {
    "05": 0.19, "06": 0.18, "07": 0.312, "09": 0.2, "10": 0.201,
    "11": 0.328, "12": 0.205, "13": 0.29, "16": 0.185, "17": 0.295,
    "20": 0.3, "22": 0.245, "23": 0.24, "28": 0.302, "30": 0.134,
    "31": 0.2, "35": 0.224, "38": 0.139, "39": 0.174, "41": 0.28,
    "48": 0.245,
}

assert not sightlines.keys() & arrival_pitch.keys()

nav = np.load(CACHE / "nav.npz")
floor,top,blocked,stairs=[nav[k] for k in ("floor","top","blocked","stairs")]


# Mirror the browser's one-metre maximum clearance grid, including
# positive-infinity ties in Math.round on half-metre boundary samples.
half_metres = np.clip(np.rint((top-floor)*2),0,255).astype("u1")
overhead = half_metres.reshape(HEIGHT,2,WIDTH,2).max(axis=(1,3))


# One connected, metre-spaced pedestrian graph. Reserve a metre either
# side of a route for corners, stairs and the last assisted stride. Bypass
# the roof and height downloads of all 16 districts when requesting a guide.
cv2.setNumThreads(1)
kernel = np.ones((3,3), "u1")
steep = cv2.dilate(floor,kernel) - cv2.erode(floor,kernel) > .71
walls = (blocked | steep).astype("u1")
walls[:132] = walls[-136:] = 1
walls[:,:60] = walls[:,-60:] = 1
safe = 1 - cv2.dilate(walls,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))[::2,::2]
_, groups = cv2.connectedComponents(safe,connectivity=4)
gate = groups[HEIGHT//2+572,WIDTH//2-393]
assert gate != 0
paths = (groups == gate)
(OUT/"paths.bin").write_bytes(gzip.compress(np.packbits(paths,bitorder="little").tobytes(),
                                          compresslevel=9,mtime=0))


def sample(x,z):
    return math.floor(HEIGHT+z*2+.5), math.floor(WIDTH+x*2+.5)


def approach(x,z,tx,tz):
    def legal(x,z):
        if not paths[math.floor(HEIGHT/2+z+.5),math.floor(WIDTH/2+x+.5)]:
            return False
        yaw = math.atan2(tx-x,z-tz)
        c,s=math.cos(yaw),math.sin(yaw)
        for reach in np.arange(-4.5,2.1,.25):
            i=sample(x+s*reach,z-c*reach)
            if (blocked[i] or overhead[i[0]//2,i[1]//2]>=4 or (stairs[i] and reach==0)):
                return False
        return True
    if legal(x,z):
        return x,z
    for radius in range(1,61):
        for a in range(32):
            u=round(x+math.sin(a*math.pi/16)*radius,2)
            v=round(z+math.cos(a*math.pi/16)*radius,2)
            if legal(u,v):
                return u,v
    raise ValueError((x,z))


index=list(csv.reader((ROOT/"data/地标索引.csv").open(encoding="utf-8-sig")))[1:]
table={k[0]:k[1:] for k in (r.split() for r in views.strip().splitlines())}
assert len(table)==len(index)==64
places=[]
for code,name,x,y,*_ in index:
    w,d,a,b,*aliases=table[code]
    x,z=float(x),-float(y)
    tx, tz, pitch = sightlines.get(code, (x, z, arrival_pitch.get(code, .14)))
    u,v=approach(float(a),float(b),tx,tz)
    if math.hypot(u-float(a),v-float(b))>1:
        print("Repositioned",name,u,v)
    if code in ["17","18","19","20","35","40","41"]:
        category="宿舍"
    elif code.startswith("景") or "门" in name and "门诊" not in name:
        category="校门与风景"
    elif code in ["14","15","16","29","42","43","44"]:
        category="运动与休闲"
    elif int(code)>=47 or code in ["21","22","23","27","28","30","31","32"]:
        category="生活"
    else:
        category="教学科研"
    key=code.replace("景","s")
    aliases=[code,*aliases] if key!=code else aliases
    name=name.split(" · ")[0]
    p=dict(key=key,name=name,x=x,z=z,w=int(w),d=int(d),category=category,aliases=" ".join(aliases),
           landing=dict(x=u,z=v))
    if code in ("24","景11","04"):
        p["framing"]=dict(yaw=0,pitch=.04 if code=="04" else 0)
    elif code in sightlines or code in arrival_pitch or code in ("01", "34", "33", "景04"):
        p["framing"]=dict(yaw=round(math.atan2(tx-u,v-tz),4),pitch=pitch)
    places.append(p)
(ROOT/"data/places.json").write_text(json.dumps(places,ensure_ascii=False,indent=2)+"\n")

for filename,kind,stride in [("连续航线","flight",6),("步行路径","walk",3)]:
    data=np.loadtxt(ROOT/("data/"+filename+".csv"),delimiter=",",skiprows=1)
    take=np.r_[np.arange(0,len(data)-1,stride),len(data)-1]
    rows=data[take]
    if kind=="flight":
        path=rows[:,[2,4,3,5,7,6]]*[1,1,-1,1,1,-1]
    else:
        eye=rows[:,[2,4,3]]*[1,1,-1]
        yaw,pitch=np.radians(rows[:,6:8]).T
        forward=np.column_stack((np.sin(yaw),np.tan(pitch),-np.cos(yaw)))
        path=np.column_stack((eye,eye+forward*12))
    (OUT/("tour-"+kind+".bin")).write_bytes(gzip.compress(path.astype("<f4").tobytes(),mtime=0))
    print(kind,len(rows), np.linalg.norm(np.diff(path[:,[0,2]],axis=0),axis=1).sum())
