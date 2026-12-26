"""Sculta-Pipe authoring helpers for the original Siming character studies.

Source dimensions are millimetres, X across the body, -Y forward, Z up.
Profiles, sheets, sweeps and solids are constructed by Sculta, never imported.
"""
from math import cos, sin, pi, radians
from pathlib import Path

SERVICE = Path(__file__).resolve().parents[3]
MODEL_DIR = SERVICE / 'models' / 'skyblade'
TAU = 2 * pi

# Tonal gypsum, not production materials. Recesses delineate eyes on a white face.
GYPSUM = {
    'porcelain': (.928, .913, .89),
    'robe': (.90, .905, .90),
    'fold': (.79, .815, .826),
    'under': (.685, .716, .74),
    'edge': (.975, .968, .938),
    'hair': (.665, .692, .721),
    'combed': (.747, .768, .789),
    'eye': (.96, .95, .926),
    'iris': (.435, .469, .482),
    'recess': (.255, .291, .323),
    'brow': (.365, .395, .415),
    'lip': (.817, .787, .77),
    'tool': (.815, .843, .862),
    'groove': (.57, .615, .657),
}


def n(x):
    return f'{x:.3f}'.rstrip('0').rstrip('.') if abs(x) >= .0005 else '0'


def tup(p):
    return '(' + ','.join(n(x) for x in p) + ')'


def ellipse(x, y, w, d, count=20, a=0):
    c, s = cos(radians(a)), sin(radians(a))
    for i in range(count):
        u, v = w * cos(TAU * i / count), d * sin(TAU * i / count)
        yield x + u*c - v*s, y + u*s + v*c


def interpolate(keys, steps=4):
    """Shape-preserving Hermite interpolation on non-uniform stations."""
    if steps == 1:
        return keys
    if any(a[0] >= b[0] for a, b in zip(keys, keys[1:])):
        raise ValueError(f'Unordered stations in {keys}')
    s = [[(v-u)/(b[0]-a[0]) for u,v in zip(a[1:],b[1:])] for a,b in zip(keys,keys[1:])]
    slopes = [s[0]]
    for a,b in zip(s,s[1:]):
        slopes.append([2*u*v/(u+v) if u*v>0 else 0 for u,v in zip(a,b)])
    slopes.append(s[-1])
    out = []
    for i,(a,b) in enumerate(zip(keys,keys[1:])):
        delta = b[0]-a[0]
        for k in range(steps):
            t = k/steps
            h0=(1+2*t)*(1-t)**2
            h1=t*t*(3-2*t)
            h2=t*(1-t)**2*delta
            h3=t*t*(t-1)*delta
            out.append((a[0]+delta*t, *(h0*p+h1*q+h2*m+h3*r for p,q,m,r in
                                               zip(a[1:],b[1:],slopes[i],slopes[i+1]))))
    return out+[keys[-1]]


def smooth_path(keys, steps=4):
    return [row[1:] for row in interpolate([(i,*p) for i,p in enumerate(keys)],steps)]


def ring_at(z, rows):
    for a,b in zip(rows,rows[1:]):
        if z <= b[0]:
            t=max(0,(z-a[0])/(b[0]-a[0]))
            return tuple((1-t)*u+t*v for u,v in zip(a[1:],b[1:]))
    return rows[-1][1:]


