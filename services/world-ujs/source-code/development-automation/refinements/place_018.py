"""京江片区西侧球场. 京江底图乙, 京江模型乙 and 京江核图甲/乙.

Keep the two full court blocks next to each other along their shared axis.
Numbers and orientation follow the source. Heights, entrances, paint, mesh
pitch, wear and line widths are design estimates in campus model units.
"""
from math import hypot, pi, sin, cos, radians, ceil
from athletics import SCALE, ORIGIN, block, flat, strip, quad, painted_rectangle, arc, flecks

ANCHOR = ORIGIN
YAW = radians(-12.)
FRAME = (-578., 411., 7.8, 262.)
Z = 6.874
GREEN = "28554c"
PAINT = "eee7d7"
CONCRETE = ("cbb9a0", "c9b9a4", "c8b79e", "cebea9", "ccbea8", "c8b79c")
TENNIS = ("727965", "777e6a", "787c69", "747965", "727764")
BASKETBALL = ((-37., -74.4), (-81.8, 17.), (-81.8, 51.3))
TENNIS_CENTER = (-72.1, -56.3)


def pad(m, p, x, y, w, d, rows, cols, palette):
    # Subtle patchwork, backed by a solid base at the verge.
    block(p, x, y, w, d, 6.515, Z-.026-6.515, palette[0])
    for i in range(cols):
        for j in range(rows):
            a, b = x-w/2+(i+.5)*w/cols, y-d/2+(j+.5)*d/rows
            flat(p, a, b, w/cols, d/rows, Z, palette[int(m.rng.integers(len(palette)))])


def hoop(m, i, x, y, d):
    post = m.part(f"018-H{i} 后拉臂式篮架", 209, "post")
    top = m.part(f"018-R{i} 篮板与篮圈", 209)
    # Facing the playing area. A shallow steel box supports the backboard
    # only at its margins, keeping its centre open through to the opposite end.
    def pt(u, t, h):
        return ((x+u)*SCALE, (y+d*t)*SCALE, Z+h)
    def bar(u, t, h, w, dep, height, color):
        block(top, x+u, y+d*t, w, dep, Z+h, height, color)
    block(post, x, y+d*15.55, 1.04, 1.65, Z, .24, "547165")
    block(post, x, y+d*15.55, .44, .48, Z+.24, 2.27, GREEN)
    for side in (-1,1):
        top.beam(pt(side*.39,16.21,.24), pt(0,15.55,1.66), .054, "4c6a5d", 5)
        top.beam(pt(0,15.55,2.21), pt(.68*side,12.83,2.69), .053, GREEN, 5)
        top.beam(pt(0,15.55,2.51), pt(.73*side,12.83,3.21), .046, GREEN, 6)
        bar(.91*side,12.83,2.45,.085,.1,.92,"e4e2d3")
        bar(.29*side,12.79,2.58,.057,.06,.36,"e4e2d3")
    bar(0,14.18,2.45,.19,2.87,.16,GREEN)
    for h,w in ((2.42,1.91),(3.36,1.91),(2.58,.64),(2.94,.64)):
        bar(0,12.83,h,w,.10,.061,"f1f0e5")
    bar(0,12.73,2.51,.24,.31,.10,"bb4624")
    bar(0,12.55,2.515,.11,.32,.08,"be3d1c")
    def ring(j, h, r):
        t = j*2*pi/16
        return pt(r*cos(t),12.43+r*sin(t),h)
    for j in range(16):
        top.beam(ring(j,2.565,.237),ring(j+1,2.565,.237),.019,"c54917",5)
        if j%2==0:
            a, b = ring(j,2.556,.218), ring(j+1,2.235,.147)
            quad(top, [a, (a[0]+.016,a[1],a[2]),
                       (b[0]+.016,b[1],b[2]), b], "dfddcd")


def basketball(m):
    for i,(x,y) in enumerate(BASKETBALL):
        base = m.part(f"018-B{i+1} 水泥场面",208,"pave")
        p = m.part(f"018-L{i+1} 中圈与两端弧线",208)
        pad(m, base, x, y, 20., 34., 12, 7, CONCRETE)
        flecks(p, m.rng, x, y, 17, 31, Z+.009,
               ("c1ab90","bfa784","b9a482","c4b49f","d2c4ab"),85,.97)
        z = Z+.025
        painted_rectangle(p, x, y, 15, 28, .09, z, PAINT)
        flat(p, x, y, 15.7, .094, z, PAINT)
        arc(p, x, y, 1.8, .09, z, PAINT)
        for j,d in enumerate((-1,1)):
            hoop(m, 2*i+j+1, x, y, d)
            yc = y+8.2*d
            arc(p, x, yc, 1.8, .094, z, PAINT, steps=36)
            flat(p, x, yc, 4.9, .09, z, PAINT)
            for s in (-1,1):
                flat(p, x+s*2.45, y+d*11.1, .09, 5.8, z, PAINT)
                flat(p, x+s*6.6, y+d*12.515, .09, 2.97, z, PAINT)
                for h in (8.9, 9.85, 10.82, 11.92):
                    flat(p, x+s*2.59, y+d*h, .29, .092, z, PAINT)
            arc(p, x, y+12.43*d, 6.75, .09, z, PAINT,
                -pi*.5*d-1.36,2.72,46)
            arc(p, x, y+12.43*d, 1.25, .085, z, PAINT,
                -pi*.5*d-pi*.5,pi,18)


