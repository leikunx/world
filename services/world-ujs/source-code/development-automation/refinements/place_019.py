"""京江田径场. Use 京江底图甲 for the signed bearing and left extension,
京江模型甲 for the apron and 京江核图丙 for the six goal frames. Materials,
lining, path widths and goal sizes below are estimates, not field measurements.
"""
from math import cos, sin, pi, radians
from athletics import ORIGIN, SCALE, quad, flat, strip, block, painted_rectangle, arc, flecks

ANCHOR = ORIGIN
YAW = radians(11.64)
FRAME = (*ANCHOR, 7.9, 318.)
Z = 6.865
RUBBER = ("a94840", "a2413b", "ac473e", "9f3d37")
MARK = "d8bca8"
CEMENT = "aba89b"


def retire_old_track(m):
    for slot in (191, 205, 206, 207):
        m.replace(slot)
    # Four old lamp assemblies are in the final four 576-face blocks of a
    # multi-site group. Do not cut any of the Xishan or Dongshan hardware.
    m.cut(211, 11834, 2304)
    # Remove the obsolete track-side strip and its curb. The bordering road,
    # crossing and outer sidewalk remain in the original source ranges.
    for start, length in ((112160, 1088), (171034, 1857), (181035, 97)):
        m.cut(193, start, length)
    # The triangulator isolated a small infill where the old east ramp
    # touched the bend. The seven faces would float above the new verge.
    for start, length in ((181554, 3), (181639, 2), (181734, 1), (181826, 1)):
        m.cut(193, start, length)
    for start, length in ((117817, 101), (118041, 101), (118188, 82),
                          (118299, 63), (118408, 64), (118488, 754),
                          (119242, 94), (119436, 113), (119648, 18),
                          (119680, 44), (119756, 45)):
        m.cut(194, start, length)


