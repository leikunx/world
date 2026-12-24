"""Build the 082 court hall and the 026 and 045 grandstands in Blender 4.5.

blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
        --python source-code/blender/sports.py
Metres, Z up. Entry normal -Y. The white model has no photographic textures.
The renderer reads repeatable size/pose groups so the same meshes serve at
gameplay scale and on the monochrome campus plan.
"""
import sys
from pathlib import Path
from math import cos, sin, pi, sqrt, atan2, hypot
sys.path.insert(0, str(Path(__file__).resolve().parent))
from exterior_blocks import box, reset, export, write

def tennis():
    reset('082')
    # Inferred from the XUJC plan. In Z-up space the building faces south.
    # The two glazed entrance leaves are shut, with a free approach under
    # the canopies. This is strictly an exterior study.
    box('场馆地坪',0,0,.09,40,39,.18,'stone')
    box('腰线',0,0,4.12,40.35,39.35,.44)
    box('挑檐',0,0,16.52,44.2,43.2,.45)
    box('檐边',0,0,16.78,44.35,43.35,.17,'stone')
    # Low red perimeter slopes surround a level roof, visible from the hill.
    for i in range(14):
        box('收分屋面',0,0,16.904+i*.1,43.6-i*.64,42.6-i*.64,.11,'tiles')
    box('平顶',0,0,18.3,34.8,33.8,.1,'roof')
    for j in range(4):
        a=j*pi/2
        half = 19.5 if j%2==0 else 20
        span= 40 if j%2==0 else 39
        bay=(span-3.0)/5
        def wall(label,u,v,z,w,d,h,slot='stucco',tier=0):
            return box(label,u*cos(a)+(half+v)*sin(a),u*sin(a)-(half+v)*cos(a),
                       z,w,d,h,slot,tier,angle=a)
        for i in range(6):
            wall('立柱',(i-2.5)*bay,0,8.17,.8,.56,16.34)
        for i in range(-2,3):
            u=bay*i
            opening=bay-.8
            wall('高窗',u,-.22,8.8,bay,.18,9.0,'glass')
            wall('窗上梁',u,0,13.55,bay,.56,.53)
            wall('檐下通风口',u,-.19,15.03,bay,.18,2.53,'shadow')
            wall('檐梁',u,0,16.14,bay,.52,.33)
            # Concave stepped shoulders at both ends of the upper window.
            for k in [-1,1]:
                for q in range(5):
                    h=.187
                    depth=.94-sqrt(max(0,.94**2-(.94-q*h-.5*h)**2))
                    wall('窗上圆角',u+k*(opening-depth)/2,0,13.306-h*(q+.5),depth,.52,h+.014)
                    wall('通风口圆角',u+k*(opening-depth)/2,0,13.8+h*(q+.5),depth,.5,h+.014)
            if j==0 and abs(i)==1:
                # Solid wall pieces around two recessed openings.
                wall('双扇门',u,-.42,1.69,3.7,.2,3.38,'glass')
                for k in [-1,1]:
                    wall('门旁砖墙',u+k*(bay+3.7)/4,.1,2.57,(bay-3.7)/2,.55,5.14,'brick')
                    wall('门套',u+k*1.97,.39,1.73,.27,.22,3.46)
                    wall('门把',u+k*.22,.01,1.53,.06,.21,.68,'steel',1)
                wall('门楣',u,.1,4.26,3.7,.55,1.78,'brick')
                wall('门额',u,.39,3.4,4.19,.22,.25)
                wall('雨篷',u,1.09,5.26,bay+.25,2.69,.3)
                for v in [-1,0,1]: wall('门梃',u+v*1.03,-.25,1.7,.09,.12,3.35,'steel',1)
            else:
                wall('地窗',u,-.22,2.07,bay,.17,3.91,'glass')
                wall('勒脚',u,.01,.33,bay,.35,.43,'stone')
        for s in (-1,1):
            u=s*(span/2-.81)
            wall('转角砖墙',u,0,7.47,1.77,.53,14.94,'brick')
            wall('角柱脚',u,.035,1.97,1.98,.69,3.94)
            wall('角柱冠',u,.05,14.86,2.13,.7,.44)
    return export('082')

def stand(north):
    code='026' if north else '045'
    reset(code)
    # Open stands. Break between benches is a stair aisle, not a wall.
    length,rows,span=(100,8,10) if north else (70,4,10)
    for i in range(rows):
        z=(i+1)*.34
        y=i*.82
        box('阶座',0,y,z/2,length,.82,z,'stone')
        for j in range(length//span):
            u=(j+.5)*span-length/2
            box('坐席',u,y+.23,z+.066,span-1.41,.39,.132,'bench')
            box('半级',u+span/2-.5,y-.56,z-.255,1,.3,.17,'stone',1)
    if north:
        # J21-04, J23-03: only five white sail bays are set above
        # the lake-side steps. The long tiled eave belongs to the hall.
        def beam(label, a, b, w, material):
            u,v,h=a
            x,y,z=b
            width=hypot(x-u,y-v)
            return box(label,(u+x)/2,(v+y)/2,(z+h)/2,
                       hypot(width,z-h)+.045,w,w,material,
                       angle=atan2(y-v,x-u),slope=atan2(z-h,width))
        for i in range(6):
            x=(i-2.5)*5.35
            box('背柱',x,6.54,4.91,.315,.33,9.82,'stucco')
            beam('斜撑',(x,6.54,5.22),(x,1.38,7.02),.22,'stucco')
            beam('悬挑',(x,6.54,7.6),(x,-1.96,6.91),.2,'stucco')
            beam('斜拉',(x,6.54,9.41),(x,-1.96,6.91),.086,'canopy')
            if i==5:continue
            beam('背梁',(x,6.54,9.25),(x+5.35,6.54,9.25),.159,'stucco')
            beam('檐边',(x,-1.96,6.91),(x+5.35,-1.96,6.91),.116,'canopy')
            for sign in [-1,1]:
                beam('张弦',(x+2.675*(sign+1),6.54,9.28),
                     (x+2.675,-1.96,6.91),.102,'canopy')
            # Thin sloping bands taper from the front beam towards
            # each high point. Keep the triangular gaps above open.
            for j in range(12):
                t=(j+.5)/12
                beam('遮阳膜',(x+5.35*t,-1.96,6.92),
                     (x+5.35*t,5.64,7.31+1.72*abs(2*t-1)),.452,'canopy')
    return export(code)

data={'tennis':tennis(), 'north':stand(True),'south':stand(False)}
# This is an instancing description of the white model. No scene geometry
# from the photographic or test archives is sent to the browser.
write('tennis-hall.json',data.pop('tennis'))
write('stands.json',data)
