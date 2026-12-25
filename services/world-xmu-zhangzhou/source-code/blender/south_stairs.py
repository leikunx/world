"""007/008. X1-10 locates two glazed stair returns beside a shallow
concave parapet. Module widths and heights use the existing wing frames.
The masonry courses and numbers of mullions remain estimates.
"""
import sys
from math import atan2, hypot
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from exterior_blocks import reset,box,export,write


def study(code,width,height,levels):
    reset(code)
    def part(name,x,z,w,d,a,b,finish,tier=0,rot=0):
        box(name,x,-z,(a+b)/2,w,d,b-a,finish,tier,rot)
    span=width-4.29
    part("红砖梯间",0,.37,span,6.877,0,height-.17,"brick")
    for s in [-1,1]:
        x=s*(width*.5-1.172)
        part("玻璃转角",x,0,2.324,8.11,.0,height,"aqua")
        for t in [-1,1]:
            for j in [-1,0,1]:
                part("窗梃",x+j*1.093,t*4.107,.089,.124,.022,height+.055,"trim",1)
        for j in range(9):
            part("侧框",x+s*1.15,j-4,.12,.093,.03,height,"trim",1)
        for k in range(levels+1):
            z=(height-.43)*k/levels
            part("玻璃栏板边梁",x,0,2.513,8.308,z,z+.391,"aqua")
            part("铝合金边",x,0,2.537,8.335,z+.31,z+.398,"trim",1)
    part("上平台天台",0,.211,span,6.93,height-.267,height+.065,"roof")
    part("东立面窗",0,3.85,3.72,.13,.29,height-.76,"darkpane")
    for k in range(levels):
        h=(height-.35)/levels
        part("东横梁",0,3.901,span,.159,k*h,k*h+.266,"stucco")
        part("西窄窗",0,-3.873,2.28,.733,k*h+.817,(k+1)*h-.481,"darkpane")
    for i in range(8):
        def point(t):
            return span*t/2,-4.029+.421*(1-t*t)
        x,z=point(i/4-1)
        u,v=point((i+1)/4-1)
        w=hypot(u-x,z-v)+.021
        angle=atan2(z-v,u-x)
        for color,y,h,d in [
            ("brick",0,height,.832),
            ("stucco",height-.03,.244,.927),
            ("trim",height*.926,.153,.882),
            ("stucco",height*.745,.206,.919),
            ("stone",.01,.36,.866)
        ]:
            part("弧形砖墙与白色压带",(x+u)*.5,(z+v)*.5,w,d,y,y+h,color,0,angle)
    return export(code)


if __name__=="__main__":
    write("south-stairs.json",{"007":study("007",15.75,16.90,4),
                               "008":study("008",16.26,20.59,5)})
