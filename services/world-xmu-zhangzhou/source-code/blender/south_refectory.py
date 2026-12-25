"""044. J22-03 shows two banks of steps, three planted breaks,
a white open gallery, a blue glazed cylinder to the right and a
cream overhang. P and M disagree on dimensions. Keep the registered
dining axis, estimate the module lengths from the front elevation.
"""
from math import pi,cos,sin,tan
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from exterior_blocks import reset,box,export,write

code='044'
reset(code)
rise,steps,run=.154,9,.387
front=26.59
deck=rise*steps
join=round(front-steps*run,4)
tower=(9.67,20.45,3.063)
pots=[-11.81,-4.82,2.24]
left,right=-12.14,6.43
walls={}
counts={}

def part(name,x,z,w,d,a,b,finish='stucco',detail=0,yaw=0,solid=False):
    box(name,x,-z,(a+b)*.5,w,d,b-a,finish,detail,yaw)
    key=finish+str(detail)
    i=counts.get(key,0)
    counts[key]=i+1
    if solid or (detail==0 and finish in ("canopy","stucco","soffit") and (a+b)*.5>=2.4):
        walls.setdefault(key,[]).append(i)

def polar(name,t,r,w,d,a,b,finish,detail=0,solid=False):
    part(name,sin(t)*r,cos(t)*r,w,d,a,b,finish,detail,t,solid)

def belt(name,r0,r1,a,b,finish,start,end,n,detail=0,solid=False):
    span=2*r1*tan((end-start)/(2*n))
    for k in range(n):
        t=start+(end-start)*(k+.5)/n
        polar(name,t,(r0+r1)/2,span,r1-r0,a,b,finish,detail,solid)

# A recessed drum with a continuous return. The 20-sided white shell
# is clad in a finer 48-bay window grid at run time.
part('圆形楼体',0,0,38.61,38.61,0,15.45,'rounddark')
belt('外窗',19.06,19.62,0,15.48,'darkpane',0,2*pi,48,solid=True)
for i in range(4):
    h=deck+3.57*i
    belt('圆厅白梁',19.47,20.45,h-.41,h+.19,'stucco',.311,2*pi-.779,28)
    belt('白廊栏板',19.5,20.27,h+.16,h+.51,'stucco',.311,2*pi-.779,28,1)
belt('石座',19.42,20.46,0,deck-.36,'aggregate',.311,2*pi-.779,28,solid=True)
for i in range(28):
    t=.313+(2*pi-1.091)*i/28
    polar('白柱',t,20.12,.55,1.113,0,15.47,'stucco',solid=True)
    for k in range(1,4):
        polar('竖框',t+k*(2*pi-1.091)/112,19.649,.085,.139,deck,15.14,'trim',1)

# The white ring carries a lighter segmented roof. Leave the slots
# between the spokes open to the sky. Preserve the glazed central cap.
belt('檐圈',17.23,20.98,15.32,15.69,'stucco',0,2*pi,36)
part('顶层天窗',0,0,34.93,34.93,15.35,15.52,'rounddark')
part('天窗顶盖',0,0,18.26,18.26,16.46,16.89,'roundgranite')
for i in range(28):
    t=i*pi/14
    polar('天窗支架',t,13.28,.225,9.32,15.46,16.55,'canopy')
for i in range(3):
    r=10.71+2.82*i
    belt('采光顶横圈',r-.11,r,15.88,16.19,'steel',0,2*pi,28,1)

# Warm white outer awning and its open gap to the skylight.
for r0,r1,a,b,shade in [(20.27,25.38,16.92,17.196,'soffit'),
                        (25.27,25.48,16.84,17.234,'canopy'),
                        (20.13,20.42,16.77,17.237,'canopy'),
                        (19.5,21.64,11.96,12.28,'stucco'),
                        (19.57,21.64,8.37,8.916,'stucco')]:
    belt('环状挑架',r0,r1,a,b,shade,-.832,.29,14)
for i in range(9):
    t=-.832+i*1.122/8
    polar('檐下肋',t,22.47,.127,6.01,16.69,16.99,'canopy')
    polar('上廊柱',t,21.367,.374,.53,8.173,16.955,'stucco')
for k in range(3):
    belt('上沿栏杆',21.13,21.23,12.49+k*.28,12.54+k*.28,'steel',-.78,.29,14,1)
    belt('次层横框',19.56,19.79,9.14+k*.66,9.235+k*.66,'trim',-.78,.29,14,1)
