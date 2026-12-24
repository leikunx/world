"""Study of the lakeside shelter on the plan. Z up, lake toward +Y."""
import sys
from pathlib import Path
from math import cos,sin,atan2,pi,hypot,sqrt

sys.path.insert(0,str(Path(__file__).resolve().parent))
from exterior_blocks import box,reset,export,write


reset('025')
# The local floor is 38 cm above the bottom of the plinth.
# Radius and pier arrangement are estimates from P, M and H3-66.
r=3.93
box("柱基",0,0,.16,sqrt(3)*r,2*r,.32,"hexbase")
box("花岗石平台",0,0,.344,sqrt(3)*(r+.06),2*(r+.06),.072,"hexbase")
for i in range(6):
    a=i*pi/3
    x,y=-sin(a),cos(a)
    box("中心柱身",x*.88,y*.88,1.52,.43,.43,2.28,"roundstone")
    box("柱顶",x*.88,y*.88,3,.43,.43,.69,"stucco")
    box("承托",x*.88,y*.88,3.346,.54,.52,.21,"stucco",angle=a)
    b=a+pi/6
    t=1.35 if i in [2,3] else 0
    half=1.68 if t==0 else .99
    u=0 if not t else (.87 if i==2 else -.87)
    def bench(label,v,z,w,d,h,surface):
        box(label, u*cos(b)-v*sin(b), u*sin(b)+v*cos(b), z,w,d,h,surface,angle=b)
    bench('环凳',2.975,.852,2*half,.46,.138,'stone')
    bench('凳脚',3.01,.594,2*half-.23,.23,.43,'stone')
    # Fascia and radial main members.
    box('檐口',-sin(b)*3.91,cos(b)*3.91,3.366,4.55,.126,.21,'stucco',angle=b)
    box('檐下梁',x*2.23,y*2.23,3.38,4.42,.177,.18,'stucco',angle=a+pi/2)
    box('脊线',x*2.265,y*2.265,4.674,hypot(4.53,2.36),.092,.109,'brick',
        angle=a+pi/2,slope=-atan2(2.36,4.53))
box('攒尖顶',0,0,4.56,sqrt(3)*4.55,9.1,2.36,'hexroof')
box('顶饰',0,0,6.029,.13,.13,.634,'roundwood')
for i in range(3):
    d=.41-.104*i
    box('宝顶',0,0,5.791+i*.173,d,d,.142,'roundwood')
write('cui-gazebo.json',export('025'))
