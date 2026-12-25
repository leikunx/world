"""006/097–099. X1 locates a 5 m wide second-storey connection.
X1-14 supplies a typical lower arcade and X1-13 the upper interior.
The wider opening for a transverse path, the number of bays, heights
and pier widths are estimates. They are not observations of each link.
"""
from math import pi,atan2,hypot
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
from exterior_blocks import box,reset,export,write

deck=4.06
stone=1.62
# Distances in the campus frame. The outer pair meet shorter spans.
spans=[
    ('097',-127.8,-107.1,3.1,[-127.8,-124.24,-120.68,-114.22,-110.66,-107.1]),
    ('098',-61.3,-31.1,-8.48,[-61.3,-57.9,-54.5,-51.1,-47.7,-41.3,-37.9,-34.5,-31.1]),
    ('006',31.1,60.9,-8.48,[31.1,34.5,37.9,41.3,47.7,51.,54.3,57.6,60.9]),
    ('099',104.45,132.52,3.1,[104.45,108.06,111.67,115.28,121.69,125.30,128.91,132.52]),
]
# A shallow segmental arch. Use the inverted profile in the same
# indexed extrusion as the residential gables.
profile=[[-.5,-.5],[.5,-.5]]+[[round(i/32,6),round(.5-.46*(1-(i/16)**2),6)] for i in range(16,-17,-1)]

def spandrel(obj):
    geo=obj.data
    if len(geo.vertices)>8:return
    geo.clear_geometry()
    vertices=[(-x,y,-h) for y in (-.5,.5) for x,h in profile]
    n=len(profile)
    faces=[tuple(range(n)),tuple(reversed(range(n,2*n)))]
    for j in range(n):
        k=(j+1)%n
        faces.append((k,j,j+n,k+n))
    geo.from_pydata(vertices,[],faces)
    geo.update()
    assert geo.polygons[0].normal.y<0

def study(code,left,right,z,axes):
    reset(code)
    c=(right+left)/2
    w=right-left
    box('通廊地砖',0,0,.018,w,3.73,.036,'stone')
    box('楼板',0,0,deck-.164,w,4.19,.328,'stucco')
    box('廊顶',0,0,deck+3.67,w,4.78,.24,'stucco')
    box('屋脊',0,0,deck+5.07,w,.3,.24,'roof')
    for sign in [-1,1]:
        z0=sign*1.86
        # A second pair at either end is shared with the wall of the wing.
        for x in axes:
            x-=c
            box('石质柱础',x,z0,.186,stone,.77,.372,'stone')
            box('石边',x,z0,1.664,1.46,.55,2.80,'trim')
            box('红砖柱身',x,z0,2.91,.95,.624,4.99,'brick')
            box('上层白柱',x,z0,deck+2.32,.928,.49,2.25,'stucco')
        for a,b in zip(axes,axes[1:]):
            x=(a+b)*.5-c
            pitch=b-a
            spandrel(box('砖拱与拱肩',x,z0,3.513,pitch-.92,.519,.986,'arch'))
            box('红墙裙',x,z0,deck+.407,pitch-.42,.32,.814,'brick')
            box('石窗台',x,z0,deck+.87,pitch-.41,.42,.15,'stone')
            box('圆石柱',x,z0,deck+1.967,.246,.246,2.11,'roundstone')
        # Both roof pitches descend to the eaves. Sliced in the
        # north-south section to keep the box instance convention.
        obj=box('琉璃瓦坡面',0,1.25*sign,deck+4.37,hypot(2.5,1.42),w,.12,'tiles',0,pi/2,-sign*atan2(1.42,2.5))
    export(code)
    return dict(id=code,span=[left,right,z],axes=axes)

if __name__=='__main__':
    write('gallery-links.json',dict(deck=deck,stone=stone,profile=profile,links=[study(*s) for s in spans]))
