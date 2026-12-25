"""107. Stairs, radial rows and a separate approach to the lakeside stage.

Local +Y is uphill. Flight width, levels and colour sampling are estimates.
The M path changes 111 px across 212 px up at 4 px/m. J10-04 is the
ground reference for the banded pavers, J29-03 for the gaps between rows.
"""
from pathlib import Path
from math import acos, asin, atan2, sin, cos, tan, pi
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("107")
rows, divisions = 7, 18
half, start, pitch, rise, count = 1.44, 18.6, .77, .15, 48
limits = {"heading": round(atan2(111,212),6), "half":half, "start":start, "pitch":pitch,
          "rise":rise, "count":count, "divisions":divisions, "rows":[]}
# A landing separates the fan and the upper approach in P and M.
# F08 and AV2 show the stair running further up the grass slope.
upper,continuation = 59.4,64
limits.update(upper=upper,continuation=continuation,nosing=.244)
for j in range(count+continuation):
    y=(start if j<count else upper-count*pitch)+(j+.5)*pitch
    top=(j+1)*rise
    depth=min(top,.54)
    box("砖阶",0,y,top-depth/2,half*2,pitch,depth,"brick")
    box("踏面浅砖",0,y+.124,top+.004,half*2,pitch-.248,.008,"sandbrick",1)
    box("收边",0,y-pitch*.5+.122,top+.004,half*2,.184,.008,"oxide",1)
    for i in range(1,18):
        box("纵缝",half*(i/9-1),y,top+.009,.009,pitch,.002,"shadow",2)
    box("横缝",0,y+.124,top+.009,2*half,.01,.002,"shadow",2)
for j in range(rows):
    r=20.74+j*1.89
    y0=(r-start)*rise/pitch
    cap=round(y0+.145,4)
    a=asin((half+.23)/r)
    # Allow the innermost chords to terminate before the flat apron,
    # with a soil margin for the turned terrain cells below their ends.
    limit=min(1.028,acos(13.98/(r-.30))-.023)
    d=(limit-a)/divisions
    w=2*r*tan(d*.5)
    limits["rows"].append([round(e,6) for e in (r,a,d,w,cap)])
    for side in (-1,1):
        for k in range(divisions):
            t=side*(a+(k+.5)*d)
            x,y=r*sin(t),r*cos(t)
            box("排基",x,y,cap-.273,w,.45,.445,"stone",1,-t)
            box("浅色坐板",x,y,cap-.03,w+.006,.555,.06,"trim",1,-t)
            box("分隔",x,y,cap+.002,.027,.556,.004,"shadow",2,-t)

parts=export("107")
# Store the repeated rows as radial stations plus the verified pitch.
assert len(parts["brick0"])==count+continuation
assert len(parts["trim1"])==rows*2*divisions
assert abs(parts["brick0"][-1][1]+parts["brick0"][-1][4]/2-rise*(count+continuation))<.001
for n, (r,a,d,w,h) in enumerate(limits["rows"]):
    for k in range(divisions):
        x,y,z,width,height,depth,yaw,_=parts["trim1"][n*divisions*2+k]
        assert abs(x+r*sin(a+(k+.5)*d))<.0006
        assert abs(y+height/2-h)<.001
        assert abs(width-w-.006)<.001
write("amphitheatre.json", limits)
