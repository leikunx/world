"""Three separate rows by the gym. The public campus model is a C reference.

The roof corners in 东区住宅01 constrain length, pitch orientation and spacing.
Six levels, window subdivision, service bays and colours are estimates. Each
address keeps its own white-model ID and its own export in campus coordinates.
"""
from math import radians

YAW = radians(8)
# Keep the two original approach streets passable. In particular, do not
# extend the northern bar into the channel or the southern bar into the gym.
ROWS = {
    "253": ((529.2, -604.5), 57., 155, (39928, 360), (102760, 880), 1550),
    "255": ((532.1, -633.4), 57., 157, (40288, 480), (103640, 1440), 1570),
    "259": ((535.7, -663.2), 60., 161, (40768, 336), (105080, 960), 1620),
}
BASE = .24
STOREY = 3.12
EAVE = BASE + 6*STOREY
FRAME = "e3e1d8"
GLASS = ("688398", "596e7a", "53697b", "77919f", "66737d", "46617b")


def panel(part, x, y, z, w, h, rgb, face=-1, end=False):
    """Vertical plane with the facing normal pointing outside the wall."""
    a, b = x - w/2, x + w/2
    pts = [(a,y,z), (b,y,z), (b,y,z+h), (a,y,z+h)]
    if end:
        pts = [(u,v,t) for v,u,t in pts]
    part.mesh(pts, [(0,1,2,3) if (face < 0) != end else (3,2,1,0)], rgb)


