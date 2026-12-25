"""White models for 033 and 065. Run with Blender 4.5 in background."""
import sys
from pathlib import Path
from math import cos, sin, pi
sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write


def golf():
    reset("033")
    # J21-06, J21-09, F21. Open on both sides. Stations are arranged
    # radially on the inside of the arc. Pitch and radius are estimates.
    pitch, radius = 3.52, 109
    def bay(i, v, z, label, w, d, h, material, level=0):
        a = -i*pitch/radius
        x, y = -(radius-v)*sin(a), (radius-v)*cos(a)-radius
        return box(label,x,y,z,w,d,h,material,level,angle=a)
    for i in range(-12,12):
        k = i+.5
        bay(k,0,.08,'弧形平台',3.72,11.6,.16,'stone')
        bay(k,3.16,.167,'击球区',3.57,5.1,.014,'deck')
        bay(k,4.17,.197,'击球垫',1.87,1.94,.046,'mat')
        bay(k,0,5.47,'挑檐',3.77,12.87,.27,'canopy')
        bay(k,0,5.65,'屋面',3.77,12.5,.12,'roof')
        # EW49-13 gives the field-side fascia, including the joint
        # between each pair of roof segments. The back is not shown.
        bay(k,6.39,5.56,'朝球道的蓝色收边',3.345,.17,.41,'bluecap')
        bay(k,6.402,5.345,'滴水沿',3.345,.177,.041,'canopy',1)
        bay(k,-6.39,5.56,'背缘',3.77,.17,.41,'stucco')
        bay(k,3.32,5.27,'条灯',.18,1.57,.13,'bulb',1)
        bay(k,-2.16,5.27,'条灯',.18,1.57,.13,'bulb',1)
        for j in range(3):
            bay(k+(j-1)*.32,6.24,.039,'排水盖板',1.024,.72,.078,'stone',1)
        for sign in (-1,1):
            t = k+sign*.13
            bay(t,-4.23,.57,'座面',.58,.54,.09,'canopy',1)
            bay(t,-4.45,.8,'椅背',.58,.08,.48,'canopy',1)
            for delta in [-.054,.054]:
                bay(t+delta,-4.23,.34,'椅脚',.046,.47,.36,'steel',2)
        bay(k+.36,3.01,.245,'球筐',.41,.59,.142,'tray',2)
        bay(k+.36,3.01,.318,'球',.34,.52,.03,'canopy',2)
    for i in range(-12,13):
        bay(i,0,5.11,'横梁',.19,12.75,.49,'stucco')
        if i%2==0:
            for v in [0,-5.3]:
                bay(i,v,2.58,'方柱',.59,.59,4.84,'stucco')
                bay(i,v,.284,'柱脚',.65,.65,.248,'stone')
        bay(i,4.05,.677,'分隔网',.055,2.22,.86,'screen')
        for v in [2.91,5.19]:
            bay(i,v,.64,'隔架脚',.066,.066,.94,'steel',1)
            bay(i,v,.199,'隔架底座',.39,.12,.05,'steel',1)
        bay(i,4.05,1.134,'隔架横管',.066,2.34,.065,'canopy',1)
        for j in (-1,1):
            bay(i,4.05+j*1.14,.353,'镀锌脚套',.082,.074,.247,'trim',1)
            for k in range(4):
                bay(i,4.05+j*(.24+k*.22),1.079,'帘布扣',.074,.058,.085,'steel',2)
    write("range.json",export("033"))


def pavilion():
    reset('065')
    # J07-03/04/11. Local front looks down the central stair. No solid
    # cap over the central grille. The flanking narrow panels are glazed.
    for s in (-1,1):
        for t in (-1,1):
            for y in (-2.86,2.86):
                x=s*(4.21+t*1.36)
                box('圆柱',x,y,2.19,.37,.37,4.38,'roundwood')
                box('柱脚',x,y,.104,.49,.49,.208,'stone')
                box('柱头',x,y,4.03,.57,.57,.48,'timber')
        for x in (2.86,5.55):
            box('纵梁',s*x,0,4.44,.29,8.03,.41,'frame')
        box('侧翼玻璃',s*4.2,0,4.29,2.38,6.04,.058,'glass')
        for y in (-2.86,2.86):
            box('边枋',s*4.21,y,4.13,4.33,.34,.43,'frame')
            box('侧凳',s*4.21,y,.51,2.61,.55,.135,'timber')
        for q in range(7):
            x = 2.84+.538*q
            box('挑椽',s*x,0,4.89,.164,8.89,.232,'frame')
            for v in (-1,1):
                box('椽头',s*x,v*4.31,5.016,.164,.56,.064,'canopy')
        for y in (-3.77,3.77):
            # Thin, faceted crest beams arch upward at their ends.
            for q in range(6):
                x=3.03+q*.56
                box('翼角',s*x,y,4.75+.038*(x-3)**2,.59,.19,.27,
                    'trim',angle=0,slope=.076*s*(x-3))
    for y in (-3.24,-2.68,-.78,.78,2.68,3.24):
        box('横枋',0,y,3.94,6.22,.245,.352,'frame')
    for x in (-2.38,-1.37,1.37,2.38):
        box('长椽',x,0,4.33,.135,7.66,.462,'frame')
    for q in range(-9,10):
        box('明格栅',0,q*.394,4.634,5.63,.17,.179,'frame')
    for y in (-3.79,3.79):
        for q in range(-5,6):
            x = q*.453
            box('中脊挑梁',x,y,5.57+.061*x*x,.47,.19,.274,'trim',slope=.122*x)
        for s in (-1,1):
            box('脊下小柱',s*.99,y,5.036,.133,.174,1.056,'frame')
    box('匾框',0,-3.494,3.617,3.17,.13,1.092,'timber')
    box('蓝漆匾面',0,-3.571,3.617,2.963,.045,.891,'plaque')
    write("summit.json",export("065"))


selected = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
if not selected or "033" in selected:
    golf()
if not selected or "065" in selected:
    pavilion()