def fence(m):
    # High wire mesh around the two doubles blocks. Leave separate 2.8-wide
    # access gaps at the east baseline of each, away from the net supports.
    x,y = TENNIS_CENTER
    x0,x1,y0,y1 = x-18,x+18,y-38,y+38
    steel = m.part("018-F1 围网立柱和地槛",209,"barrier")
    wire = m.part("018-F2 透空横网竖丝",209)
    wind = m.part("018-F3 南侧蓝色风挡",209)
    def run(a,b):
        dx,dy = b[0]-a[0],b[1]-a[1]
        span = hypot(dx,dy)
        n = ceil(span/3.95)
        def at(t,h):
            return ((a[0]+dx*t)*SCALE,(a[1]+dy*t)*SCALE,Z+h)
        for j in range(n+1):
            steel.beam(at(j/n,0),at(j/n,3.38),.063,GREEN,5)
        steel.beam(at(0,.10),at(1,.10),.065,"34544c",5)
        for h in (1.72,3.29):
            wire.beam(at(0,h),at(1,h),.044,GREEN,6)
        for i in range(1,13):
            z = i*.254
            quad(wire,[at(0,z),at(1,z),at(1,z+.024),at(0,z+.024)],"385a4e")
        for j in range(1,n*10):
            t = j/(n*10)
            w = .028/span
            quad(wire,[at(t,.08), at(t+w,.08), at(t+w,3.3), at(t,3.3)],"294b41")
    run((x0,y0),(x0,y1))
    for a,b in ((y0,y0+3.3),(y0+6.1,y+3.3),(y+6.1,y1)):
        run((x1,a),(x1,b))
    for k in (y0,y,y1):
        run((x0,k),(x1,k))
    for i in range(10):
        xx = x0+(i+.5)*3.6
        block(wind, xx, y0-.1, 3.56, .06, Z+.11,.79,
              ("496889","476888","4e6f91")[i%3])


def tennis(m):
    x0, y0 = TENNIS_CENTER
    p = m.part("018-T0 旧绿球场缓冲带",208,"pave")
    pad(m, p, x0, y0, 36., 76., 20, 11, TENNIS)
    for i in range(4):
        x, y = x0+(-9,9)[i%2], y0+(-19,19)[i//2]
        lines = m.part(f"018-T{i+1} 双打线与发球区",208)
        net = m.part(f"018-M{i+1} 中网和边柱",209,"barrier")
        tape = m.part(f"018-W{i+1} 中网胶带和网丝",209)
        z = Z+.021
        flecks(lines, m.rng, x, y, 15, 32, Z+.012,
               ("737360", "81836c","68725d","737a66"),80,.94)
        painted_rectangle(lines,x,y,10.97,23.77,.112,z,PAINT)
        for s in (-1,1):
            flat(lines,x+s*4.115,y,.09,23.77,z,PAINT)
            flat(lines,x,y+s*6.4,8.22,.09,z,PAINT)
            flat(lines,x,y+s*11.74,.09,.26,z,PAINT)
            block(net,x+s*6.42,y,.16,.16,Z,1.01,GREEN)
        flat(lines,x,y,.09,12.8,z,PAINT)
        block(net,x,y,12.84,.09,Z+.035,.065,"242e29")
        for s in (-1,1):
            def point(t, h):
                return ((x+s*6.42*t)*SCALE, y*SCALE, Z+h*(.79+.17*t*t))
            for j in range(8):
                a,b=j/8,(j+1)/8
                tape.beam(point(a,1),point(b,1),.031,"e9e7d7",5)
                for k in range(1,6):
                    h=k/6
                    quad(tape,[point(a,h),point(b,h),point(b,h+.034),point(a,h+.034)],"333e36")
            for j in range(32):
                t=j/32
                quad(tape,[point(t,.06),point(t+.005,.06),point(t+.005,1),point(t,1)],"303d34")
    fence(m)


def detail(m):
    for slot in (208,209):
        m.replace(slot)
    basketball(m)
    tennis(m)