for k in range(25):
    polar('玻璃窗竖框',-.78+k*1.07/24,19.649,.094,.121,8.77,12.15,'trim',1)
    polar('上层防护',-.78+k*1.07/24,21.17,.063,.074,12.25,13.133,'steel',1)

# The actual front landing is approached from a wide, level public apron.
part('大厅石台',.5*(left+right),.5*(join+14.8),right-left,join-14.8,0,deck,'aggregate')
for k in range(steps):
    z=front-(k+.5)*run
    h=(k+1)*rise
    part('灰色踏面',(left+right)/2,z,right-left,run,0,h,'stone')
    part('花岗岩防滑条',(left+right)/2,z+run/2-.029,right-left,.057,h-.016,h+.003,'border',1)
    for x in pots:
        part('阶边种植槽',x,z,.616,run,0,h+.12,'aggregate',solid=True)
        part('深色压边',x,z,.65,run,h+.077,h+.156,'border')
        part('红叶矮灌',x,z,.536,run+.015,h+.147,h+.349,'hedge')
# Porch threshold and the three sections of the storey-high glazing.
part('门厅',-2.87,19.96,17.06,4.92,deck,8.18,'darkpane',solid=True)
part('门楣',-2.87,22.54,17.34,.94,7.474,8.61,'stucco',solid=True)
part('入口横梁',-2.87,22.489,16.95,.298,3.93,4.344,'trim')
for i in range(16):
    part('门框',-11.29+i*1.124,22.457,.067,.117,deck,7.51,'steel',1)
for x in [-9.565,-5.94,-2.57,1.07,4.53]:
    for ell in [-1,1]:
        part('玻璃门拉手',x+ell*.112,22.569,.038,.083,2.249,3.023,'trim',1)
for x in [-11.29,-6.17,-1.77,5.22]:
    part('圆形门柱',x,22.71,.649,.649,deck,7.63,'roundgranite',solid=True)
    for k in range(1,4):
        part('分格',x,22.71,.665,.665,deck+1.483*k,deck+1.483*k+.05,'roundstone',1)
    part('首层白柱',x,22.67,.436,.455,8.37,17.,'stucco')
    part('柱后连梁',x,20.47,.429,4.32,8.29,8.61,'stucco')
# A square return and left-side gallery lead back to the short wing.
for j in range(3):
    y=deck+3.566*j
    for x,z,w,d in [(-15.92,16.77,8,4.2),(-19.92,9.5,4.66,12.79),(-21.44,3.21,5.7,3.28)]:
        part('侧廊',x,z,w,d,y-.365,y,'canopy')
        part('白栏',x,z+d*.5,w,.314,y-.16,y+.724,'stucco',solid=True)
    part('左连廊',-13.21,18.04,3.684,2.817,y-.41,y,'stucco')
    part('左廊边梁',-13.21,19.46,3.684,.32,y-.17,y+.482,'stucco',solid=True)
    part('玻璃筒接廊',6.67,20.44,5.51,4.35,y-.34,y,'canopy')
    part('右廊边梁',6.67,22.61,5.51,.394,y-.21,y+.711,'stucco',solid=True)
for x,z in [(-12.26,18.86),(-19.59,18.86),(-21.91,15.78),(-21.91,3.26)]:
    part('方柱',x,z,.558,.558,0,9.25,'stucco',solid=True)
part('左侧花台',-16.85,20.37,8.59,2.84,0,1.414,'aggregate',solid=True)
part('种植池',-16.85,20.37,8.76,2.93,1.41,1.524,'stone')
part('绿篱',-16.85,20.37,8.13,2.26,1.509,1.963,'mat')

x,z,r=tower
part('玻璃圆筒',x,z,2*r,2*r,.93,15.13,'roundblueglass')
part('灰石台',x,z,2*r+.21,2*r+.21,0,.89,'roundstone')
part('筒底',x,z,2*r+.24,2*r+.24,.86,1.39,'roundgranite')
for k in range(4):
    for h in [1.826,3.272,3.576]:
        level=h+3.517*k
        part('玻璃横框',x,z,2*r+.044,2*r+.044,level,level+.074,'roundtrim',1)
parts=export(code)
assert all(len(parts[k])==n for k,n in counts.items())
write('south-refectory.json',dict(parts=parts,walls=walls,rise=rise,steps=steps,run=run,front=front,
      left=left,right=right,join=join,planters=pots,tower=tower))
