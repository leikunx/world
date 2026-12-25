"""Blender massing for the lake-facing courtyards. Rebuild the footprints
first (bun run models:white). All dimensions are local estimates in metres.
Survey references J13–15, J17, AV1 at 31 s, AV2 upper at 32 s, and plan M.
The service keeps source studies, never external photos, with these models.
"""
from pathlib import Path
import sys
import json
from math import sin, cos, hypot, atan2, pi

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, root

survey = json.loads((root / "data/survey/teaching-courts.json").read_text())
sites = json.loads((root / "dist/landmarks/white/footprints.json").read_text())
parts = {p["id"]: p for site in sites for p in site["parts"]}


def study(code, anchor, ids):
    global cx, cz
    reset(code)
    cx, cz = parts[anchor]['x'], parts[anchor]['z']
    for id in ids:
        p = parts[id]
        if id in ("public-link-1", "economics-south-1", "technology-glass-2"):
            continue
        place(p, id, 0, 0, p["w"], p["d"], 0, p["h"], "stone")
        if p["rise"]:
            for side in (-1, 1):
                a = p["d"] / 4
                height = p["rise"]
                # Two tilted roof planes, running along the existing ridge.
                place(p, "坡面", 0, a * side, hypot(2 * a, height) + .5,
                      p["w"] + .48, p["h"] + height / 2 - .15,
                      p["h"] + height / 2 + .15, "tiles", pi / 2,
                      side * atan2(height, 2 * a))


def place(p, name, x, z, w, d, low, high, finish="stucco", angle=0, slope=0):
    a = p['yaw']
    u = p["x"] - cx + cos(a) * x + sin(a) * z
    v = p["z"] - cz + cos(a) * z - sin(a) * x
    return box(name, u, -v, (low+high)/2, w, d, high-low, finish, 0, a+angle, slope)


def build_lecture():
    study("015","public-2", ["public-1","public-2","public-link-1"])
    p = parts["public-link-1"]
    q = survey["lecture"]
    r, x = q["radius"], q["axis"]
    half = p["w"]/2
    for i in range(6):
        z = i*3.82
        place(p,"通廊",(x-half)/2,0,half+x,11.25,z,z+.19,"stone")
    for i in range(1, 6):
        z = i*3.56+.02
        place(p,"入楼连桥",10.9,-9.38,6.74,8.02,z-.28,z)
    place(p,"走廊内核",-5.03,0,23.62,10.51,0,19.27,"glass")
    place(p,"圆厅", x, 0, 2*r, 2*r, 0, q["top"],"roundstone")
    place(p,"圆厅檐",x,0,2*r+.61,2*r+.61,q["top"],q["top"]+.31,"roundwhite")
    for s in (-1,1):
        for u in (-half+1,-6.2,1.9,9.3):
            place(p,"通廊柱",u,5.26*s,.42,.42,0,19.12)
    export("015")


def build_science():
    study("016","technology-1",[k for k in parts if k.startswith("technology-")])
    p = parts["technology-glass-2"]
    q = survey["science"]
    place(p,"弧窗楼层",0,0,p["w"],p["d"],5.22,21.3,"glass")
    for i in range(6):
        place(p,"架空柱", (i-2.5)*q["bay"], 5.35,.553,.553,0,5.25)
    place(p,"架空层入口",5.54,-1.73,12.22,4.977,0,5.206,"glass")
    x, z = (p["w"]-8.4)*.5+.248,(p["d"]-9.6)*.5
    place(p, "玻璃楼梯", x,z,8.4,9.6,0,21.43,"glass")
    place(p, "高墙",x-2.66,z,.711,9.41,21.43,30.38)
    place(p, "斜玻璃",x+1.11,z,7.6,9.08,26.021,26.23,"glass",0,-.762)
    place(p, "檐口",x+7.41,z,.429,10.87,21.07,21.72)
    for j in range(11):
        place(p,"透空顶架",x+5.78,z+(j-5),3.36,.18,21.17,21.49)
    for j in range(q["count"]):
        d = q["depth"] / q["count"]
        place(p,"门阶",q["landing"],q["front"]+q["depth"]-(j+.5)*d,
              q["width"],d,0,(j+1)*q["rise"],"stone")
    place(p,"架空平台",q["landing"],(q["front"]+.8)/2,q["width"],q["front"]-.8,0,q["rise"]*q["count"])
    for k in range(1,6):
        place(p,"塔后连廊",15.46,-9.26,6.66,6.73,3.62*k-.23,3.62*k)
    export("016")


def build_arts():
    study("017","humanities-2",[k for k in parts if k.startswith("humanities-")])
    p = survey["hall"]
    step = p["run"]
    for k in range(p["count"]):
        side = 2*(p["edge"]+(p["count"]-k)*step)
        back = -p["edge"]
        front = side/2
        place(p,"三面阶",0,(front+back)/2,side,front-back,k*p["rise"],(k+1)*p["rise"],"stone")
    level=p["count"]*p["rise"]
    place(p,"格栅厅",0,0,p["side"],p["side"],level,p["top"]-.45,"shadow")
    place(p,"挑板檐",0,0,p["canopy"],p["canopy"],p["top"]-.45,p["top"])
    for sign in (-1,1):
        for i in range(-2,3):
            place(p,"独立柱",sign*8.14,i*4.07,.381,.381,level,p["top"]-.45,"roundwood")
            if abs(i)<2:
                place(p,"独立柱",i*4.07,sign*8.14,.381,.381,level,p["top"]-.45,"roundwood")
    place(parts["humanities-2"],"通高梯塔",20.65,-4.65,8.1,7.3,0,29.3,"glass")
    export("017")


def build_economics():
    study("018","economics-1",[k for k in parts if k.startswith("economics-")])
    p=parts["economics-south-1"]
    q=survey["passage"]
    x=p["w"]/2-.37
    place(p,"圆厅",x,0,q["radius"]*2,q["radius"]*2,0,q["height"],"roundstone")
    for k in range(4):
        y=k*4.12
        place(p,"廊板",(x-p["w"]/2)/2,q["offset"],x+p["w"]/2,q["width"],y,y+.26,"stone")
    for x in (-15,-10,-5,0,5,10):
        for s in (-1,1):
            place(p,"廊柱",x,q["offset"]+s*1.97,.45,.45,0,q["height"])
    for k in range(1,5):
        for x in (-14.82,22.69):
            place(parts["economics-link-1"],"内院联跨",x,13.66,4.71,18.24,k*3.57-.27,k*3.57)
    export("018")


if __name__ == "__main__":
    build_lecture()
    build_science()
    build_arts()
    build_economics()