def pane(part, x, y, z, w, h, cols, seed, face=-1, end=False):
    # Slender pale reveals, a grey sill and individual panes set in the frame.
    panel(part, x, y, z-.055, w+.12, h+.1, "918d86", face, end)
    panel(part, x, y+face*.024, z, w, h, FRAME, face, end)
    for j in range(cols):
        offset = ((j+.5)/cols-.5)*w
        panel(part, x+offset, y+face*.047, z+.073, w/cols-.069, h-.15,
              GLASS[(seed+3*j+j//3) % len(GLASS)], face, end)


def structure(m, slot, span):
    p = m.part(m.pid+"-01 主楼与勒脚", slot, "wall")
    p.block(0, 0, -.26, span-.64, 8.18, EAVE+.26, "eee6d6")
    p.block(0, 0, -.25, span-.52, 8.29, .81, "939797")
    p.block(0, 4.09, .56, span-.65, .04, EAVE-.56, "ded1cc")
    # Balcony enclosures run down to the plinth. Reserve their projection
    # under every floor without filling the recess between adjacent stacks.
    grids = m.part(m.pid+"-02 南面封阳台与侧窗", slot)
    rear = m.part(m.pid+"-03 北窗与山墙", slot)
    pipes = m.part(m.pid+"-04 竖管与空调机架", slot)
    bay = (span-1.2)/4
    for j in range(4):
        x = bay*(j-1.5)
        width = bay*.56
        # Glazed sunrooms with a continuous precast apron at each level.
        p.block(x, -4.66, -.26, width, 1.26, EAVE+.24, "ece8db")
        for storey in range(6):
            sill = BASE + STOREY*storey
            seed = j*3 + storey + int(m.pid)
            grids.block(x, -4.77, sill+.065, width+.16, 1.35, .19, "d5d4c9")
            pane(grids, x, -5.31, sill+1.02, width-.34, 1.75, 8, seed)
            for k in (-1, 1):
                pane(grids, -4.71, x+k*(width/2+.02), sill+1.02, .98, 1.75, 1,
                     seed+k, k, True)
                pane(grids, x+k*bay*.385, -4.116, sill+1.03, 1.62, 1.55, 2, seed+k)
            # The north side has repeated wide/narrow pairs and small windows.
            for k, (u, wide) in enumerate(((-.393,1.32),(-.227,1.06),(0.,2.06),
                                          (.212,1.19),(.393,1.88))):
                if k==2 and storey==0:
                    continue
                pane(rear, x+u*bay, 4.14, sill+1.05, wide, 1.52,
                     2 if wide>1.25 else 1, seed+k, 1)
                if (k+2*storey+j+int(m.pid))%5==2:
                    pipes.block(x+u*bay, 4.335, sill+.45, .85, .4, .53, "c4c6be")
                    panel(pipes, x+u*bay+.06, 4.548, sill+.53, .53, .37, "818683", 1)
        for s in (-1, 1):
            pipes.block(x+bay*.32*s, 4.21, .36, .12, .14, EAVE-.35, "a6a299")
        # Doors remain shut. No interior or opening hours are inferred here.
        p.block(x, 4.28, .09, 2.48, .36, 2.6, "aaa59e")
        pane(rear, x, 4.48, BASE, 2.04, 2.36, 2, 2*j, 1)
        rear.block(x, 4.72, 2.77, 2.95, 1.42, .17, "aaa49e")
    for side in (-1, 1):
        x = side*(span/2-.29)
        # Only the south row shows a clear west window stack. The tree
        # concealing the middle end is retained in the landscape model.
        if m.pid=="259" or (side==1 and m.pid=="255"):
            for j in range(6):
                pane(rear, .48, x, BASE+STOREY*j+1.06, 1.18, 1.5, 2, j+3, side, True)
            if m.pid=="259":
                panel(rear,.48,x+side*.014,-.01,1.06,.44,"576671",side,True)
        for offset in (-2.65, 2.68):
            pipes.block(x+side*.05, offset, BASE, .14, .14, EAVE-BASE, "a6a39c")
    return p


def roof(m, slot, span):
    p = m.part(m.pid+"-05 四坡瓦面与分水脊", slot)
    x, y, z = span/2, 4.83, EAVE+.23
    high = z+1.99
    r = x-y
    p.block(0, -.48, EAVE-.025, span, 2*y, .255, "8f8a80")
    # Single horizontal ridge, hips run to all four corners.
    for side in (-1,1):
        p.mesh([(side*x,-y-.48,z), (side*x,y-.48,z), (side*r,-.48,high)],
               [(0,1,2) if side>0 else (2,1,0)], "b34936")
        for sign in (-1,1):
            p.beam((side*x,sign*y-.48,z),(side*r,-.48,high),.08,"883e30",4)
    p.beam((-r,-.48,high), (r,-.48,high), .116, "914435", 6)
    for sign in (-1,1):
        for i in range(18):
            pts=[]
            for t in (i/18, (i+1)/18):
                for a in (-1,1):
                    pts.append(((x-y*t)*a, sign*y*(1-t)-.48, z+(high-z)*t))
            p.mesh(pts, [(0,1,3,2) if sign<0 else (2,3,1,0)],
                   ("ae4130","ba4938","b74835","b04533")[i%4])
        # White patch on the middle south slope, narrow flashing on the
        # southern row. Both remain fixed in world space in every elevation.
        pos, width, col = {"253":(.245,.69,"503f3d"),"255":(.364,3.65,"d3d9d7"),
                           "259":(.167,.94,"c7cccd")}[m.pid]
        if m.pid=="255" and sign>0:
            continue
        p.mesh([(span*pos+a*width/2, sign*y*(1-t)-.48, z+(high-z)*t+.026)
                for a,t in [(-1,0),(1,0),(1,1),(-1,1)]],
               [(0,1,2,3) if sign<0 else (3,2,1,0)],col)
    p = m.part(m.pid+"-06 北檐设备和小天窗", slot)
    for j in range(17):
        if (j+int(m.pid))%7==0:
            continue
        x = (j-8)*(span-5.8)/16
        p.block(x, 3.66, z+.09, 1.84, 1.3, .56, "939898")
        p.beam((x-.87,3.22,z+.73), (x+.87,3.22,z+.73), .235, "cecfc9", 6)
        p.mesh([(x+a,3.18+b,z+.49+.4*b) for a,b in
               [(-.85,0),(.85,0),(.85,1),(-.85,1)]],[(0,1,2,3)],"728591")
    p.block(span*.117, -2.62, z+1., 1.03, .87, .42, "d4ccc1")


def annex(m, wall, slot, span):
    # The lower extension is stepped, with the storefront facing east.
    # Its height and setback follow 住宅15–18. No invented business names.
    p=m.part("253-07 低附房与临街檐篷",slot)
    x = span/2
    wall.block(x-7.86, 11.74, -.27, 15.4, 15.4, 7.04, "c0bcb2")
    wall.block(x-7.86, 7.91, 6.77, 15.4, 7.74, 2.78, "d6cabc")
    wall.block(x+.34, 7.1, -.27, 2.02, 21.96, 9.82, "e3dccc")
    p.block(x-7.86, 15.6, 6.77, 15.53, 7.9, .18, "96978c")
    p.block(x-7.86, 7.91, 9.55, 15.66, 8.01, .18, "99978e")
    for q in (3.1,6.32,9.53):
        p.block(x+1.5, 7.1, q, .44, 22., .14, "a29d92")
    for i in range(10):
        for j in range(3):
            pane(p,-2.72+i*2.17,x+1.366,.26+3.19*j+(0 if j==0 else .81),
                 1.94,2.52 if not j else 1.65,2,i*3+j,1,True)
    p.block(x+1.65,6.78,2.84,.74,20.85,.98,"406046")
    p.block(x+1.61,1.18,6.05,.58,7.2,.95,"a84638")
    p.block(x+1.61,9.82,6.05,.58,9.92,.95,"3e6191")


def detail(m):
    anchor, span, slot, windows, balconies, door = ROWS[m.pid]
    if m.anchor != anchor or m.yaw != YAW:
        raise ValueError("East row alignment changed")
    m.replace(slot)
    # The master batches these fittings across the entire campus. Cut only
    # the three verified contiguous runs belonging to this building.
    m.cut(274, *windows)
    m.cut(275, *balconies)
    m.cut(276, door, 10)
    wall=structure(m,slot,span)
    roof(m,slot,span)
    if m.pid=="253":
        annex(m,wall,slot,span)
