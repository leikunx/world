"""Library forecourt. J04-02, EW54-15 and EW63-20 show three flights,
two round beds and a return ramp at each side. No measured cross section
is available. Retain the old centreline, pitch envelope and top datum.

The white study, detailed stonework, game silhouette and contact surfaces
share these cross sections. x is across the steps, z points to the gate.
"""
from math import pi, cos, sin
from pathlib import Path
import json

source = Path(__file__).resolve().parents[2] / 'data/survey/library-approach.json'


def layout():
    rows = []
    run = [i*.46+min(2,i//6)*1.26 for i in range(19)]
    for i, u in enumerate(run+[11.8,12.8,13.8,14.8,15.8,17.]):
        reach = 34.-13.*(u/17.)**2
        drop = reach**2/270
        rows.append(dict(x=reach, z=25.9-u, bow=drop,
                         level=min(i+1,18)*.17, slope=3.06*u/17))
    rows.append(dict(x=21., z=-.65, bow=0., level=3.06, slope=3.06))
    return dict(rows=[{k:round(v,6) for k,v in rec.items()} for rec in rows],
                lanes=5.32, segments=48, pot=[12.71,14.87,2.247])


def outline(row, t):
    return row['x']*t, row['z']-row['bow']*t*t


def side(row, t):
    return row['x']+t, row['z']-row['bow']


faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]


def build(spec, emit, fine=False):
    rows, lane=spec["rows"],spec["lanes"]
    def field(color,q,bottom,top,s=1):
        def ring(z):
            return [(x*s,-y,h) for (x,y),h in zip(q,z if isinstance(z,list) else [z]*4)]
        emit(color,ring(bottom)+ring(top),faces if s>0 else [f[::-1] for f in faces])

    n=spec["segments"]
    for k,(a,b) in enumerate(zip(rows,rows[1:])):
        h=a["level"]
        for j in range(n):
            p=2*j/n-1
            v=2*(j+1)/n-1
            quad=[outline(a,p),outline(a,v),outline(b,v),outline(b,p)]
            field("stone",quad,0,h-.05)
            # EW63-20, EW54-15, east (gate) terrace. The two stone
            # inlays run towards the doors. The paving at the lake is
            # on the other side of this building. Joint pitch is estimated.
            terrace = k >= 18
            aisle = terrace and j in (n//2-8,n//2+7)
            tone = "sand" if (j+2*k)%7 in (0,1) else "salt"
            if fine and terrace:
                # Use the same top elevation as the dry joint. Split the
                # flat landing into rows instead of stretching the last slab.
                count = max(1,round((a["z"]-b["z"])/.9))
                def line(t):
                    def pos(i):
                        return tuple((1-t)*m+t*q for m,q in zip(quad[i],quad[3-i]))
                    return [pos(0),pos(1)]
                for row in range(count):
                    edge = (row+.022)/count
                    field("joint",line(row/count)+line(edge)[::-1],h-.05,h)
                    color = "inlay" if aisle else "sand" if (row+j+k*3)%7 in (0,1) else "salt"
                    field(color,line(edge)+line((row+1)/count)[::-1],h-.05,h)
            else:
                field(tone,quad,h-.05,h)
            if fine:
                # Stagger slab ends on the riser. Flush paving joints and
                # a fine dark return below the dressed nosing.
                t=(p+v)*.5 if k%2 and not terrace else p
                if k<18:
                    field("edge",[(x,z+offset) for offset in (.006,-.013)
                                  for x,z in ([outline(a,p),outline(a,v)] if offset>0 else
                                              [outline(a,v),outline(a,p)])],h-.078,h-.052)
                field("joint",[outline(a,t),outline(a,t+.00053),
                               outline(b,t+.00053),outline(b,t)],h-.009,h+.003)
        for s in (-1,1):
            def strip(color,l,r,low,high):
                field(color,[side(a,l),side(a,r),side(b,r),side(b,l)],low,high,s)
            def ramp(offset):
                return [a["slope"]+offset]*2+[b["slope"]+offset]*2
            strip("ramp",0,lane,-.004,ramp(0))
            strip("stone",lane-.34,lane,ramp(-.01),ramp(.82))
            strip("salt",lane-.393,lane+.054,ramp(.82),ramp(.919))
            if k<24:
                curb=max(h,b["slope"])+.197
                strip("stone",0,.26,0,curb)
                strip("sand",-.026,.29,curb,curb+.082)
            if k<18:
                top=((k//3)+1)*.51+.41
                strip("stone",-4.25,-.014,0,top)
                strip("salt",-4.31,.014,top,top+.123)
                strip("green",-4.1,-.15,top+.123,top+.535)
            if fine:
                for frac in (.07,.93):
                    start=(lane-.96)*frac+.305
                    strip("stripe",start,start+.11,ramp(.002),ramp(.006))
                if k%3==0 and k<23:
                    q,m=side(a,lane-.306),side(b,lane-.315)
                    r=.076
                    ring=[(q[0]+u*r,q[1]+v*r) for u,v in [(-1,1),(1,1),(1,-1),(-1,-1)]]
                    field("edge",ring,a['slope']+.26,a['slope']+.62,s)
                if k in (4,16):
                    # One-way arrows visible in the published approach view.
                    center=(lane-.1)*.5
                    head=[side(a,center-.51),side(a,center+.51),
                          side(b,center+.026),side(b,center-.026)]
                    if s<0: head=[side(a,center-.026),side(a,center+.026),
                                  side(b,center+.51),side(b,center-.51)]
                    field("stripe",head,ramp(.001),ramp(.006),s)
    x,z,r=spec['pot']
    for sign in (-1,1):
        for color,lo,hi,ra,rb in [
                ("stone",2.18,3.67,r-.131,r),
                ("salt",3.67,3.85,r+.096,r+.115),
                ("green",3.85,4.145,r-.055,r-.09),
                ("green",4.145,4.396,r-.09,r-.42),
                ("green",4.396,4.557,r-.42,r-1.06)]:
            n=48
            v=[(x*sign+radius*cos(2*pi*i/n),-z+radius*sin(2*pi*i/n),h)
               for radius,h in [(ra,lo),(rb,hi)] for i in range(n)]
            f=[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
            f+=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
            emit(color,v,f)
