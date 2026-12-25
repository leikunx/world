"""Plum garden in bloom. See 实拍007, 风光00, 开放08 and 开放09.

The photographed flowering season is one state, not a year-round survey.
Keep the original three-way junction, crescent embankment and tree stations.
"""
from math import cos, sin, pi, hypot, atan2
import numpy as np

ANCHOR = (-324.16, 265.65)
YAW = 0.
FRAME = (-321.75, 269.37, 11.5, 304.)


def landing(m):
    # Read the crest of the existing crescent and preserve the underside.
    original = m.original_triangles(272)
    edge = original[4285:4513].reshape(-1, 3)
    if not (abs(edge[:, 2].max()-8.112) < .003 and
            np.allclose(edge[:, :2].min(0), [-4.782, -5.003], atol=.01)):
        raise ValueError("Recheck the crescent")
    base = m.part("011-01 临溪圆台与步道交会面", 272, "terrace")
    stone = m.part("011-02 浅色石面同心压边与嵌条", 272)
    z0 = float(original[4286, 0, 2]) + .038

    def point(i, n, r, lift=0):
        a = 2*pi*i/n
        x, y = r*cos(a), r*sin(a)
        # Blend the northern half of the apron into the uphill path junction.
        return x, y, z0 - max(0, y-.4)*.055 + lift

    # Give every course the same height samples. Triangle fans alone would
    # leave the northern paving crossing the approach at the wrong gradient.
    n = 64
    def band(r, q, part, palette, lift=0):
        for i in range(n):
            outer = [point(j, n, q, lift) for j in (i, i+1)]
            if r:
                verts = [point(i, n, r, lift), *outer, point(i+1, n, r, lift)]
                part.mesh(verts, [(0,1,2), (0,2,3)], palette[(i//3)%len(palette)])
            else:
                part.mesh([(0., 0., z0+lift), *outer], [(0,1,2)], palette[0])

    rs = (0, .52, 1.88, 2.56, 3.44, 4.57, 4.83)
    for r, q in zip(rs, rs[1:]):
        band(r, q, base, ("d8d0bd", "d5cdbb", "ddd6c5", "d9d2c3"))
    for r, q in ((.48,.54),(1.82,1.87),(3.39,3.43),(4.43,4.58)):
        band(r, q, stone, ("968e85","968c81"), .012)
    for i in range(n):
        a, b = (point(j, n, rs[-1]) for j in (i, i+1))
        stone.mesh([a, (*a[:2],7.46), (*b[:2],7.46), b], [(0,1,2,3)], "9a9286")


# Early spring blossoms are clustered by slope and variety. The palettes
# describe relative hues only. They are not sampled from the game's images.
BLOOM = (
    ("9e2148", "b83254", "c63d61", "d75575"),
    ("ba3e5b", "d45d79", "dc7384", "cd4166"),
    ("e390a4", "eea8ad", "f2bbbc", "de8292"),
    ("e1c7be", "f0d9d0", "f9e8df", "efd4d2"),
)
GOLD = ("d3aa57", "dcbc6a", "b69948", "ccb15c")
GREEN = ("2d542e", "46672e", "3b632e", "5a7936")


def trees(m):
    stem = m.part("011-03 白干与斜干基部", 273, "stem")
    limb = m.part("011-04 分叉树枝与斜干", 273)
    flowers = [m.part("011-0"+str(5+i)+" "+name, 273) for i,name in enumerate(
        ("深红梅林", "绛粉梅林", "浅粉梅林", "白梅林"))]
    rim = m.part("011-09 外缘常绿乔木与溪岸黄叶树群", 273)
    rng = m.rng
    count = 0

    def grow(p, tall, palette, leaves, radius):
        x, y, z = p
        a = atan2(y, x) + rng.uniform(-1.66, 1.66)
        lean = rng.uniform(.27, .74)
        z += .27
        offset = cos(a)*lean, sin(a)*lean
        trunk = .19 if tall > 8 else .127
        v = (x+offset[0]*.32, y+offset[1]*.32, z+1.22)
        tip = (x+offset[0], y+offset[1], z+tall*.48)
        stem.beam((x,y,z-.42), v, trunk, "dcdad0", 5)
        limb.beam(v, tip, trunk*.82, "5f5142", 5)
        # Keep side clusters separate from the central crown so the
        # silhouette opens over the path instead of becoming a solid ball.
        for j in range(3):
            phi = a + j*2.0944
            u = tip[0]+cos(phi)*radius*.56
            v = tip[1]+sin(phi)*radius*.56
            h = z+tall*(.74+.09*sin(j*2.77+a))
            limb.beam(tip, (u,v,h), trunk*.60, "665346", 4)
            leaves.crown(u,v,h,radius*.63,radius*.63,radius*.56,
                         palette, 6, 3, .25)
        leaves.crown(tip[0],tip[1],z+tall*.94,radius*.78,radius*.69,
                     radius*.52,palette,7,4,.2)

    for slot in range(296, 302):
        # In the source every 52-face unit starts with six lower stem faces.
        old = m.original_triangles(slot).reshape(-1, 52, 3, 3)
        if np.ptp(old[:,:6].reshape(-1,18,3),axis=1)[:,:2].max() > .36:
            raise ValueError("Recheck tree grouping")
        for t in old:
            roots = t[:6].reshape(-1,3)
            x, y = roots[:,:2].mean(0)
            z = t[:,:,2].min()
            if not -81 < x < 108 or not -84 < y < 86 or hypot(x,y) < 7:
                raise ValueError("Recheck plum location")
            # The north and east boundary are backed by taller green trees.
            border = y > min(43+.48*(x+46), 69-.28*max(0,x-36)) or x > 89
            gold = min(hypot(x-a,y-b) for a,b in (
                (-45,-16),(-73,3),(-24,-9),(10,9),(27,22),(33,36),(61,55))) < 8.4
            if border or gold:
                grow((x,y,z),rng.uniform(8.3,11.8),GOLD if gold else GREEN,rim,
                     rng.uniform(4.3,5.8))
            else:
                tone = 1.53 + .85*sin(x*.084+y*.049) + .74*sin(.12*y-x*.037)
                if x < -23 and -10 < y < 25:
                    tone = .44
                index = max(0,min(3,round(tone+rng.uniform(-1.06,1.07))))
                height = rng.uniform(4.5,6.25)
                spread = rng.uniform(3.4,4.72)
                if hypot(x,y)<19:
                    spread *= .73
                grow((x,y,z),height,BLOOM[index],flowers[index],spread)
            count += 1
        m.replace(slot)
    if count != 309:
        raise ValueError("Plum orchard size changed")


def detail(m):
    landing(m)
    trees(m)