class Sculpture:
    def __init__(self, female, *, pilot=False):
        self.female=female
        self.name='lanyu' if pilot else 'tingxue' if female else 'lingchuan'
        self.scale=.936 if female else 1.
        self.group='Figure'
        self.after=''
        self.names=set()
        self.lines=[
            '# WORLD / XMU    Sea wind studies    '+('Lan Yu' if pilot else 'Shen Tingxue' if female else 'Xie Lingchuan'),
            '# Millimetres in the source. Z up, -Y front. Export with --strict --scene.',
            '# Standalone source. Rebuild the parameterized edition with source-code/sculta/skyblade/build.py.',
            'units("mm")',
        ]

    def section(self,group,after=''):
        self.group=group
        self.after=after
        self.lines.append('\n# '+group)

    def part(self,name,expr,mat='robe',soft=65,transform=''):
        if name in self.names:
            raise ValueError('Duplicate part '+name)
        self.names.add(name)
        ops = [expr]
        if transform:
            ops.append(transform)
        if self.after:
            ops.append(self.after)
        if self.scale!=1:
            ops.append('scale'+tup([self.scale]*3))
        ops.extend([f'smooth({soft})' if soft else 'flat()',
                    f'mat("{mat}",color={tup(GYPSUM[mat])},roughness=0.77)',
                    f'group("{self.name}/{self.group}")'])
        self.lines.append(name+' = '+'\n  | '.join(ops))

    def orb(self,name,center,radii,mat='robe',rot=None,count=20):
        cmd=f'sphere(1,segs={count},rings={max(8,count//2)}) | scale'+tup(radii)
        if rot is not None:
            cmd+=' | rot'+tup(rot)
        self.part(name,cmd+' | move'+tup(center),mat,89)

    def wire(self,name,points,r,mat='edge',steps=3):
        pts=smooth_path(points,steps)
        self.part(name,'tube(['+','.join(tup(p) for p in pts)+f'],r={n(r)})',mat,72)

    def sweep(self,name,points,w,d,mat='edge',tip=.065,segs=22):
        profile=','.join(tup(p) for p in ellipse(0,0,w,d,12))
        path=','.join(tup(p) for p in points)
        self.part(name,f'sweep([{profile}],bezier([{path}],segs={segs}),scale_end={n(tip)})',mat,77)

    def loft(self,name,sections,mat='robe',soft=65,axis='z',transform=''):
        """Create a closed Sculta solid from equal-size, matching cross sections."""
        sections=list(sections)
        if sections[0][0]>sections[-1][0]:
            sections.reverse()
        if any(a[0]>=b[0] for a,b in zip(sections,sections[1:])):
            raise ValueError('Section order in '+name)
        rings=',\n'.join('  ('+n(z)+',['+','.join(tup(p) for p in loop)+'])' for z,loop in sections)
        move={'x':'rot(0,90,0)','y':'rot(-90,0,0)','z':''}[axis]
        ops=' | '.join(filter(None,(move,transform)))
        self.part(name,'loft([\n'+rings+'\n],exact=true)',mat,soft,ops)

    def spindle(self,name,keys,mat='robe',axis='z',steps=3,count=16,soft=70,transform=''):
        """Each station = world x/y/z, two cross radii, optional sectional roll."""
        rows=[]
        for x,y,z,a,b,*rest in keys:
            u,v,w={'x':(-z,y,x),'y':(x,-z,y),'z':(x,y,z)}[axis]
            rows.append((w,u,v,a,b,rest[0] if rest else 0))
        if rows[0][0]>rows[-1][0]:
            rows.reverse()
        self.loft(name,[(t,ellipse(u,v,a,b,count,roll)) for t,u,v,a,b,roll in interpolate(rows,steps)],
                  mat,soft,axis,transform)

    def sheet(self,name,grid,thickness,mat='robe',soft=60,transform=''):
        rows=',\n'.join('  ['+','.join(tup(p) for p in row)+']' for row in grid)
        self.part(name,'sheet([\n'+rows+f'\n],t={n(thickness)})',mat,soft,transform)

    def ribbon(self,name,keys,mat='fold',thickness=5,trim=True,steps=4):
        """Endpoints of a textile strip specified by centre and directed half-width."""
        grid=[]
        for x,y,z,u,v,w in smooth_path(keys,steps):
            grid.append([(x+a*u,y+a*v,z+a*w) for a in (-1,-.5,0,.5,1)])
        self.sheet(name,grid,thickness,mat)
        if trim:
            self.wire(name+'_welt',[row[0] for row in grid],thickness*.58,'edge',1)

    def write(self,path):
        path.write_text('\n'.join(self.lines)+'\n',encoding='utf-8')
