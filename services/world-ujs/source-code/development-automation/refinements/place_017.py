"""Library bend of the central waterway.

Extend the western tip. Retain the original level and the seven original willow stations. Photos
实拍002, 实拍004 and 风光11 give the stonework, flowering bank, trunk paint and
drooping habit. Foliage, rock spacing and heights are estimates in model units.
"""
from collections import Counter
from math import cos, sin, pi
import bpy
import numpy as np
import library_inlet

ANCHOR = (0., 0.)
YAW = 0.
FRAME = (-334., -80., 9., 740.)

STATIONS = {
    284: (40, [(-306.629,-194.262), (-309.395,-231.910), (-313.674,-263.068),
               (-318.626,-270.083)]),
    285: (33, [(-307.890,-209.694), (-311.156,-238.425), (-322.014,-276.577)]),
}
SPRING = ("536a31", "758d39", "657f31", "869c49")
TIPS = ("79973a", "92a946", "637f30", "8c9d39")
LAUREL = ("345829", "446930", "557332", "4a682b")
ROSE = ("ba617d", "d6799a", "e094ad", "f0a2b7")


def willows(m):
    rng = m.rng
    for slot, (start, stations) in STATIONS.items():
        original = m.original_triangles(slot).reshape(-1, 34, 3, 3)
        trunks = m.part(f"017-{slot}a 抹白树基", slot, "stem")
        limbs = m.part(f"017-{slot}b 沿岸柳树斜干和弯枝", slot)
        leaves = m.part(f"017-{slot}c 蓬冠与下垂叶簇", slot)
        for i, xy in enumerate(stations, start=start):
            t = original[i]
            x, y = t[:6].reshape(-1, 3)[:, :2].mean(0)
            if not np.allclose([x,y], xy, atol=.002, rtol=0):
                raise ValueError(("Willow station", slot, i))
            z, top = t[:,:,2].min(), t[:,:,2].max()
            height = top-z
            spread = np.ptp(t[:,:,:2].reshape(-1,2), axis=0).mean()*.55
            paint = (x,y,z+1.76)
            joint = (x+.38,y-.29,z+height*.39)
            trunks.beam((x,y,z), paint, .257, "f4f1e5", 5)
            limbs.beam(paint, joint, .229, "615442", 6)
            leaves.crown(x+.52,y-.32,top-spread*.49,spread*.66,spread*.61,
                         spread*.49,SPRING,8,5,.17)
            phase = rng.uniform(0.,2*pi)
            for j in range(6):
                a = phase+pi*j/3
                r = spread*rng.uniform(.46,.70)
                tx, ty = x+.46+r*cos(a), y-.25+r*sin(a)
                tz = z+height*rng.uniform(.69,.85)
                p = (tx, ty, tz)
                elbow = (tx-.38*r*cos(a), ty-.38*r*sin(a), (joint[2]+tz)*.5)
                limbs.beam(joint, elbow, .148, "5e503c", 5)
                limbs.beam(elbow, p, .086, "62563e", 4)
                leaves.crown(*p,spread*.49,spread*.46,spread*.51,SPRING,6,4,.17)
                # Tapered, outward-bowing sprays open into uneven gaps.
                for b in (-.38, -.13, .13, .38):
                    az = a+b
                    r1 = spread*rng.uniform(.38,.54)
                    tip = z+rng.uniform(2.2,4.1)
                    col = TIPS[int(rng.integers(len(TIPS)))]
                    points = []
                    for step, radial, width in ((0.,.28,.37),(.29,.94,.61),
                                                (.66,1.08,.32),(1.,1.16,.06)):
                        cx = tx+cos(az)*r1*radial
                        cy = ty+sin(az)*r1*radial
                        cz = tz+(tip-tz)*step
                        for k in range(3):
                            phi = az+2*pi*k/3
                            points.append((cx+width*cos(phi),cy+width*sin(phi),cz))
                    faces = [(u+k,u+k+3,u+(k+1)%3+3,u+(k+1)%3)
                             for u in (0,3,6) for k in range(3)]
                    leaves.mesh(points,faces+[(11,10,9)],col)
        m.cut(slot, start*34, len(stations)*34)
        # These hidden white-model helpers span the entire campus. Only the
        # above faces are replaced at runtime. Keep the rest in the master.
        name = "简模 · 垂柳"+str(slot-284)
        bpy.data.objects.remove(m.original.pop(name),do_unlink=True)


