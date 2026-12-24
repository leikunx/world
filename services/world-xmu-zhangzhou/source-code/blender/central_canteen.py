"""021. Main block and return on the campus plan, facing the paved forecourt.

Only the gridded facade and projecting stair are visible in EW12-02.
The remaining faces, measures and their orientation are estimates on P/M.
Coordinates use the main mass as origin. The long side faces Blender -Y.
"""
from math import hypot, atan2, pi
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

reset("021")
# Four large glazed bays left of a two-storey, recessed entrance.
box("下层淡黄面砖", 0, 0, 2.41, 39, 33.6, 4.82, "sandbrick")
box("上层红砖", 0, 0, 7.59, 39, 33.6, 5.54, "oxide")
box("浅色腰线", 0, 0, 4.79, 39.14, 33.69, .17, "stucco")
box("灰色勒脚", 0, 0, .275, 39.12, 33.73, .55, "stone")
box("顶梁", 0, 0, 10.04, 39.3, 33.85, 1.02, "stucco")
box("檐口线", 0, 0, 10.54, 39.8, 34.01, .14, "trim")
box("副翼", 23.72, .5, 4.58, 8.62, 39.4, 9.16, "sandbrick")
box("副翼红墙", 23.72, .5, 6.96, 8.64, 39.42, 4.2, "oxide")
box("副翼腰线", 23.72, .5, 4.8, 8.69, 39.49, .15, "stucco")
box("副翼顶梁", 23.72, .5, 9.14, 9.1, 39.62, .49, "stucco")
# Tile ridges intersect at right angles, with the return stepped down.
def pitched(x, y, span, length, start, rise, turn):
    half = span / 2
    for side in (-1,1):
        u,v = (side * half / 2,0) if turn == 0 else (0,side * half / 2)
        box("红瓦坡面", x+u, y+v, start+rise/2, hypot(half,rise), length,.184,
            "tiles", angle=turn, slope=-side * atan2(rise,half))
    box("屋脊", x, y, start+rise+.06, .31, length+.16, .24, "clay", angle=turn)
    # Infill below the open ends, inset from the rake.
    for side in (-1,1):
        for i in range(16):
            d = (length/2-.64)*side
            u,v = (0,d) if turn == 0 else (-d,0)
            box("山墙",x+u,y+v,start+(i+.5)*rise/16,span*(1-(i+.5)/16),.31,
                rise/16+.018,"oxide",1,turn)
pitched(0,0,34.3,39.82,10.65,3.41,pi/2)
pitched(23.72,.5,9.44,40.3,9.29,1.82,0)
# Stair tower over the portico. The forecourt remains open under the projection.
box("入口挑梁",8.06,-18.31,4.383,9.2,3.56,.61,"stucco")
box("高侧墙",8.06,-18.18,8.94,8.74,3.31,8.58,"sandbrick")
box("红色竖向面",8.06,-19.85,8.92,8.31,.27,8.69,"oxide")
box("门厅",8.06,-16.87,2.07,8.34,.17,4.14,"shadow")
box("门厅上沿",8.06,-19.87,13.27,8.67,.52,.197,"stucco")
for s in (-1,1):
    x = 8.06+3.43*s
    box("空廊支柱",x,-19.48,2.08,1.17,1.06,4.16,"sandbrick")
    box("石柱脚",x,-19.48,.31,1.19,1.08,.62,"stone")
    box("立面转角",x,-19.94,8.87,1.21,.38,8.77,"oxide")
    for z in (4.83,12.13,12.58):
        box("水平挑带",x,-20.1,z,1.59,.36,.17,"stucco",1)

# Continuous pale bands and slim white mullions. The bronze grids sit
# proud of the glass and are only streamed for nearby views.
def glass(x,y,z,w,h,n,m,turn=0):
    box("窗玻璃",x,y,z,w,.129,h,"darkpane",0,turn)
    for i in range(n+1):
        dx=w*(i/n-.5)
        box("竖框",x+dx if not turn else x+.08,y-.08 if not turn else y+dx,
            z,.104,.115,h+.098,"iron",2,turn)
    for i in range(m+1):
        box("横框",x if not turn else x+.09,y-.09 if not turn else y,
            z+h*(i/m-.5),w+.114,.116,.119,"iron",2,turn)

for j in range(4):
    x=-14.59+5.16*j
    glass(x,-16.88,2.48,4.74,3.55,3,4)
    glass(x,-16.88,7.46,4.74,4.11,3,5)
for i in range(5):
    box("白色立柱",-17.17+5.16*i,-16.99,4.88,.455,.49,9.76,"stucco")
box("正面白梁",-6.85,-16.947,4.802,21.04,.346,1.127,"stucco")
for z,h in ((6.38,3.34),(9.51,2.42)):
    glass(8.06,-20,z,3.93,h,3,4)
box("梯间横梁",8.06,-20.13,8.17,4.16,.17,.49,"stucco")
glass(8.06,-17.02,2.05,5.63,3.57,5,2)
glass(15.65,-16.88,7.21,4.61,3.62,3,4)
glass(15.65,-16.88,2.41,4.61,3.2,3,3)
for level in (2.41,6.76):
    for y in (-14,-6,2,10,17):
        glass(28.09,y,level,4.74,2.39,3,2,pi/2)
    for i in range(5):
        box("侧窗",-19.59,-12+6*i,level,3.85,.133,2.54,"darkpane",1,pi/2)
        for sign in (-1,1):
            box("背窗",sign*(1.97+3.8*i),16.87,level,2.95,.121,2.48,"darkpane",1)
data=export("021")
write("canteen.json",{k:v for k,v in data.items() if k.endswith("0")})
write("canteen-detail.json",{k:v for k,v in data.items() if not k.endswith("0")})
