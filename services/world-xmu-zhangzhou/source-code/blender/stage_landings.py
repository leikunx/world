"""014. Deck approaches under the retained shell and the lake elevation.

F45 and J29-03 locate the vertical screen, footways and their edge rails.
EW47-29 shows the dark red diverging supports above the stage. The small
sections and the slope between bank and boards are unmeasured estimates.
"""
from pathlib import Path
from math import asin, sin, cos, atan2, hypot, pi
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("014")
# Timber ellipse from music.py and the packed landmark. Included as a registration datum
# in the working file. Do not export a second deck for the same position.
box("舞台定位面", 0, 0, 1.495, 32.24, 23.68, .14, "rounddeck")
# A shallow continuous slatted front follows the curve on the lake side.
for n in range(-20,21):
    a=n*.0452
    x, y=15.93*sin(a), -11.38*cos(a)-.33
    yaw=atan2(11.38*sin(a),15.93*cos(a))
    box("立格",x,y,3.092,.138,.35,5.21,"frame",1,yaw)
    if n<20:
        t=a+.0226
        turn=atan2(11.38*sin(t),15.93*cos(t))
        length=hypot(15.93*cos(t),11.38*sin(t))*.0452
        box("咖啡厅暗窗",15.68*sin(t),-11.10*cos(t)-.33,2.92,length+.03,.159,4.31,"darkpane",0,turn)
        box("下口",15.93*sin(t),-11.38*cos(t)-.33,.454,length+.025,.43,.53,"stone",1,turn)
        box("顶梁",15.93*sin(t),-11.38*cos(t)-.33,5.62,length+.04,.36,.246,"trim",1,turn)
        box("横框",15.93*sin(t),-11.38*cos(t)-.33,4.28,length+.024,.363,.116,"timber",1,turn)
# The nearly level bank ends are kept clear of the nearest steel feet.
# Pass above the curved coping (z <= 1.83 m), on the audience side
# of the springer. The apron itself remains at 1.565 m (music.py).
inside,x0,x1=13.78,16.08,25.67
z=4.06
width=2.08
bottom,top=.096,1.845
length=hypot(x1-x0,top-bottom)
for s in (-1,1):
    angle=atan2((bottom-top)*s,x1-x0)
    u=s*(x0+x1)*.5
    # The long axis is tilted about its centre. Keep the bottom above
    # z=0 in the GLB datum. The support shoe is a separate object.
    box("侧桥面",u,z,(bottom+top)/2-.043,length,width,.086,"paver",0,slope=angle)
    box("平台接板",s*(inside+x0)*.5,z,top-.05,x0-inside,width,.1,"paver")
    for edge in (-1,1):
        y=z+edge*(width/2-.055)
        box("接板端柱",s*inside,y,top+.47,.079,.088,1.03,"trim",1)
        for h in (.45,.989):
            box("接板栏杆",s*(inside+x0)*.5,y,top+h,x0-inside,.088,.084,"trim")
        for i in range(10):
            t=i/9
            x=s*(x0+t*(x1-x0))
            h=top+(bottom-top)*t
            box("白栏竖柱",x,y,h+.47,.079,.088,1.03,"trim",1)
            if i in (3,7):
                box("桥脚",x,y,h*.5,.27,.23,h,"stone",1)
        for h in (.45,.989):
            box("白栏杆",u,y,(bottom+top)/2+h,length+.041,.088,.084,"trim",0,slope=angle)
parts=export("014")
assert len(parts.pop("rounddeck0"))==1
# The curved facade is only drawn on the distant mesh. The close-up
# already contains the coffee house and both enamelled arch bearings.
facade={}
for key,values in list(parts.items()):
    groups=[t for t in values if t[2]>0]
    if not groups:
        continue
    facade[key]=groups
    rest=[t for t in values if t[2]<=0]
    if rest:
        parts[key]=rest
    else:
        del parts[key]
write("stage-landings.json", {"inner":inside,"slope":x0,"outer":x1,"z":-z,"width":width,
    "bank":bottom,"deck":1.565,"landing":top,"parts":parts,"facade":facade})