def oval(p, r0, r1, z, colors, count=60):
    """Concentric strips with common vertices on every tangency."""
    for end in (0, 1):
        sign = 1 if end == 0 else -1
        for i in range(count):
            a, b = pi*(end+i/count), pi*(end+(i+1)/count)
            pts = [(SCALE*r*cos(t), SCALE*(sign*41+r*sin(t)), z)
                   for r, t in ((r1, a), (r1, b), (r0, b), (r0, a))]
            quad(p, pts, colors[(i//5+end)%len(colors)])
        x = sign*(r1+r0)*.5
        for i in range(10):
            flat(p, x, -36.9+8.2*i, r1-r0, 8.2, z, colors[(i+end)%len(colors)])


def track(m):
    base = m.part("019-01 双弯道与西直道", 205, "pave")
    lane = m.part("019-02 褪色分道线与起跑位", 205)
    drainage = m.part("019-03 外沟与格栅", 205)
    apron = m.part("019-04 环场步道与东侧通道", 207, "pave")
    # The infield and curve interiors share a continuous rubber base.
    flat(base, 0, 0, 69.6, 82, Z, "9f3834")
    for side in (-1, 1):
        for i in range(60):
            a, b = pi*i/60, pi*(i+1)/60
            base.mesh([(0., side*41*SCALE, Z)] + [
                (side*34.8*SCALE*cos(t), side*(41+34.8*sin(t))*SCALE, Z) for t in (a, b)
            ], [(0, 1, 2)], ("9e3934", "9d3d37", "a54239")[(i//3+1)%3])
    # Six narrow, worn lanes are provisional. Keep the western extension
    # level with the straights. It is not a second track or a canopy.
    for i in range(6):
        oval(base, 34.8+1.2*i, 36+1.2*i, Z, (RUBBER[i%4], RUBBER[(i+1)%4]))
    for i in range(7):
        r = 34.8+1.2*i
        for side in (-1, 1):
            arc(lane, 0, side*41, r, .078, Z+.022, MARK, 0 if side == 1 else pi, pi, 72)
            flat(lane, side*r, 0, .078, 82, Z+.022, MARK)
        flat(lane, -r, 58.5, .078, 35, Z+.036, MARK)
    flat(base, -38.4, 58.5, 7.2, 35, Z+.012, "a13d37")
    for y in (-40.75, 9.5, 41, 75.8):
        flat(lane, -38.4, y, 7.35, .15, Z+.044, "e0cbb4")
    for i in range(6):
        flat(lane, 35.4+i*1.2, -40+i*3.68, 1.2, .14, Z+.033, "d4bbac")
        flat(lane, -35.4-i*1.2, 68-i*2.96, 1.2, .09, Z+.042, "cda99b")
    oval(apron, 42., 43.28, Z-.012, (CEMENT, "b4b2a5"))
    oval(drainage, 42.08, 42.44, Z+.007, ("716c64",))
    for side in (1, -1):
        for j in range(48):
            flat(drainage, side*42.26, (j-23.5)*1.72, .34, .085, Z+.017, "424244")
    # Cover the gap between the two eastern edges of the old path and the
    # new track. This connector appears in the survey near the zebra crossing.
    strip(apron, (42.9, -30.), (64., -31.), 3.6, Z-.026, "bcb8aa")
    strip(apron, (-35.8, 75.3), (-20., 96.), 3.1, Z-.026, "bfb9aa")
    strip(apron, (-20., 96.), (-16., 117.), 3.1, Z-.026, "bfb9aa")


def inner(m):
    bed = m.part("019-05 浅色内场与斑驳面层", 205, "pave")
    seams = m.part("019-06 内场界线与磨损", 205)
    # The two shallow corners follow the inside of the surrounding bend.
    def boundary(y):
        return min(34., (34.35**2-max(abs(y)-41, 0)**2)**.5)
    for i in range(52):
        y1, y2 = -52+i*2., -50+i*2.
        for j in range(17):
            a, b = j*2/17.-1, (j+1)*2/17.-1
            shade = ("cfcfc8", "c9cbc5", "d2d2cc", "cbcfcc", "cdcec6")
            c = shade[int(m.rng.integers(len(shade)))]
            pts = [(boundary(y)*x*SCALE, y*SCALE, Z+.014)
                   for x, y in ((a, y1), (b, y1), (b, y2), (a, y2))]
            quad(bed, pts, c)
    flecks(seams, m.rng, 0, 0, 62, 98, Z+.026, ("bfc4bd", "c6c9c3", "d6d5cb", "cccabe"), 350, 1.07)
    for x, y in ((-8, 0), (7, 46), (-2, -44), (25, 23), (-29, -14)):
        flecks(seams, m.rng, x, y, 4, 7, Z+.032, ("aeb293", "afb4a4", "b8bcaf"), 16, .88)
    paint = "e4dfcc"
    painted_rectangle(seams, 0, 0, 64, 100, .105, Z+.041, paint)
    flat(seams, 0, 0, 64, .11, Z+.041, paint)
    arc(seams, 0, 0, 9.15, .105, Z+.042, paint, steps=60)
    for side in (-1, 1):
        for w, d in ((40.32, 16.5), (18.32, 5.5)):
            for end in (-1, 1):
                flat(seams, end*w/2, side*(50-d/2), .12, d, Z+.041, paint)
            flat(seams, 0, side*(50-d), w, .12, Z+.041, paint)
        arc(seams, 0, side*39, 9.15, .11, Z+.041, paint,
            -pi*.5+(0 if side>0 else pi)-.925, 1.85, 20)


def goals(m):
    # Side goals have a smaller opening. No full-height opaque back panels.
    for i, (x, y, outward, width, h) in enumerate((
        (0, -51.5, (0,-1), 7.32, 2.05), (0, 51.5, (0,1), 7.32, 2.05),
        (-33.5, -26, (-1,0), 4.9, 1.65), (-33.5, 26, (-1,0), 4.9, 1.65),
        (33.5, -26, (1,0), 4.9, 1.65), (33.5, 26, (1,0), 4.9, 1.65)
    )):
        frame = m.part(f"019-G{i+1} 球门立柱和框架", 206, "barrier")
        net = m.part(f"019-N{i+1} 侧撑与稀疏挂网", 191, "net")
        a, b = outward
        def at(u, v, z):
            return ((x+u*b+v*a)*SCALE, (y-u*a+v*b)*SCALE, Z+.025+z)
        radius = .065 if i<2 else .055
        w = width*.5
        for u in (-w, w):
            frame.beam(at(u,0,0), at(u,0,h), radius, "efede0", 8)
            frame.beam(at(u,0,0), at(u,1.25,0), .043, "acb3ac", 6)
            net.beam(at(u,1.25,0), at(u,.55,h), .04, "a6aaa0", 6)
            net.beam(at(u,.55,h), at(u,0,h), .044, "e1e4de", 6)
        frame.beam(at(-w,0,h), at(w,0,h), radius, "f0ece2", 8)
        # A continuous lower rail anchors the mesh. The crossbar over the
        # mouth remains overhead. The net rakes inward towards the roof.
        frame.beam(at(-w,1.25,0), at(w,1.25,0), .036, "a6aaa0", 6)
        net.beam(at(-w,.55,h), at(w,.55,h), .034, "b4b7aa", 6)
        # Transparent open grid drawn with double-sided strips, not a texture.
        for j in range(1, 18):
            u = -w+j*width/18
            quad(net, [at(u+dx,v,z) for dx,v,z in
                       ((-.011,1.25,0),(.011,1.25,0),(.011,.55,h),(-.011,.55,h))], "9fa598")
        for j in range(1, 9):
            z = j*h/9
            quad(net, [at(u, 1.25-.7*d/h, d) for u,d in
                       ((-w,z-.009),(w,z-.009),(w,z+.009),(-w,z+.009))], "8e978b")


def trees(m):
    # The two map layers show tree bands, with a footpath opening to the
    # east at the crossing. Individual positions and species are estimates.
    trunks = m.part("019-07 场外林带树基", 207, "stem")
    branches = m.part("019-08 林带分叉主干", 207)
    leaves = m.part("019-09 东西林带树冠", 207)
    tones = (("49602f", "5c7338", "768843", "6b7f3c"),
             ("465c31", "405832", "596e37", "6c8344"),
             ("817943", "8b803e", "a57e3b", "ab8839"))
    rng = m.rng
    stations = [(47.4, y) for y in (-22, -14, -7, 0, 8, 15, 22, 28, 35, 42, 49)]
    stations += [(-47.8, y) for y in (-30, -22, -14, -5, 3, 11, 19, 27, 34, 41, 49, 56)]
    stations += [(-10, 88), (0, 88), (12, 86), (22, 82), (30, 76), (39, 65),
                 (-26, -83), (-18, -87), (12, -88), (23, -82)]
    for i, (x, y) in enumerate(stations):
        x, y = x*SCALE+rng.uniform(-.55, .55), y*SCALE+rng.uniform(-.65, .65)
        base = 6.52
        h = rng.uniform(5.6, 9.)
        joint = (x, y, base+1.46)
        fork = (x+.18, y-.25, base+.51*h)
        trunks.beam((x, y, base), joint, .19, "dfd7bf", 5)
        branches.beam(joint, fork, .17, "625343", 5)
        palette = tones[i%2 if i%6 else 2]
        for j in range(3):
            t = 2*pi*j/3 + .81*i
            dist = rng.uniform(.78, 1.63)
            end = (x+dist*cos(t), y+dist*sin(t), base+h-rng.uniform(.8, 1.8))
            branches.beam(fork, end, .11, "685241", 5)
            w = rng.uniform(1.65, 2.46)
            leaves.crown(*end, w, w*.95, w*1.22, palette, 8, 5, .15)
        leaves.crown(x+.1, y, base+h, 1.65, 1.67, 1.9, palette, 7, 4, .16)


def floodlights(m):
    # 场地更新01 confirms lighting, but does not establish the fixture count
    # or coordinates. Preserve the four-mast pattern and height of the original
    # white model, adjusting their offsets to the new track and tree lines.
    for i, (side, end) in enumerate(((-1,-1),(1,-1),(-1,1),(1,1)), 1):
        x, y = side*45.7, end*53.
        base = m.part(f"019-P{i} 投光灯混凝土基座", 206, "barrier")
        pole = m.part(f"019-F{i} 投光灯杆与横梁", 191)
        lamps = m.part(f"019-L{i} 朝场内的投光灯组", 191)
        block(base, x, y, 1.47, 1.47, 6.48, .78, "a39f91")
        block(base, x, y, 1.25, 1.25, 7.26, .09, "c3c1b3")
        block(pole, x, y, .82, .82, 7.35, .08, "646b70")
        def at(u, v, z):
            return ((x-u*side)*SCALE, (y+v)*SCALE, z)
        for a,b,w in ((7.43,8.74,.255),(8.74,17.5,.183),(17.5,26.82,.139)):
            pole.beam(at(0,0,a), at(0,0,b), w, "a4a9a9", 10)
            pole.beam(at(0,0,b-.09), at(0,0,b+.035), w+.045, "757f84", 10)
        for d in (-1,1):
            pole.beam(at(0,0,24.6), at(0,d*2.05,26.61), .054, "888e8e", 6)
        for z in (26.75,27.77):
            pole.beam(at(0,-2.69,z), at(0,2.69,z), .091, "848989", 8)
            for j in range(4):
                v = (j-1.5)*1.32
                block(lamps,x-.22*side,y+v,.44,1.22,z-.44,.87,"3d4a53")
                block(lamps,x-.464*side,y+v,.075,1.054,z-.356,.692,"d8e2db")
                block(lamps,x-.502*side,y+v,.015,1.051,z-.037,.047,"879493")
        pole.beam(at(0,0,26.7),at(0,0,28.5),.09,"8f9897",8)


def detail(m):
    retire_old_track(m)
    track(m)
    inner(m)
    goals(m)
    trees(m)
    floodlights(m)