def bank(m):
    tris = m.original_triangles(7)
    level = tris[:,:,2].max()
    boundary = Counter()
    for face in tris[np.all(tris[:,:,2] == level, axis=1)]:
        for a,b in zip(face, np.roll(face,1,axis=0)):
            boundary[tuple(sorted((tuple(a[:2]), tuple(b[:2]))))] += 1
    arc = np.array(sorted({v for edge,n in boundary.items() if n == 1
                           for v in edge if -364<v[0]<-302 and -301<v[1]<-181}))
    if (len(arc)!=24 or abs(level-3.3464)>.002 or np.any(np.diff(arc[:,1])<0)
            or not np.allclose(arc[[0,-1]], [(-360.09,-300.98),(-302.34,-192.06)], atol=.02)):
        raise ValueError("Recheck the inside bank")
    delta = np.diff(arc,axis=0)
    length = np.linalg.norm(delta,axis=1)
    along = np.cumsum(length)

    # The first course follows the new toe of the flower beds. Keep
    # the old distance scale for the other courses and for planting.
    toe = np.vstack([library_inlet.world(library_inlet.INLET[2::-1]), arc[4]])
    toe_delta = np.diff(toe, axis=0)
    toe_length = np.linalg.norm(toe_delta, axis=1)
    toe_along = np.cumsum(toe_length)

    def point(distance, inset):
        if distance < 10.:
            k = np.searchsorted(toe_along, distance)
            u,v = toe_delta[k]/toe_length[k]
            x,y = toe[k+1]-(toe_along[k]-distance)*np.array([u,v])
            return x-v*inset, y+u*inset
        k = np.searchsorted(along,distance)
        u,v = delta[k]/length[k]
        x,y = arc[k+1]-(along[k]-distance)*np.array([u,v])
        return x-v*inset, y+u*inset

    rng = m.rng
    rocks = m.part("017-01 水线块石和岸脚", 7)
    hedge = m.part("017-02 弯岸矮篱与草坡", 7, "wall")
    bloom = m.part("017-03 入口侧春花灌丛", 7)
    # Interlock low irregular stone courses; leave the lawn open along the
    # southern arc. All rocks start below water and break the surface.
    for start,end in ((1.,10.),(35.,78.),(98.,116.)):
        dist = start
        while dist < end:
            x,y = point(dist,rng.uniform(-.23,.19))
            r = rng.uniform(.43,1.06)
            height = rng.uniform(.46,1.1)
            vertices = []
            phase = rng.uniform(0.,2*pi)
            for step, scale in ((-.27,1.),(height*.66,.90),(height,.68)):
                for k in range(5):
                    a = phase+2*pi*k/5
                    size = scale*r*rng.uniform(.79,1.17)
                    vertices.append((x+size*cos(a), y+size*sin(a),
                                     level+step+rng.uniform(-.13,.13)))
            faces = [(o+k,o+(k+1)%5,o+5+(k+1)%5,o+5+k)
                     for o in (0,5) for k in range(5)]
            palette = ("82765f","928778","ada18c","b4a58d","796e60")
            rocks.mesh(vertices,faces+[tuple(range(10,15))],
                       [palette[int(rng.integers(5))] for _ in range(11)])
            dist += r*1.33
    for t in np.arange(38.,77.,1.23):
        x,y = point(t,1.95)
        hedge.crown(x,y,level+.71,1.16,1.14,.75,LAUREL,7,4,.11)
    for station,inset,r in ((15.,4.8,3.3),(20.,5.4,4.25),(26.,5.1,3.6),
                            (30.,4.8,2.5)):
        x,y = point(station,inset)
        hedge.crown(x,y,level+.86,r*1.03,r*.95,1.95,LAUREL,8,4,.17)
        for j in range(8):
            a = j*pi*.25
            bloom.crown(x+cos(a)*r*.52,y+sin(a)*r*.46,
                        level+rng.uniform(1.48,2.22), r*.56,r*.52,r*.46,
                        ROSE,8,5,.12)
        bloom.crown(x,y,level+2.5,r*.76,r*.65,r*.44,ROSE,9,5,.11)


def detail(m):
    willows(m)
    bank(m)
    library_inlet.detail(m)
