"""Sculpted facial planes, eyelids, mouth, ears and gaze. No texture maps."""

from functools import lru_cache
from math import cos, exp, pi, sin, sqrt
from forms import ellipse, interpolate, ring_at

SIDES = ((-1, '_R'), (1, '_L'))  # Anatomical labels as viewed from the front.


# Jaw taper and brow shape are independent of hair, costume, and the
# vertical scale of the whole figure. Dimensions are in the local face plane.
# smile, lip half-width, eye height, eye half-width, tilt, jaw, brow pitch
PROFILES = {
    'qingxian': (3.65, 22.4, 1685, 19.8, 1.05, .030, -.075),
    'linling': (.50, 21.7, 1691, 18.4, 3.2, -.033, .101),
    'yanfei': (3.20, 23.8, 1690, 18.8, 3.52, -.045, .045),
    'qitang': (3.15, 21.9, 1686, 19.9, 3.05, .004, .076),
    'chenzhou': (.25, 23.1, 1693, 17.6, 2.92, .033, .064),
    'yelan': (.80, 22.5, 1690, 18.8, 3.74, -.016, .122),
    'linyu': (4.25, 25.8, 1687, 18.9, 1.31, .010, -.094),
    'zhiqing': (3.05, 21.2, 1684, 20.1, 1.37, .045, -.035),
}


def bell(x, width):
    return exp(-((x / width)**2))


class Portrait:
    """A continuous skin with a smaller set of independent, editable inlays."""
    def __init__(self, artist):
        self.s = artist
        self.woman = artist.female
        self.pilot = artist.name == 'lanyu'
        # Chin to crown. Half-width, front plane, occiput and cheek roundness.
        self.contour = interpolate([
            (1582,  7, -80, -62, .93), (1584, 15, -87, -51, .92),
            (1588, 24, -92, -35, .89), (1594, 33, -94, -14, .85),
            (1603, 42, -94,  15, .84), (1616, 55, -95,  33, .82),
            (1628, 63, -96,  48, .81), (1640, 68, -96,  64, .8),
            (1656, 73, -93,  84, .79), (1675, 77, -92,  98, .76),
            (1693, 78, -92, 105, .75), (1713, 78, -94, 108, .77),
            (1734, 78, -95, 107, .82), (1752, 76, -92, 103, .88),
            (1772, 69, -82,  96, .93), (1790, 57, -64,  81, .97),
            (1803, 41, -44,  65, .99), (1811, 23, -19,  44, 1),
            (1815,  6,   3,  22, 1),
        ], 6)
        # Bridge, triangular tip and lower septum. Profile transverse to the ridge.
        self.bridge = interpolate([
            (1638, 0,  6), (1641, 2,  5), (1643, 7,  5),
            (1646, 12.5, 7.4), (1650, 17.8, 8.7), (1654, 19, 8.8),
            (1659, 17.9, 8.6), (1669, 14.4, 8.2), (1683, 10.9, 8.6),
            (1694, 7.5, 9.2), (1712, 3.7, 11), (1736, 0, 14)
        ], 4)
        self.smile = 2.9 if self.pilot else 1.6 if self.woman else 1.05
        self.lip_w = 21.5 if self.woman else (25 if self.pilot else 23.5)
        self.eye_z = 1687 if self.woman else 1691
        self.half_eye = 19.2 if self.woman else 18.3 if self.pilot else 17.8
        self.jaw = self.brow_pitch = 0
        self.tilt = 1.9 if self.woman else 1.97 if self.pilot else 2.75
        if artist.name in PROFILES:
            (self.smile, self.lip_w, self.eye_z, self.half_eye, self.tilt,
             self.jaw, self.brow_pitch) = PROFILES[artist.name]
        self.eye_x = 33.8 if self.woman else 33.3

    @lru_cache(maxsize=512)
    def dimensions(self, z):
        # Smooth a narrow neighbourhood of the chin and cheek stations. This
        # keeps the profile continuous in grazing light, without blurring eyes.
        w, f, b, q = ring_at(z, self.contour)
        if 1590 <= z <= 1775:
            near = min(4., (z-1590)*.38, (1775-z)*.38)
            neighbours = [ring_at(z+j*near, self.contour) for j in (-2,-1,0,1,2)]
            w, f, b, q = (sum(u*v for u,v in zip(key, (1,4,6,4,1)))/16 for key in zip(*neighbours))
        if self.woman:
            w *= 1 - .086*bell(z-1616, 38) + .023*bell(z-1660, 32)
            f += 2.5*bell(z-1595, 24)
        if self.pilot:
            w *= 1 - .015*bell(z-1625, 42)
        elif not self.woman:
            w *= 1 + .036*bell(z-1619, 22)
        w *= 1 + self.jaw*bell(z-1620, 29)
        return w, (f+b)*.5, (b-f)*.5, q

    def relief(self, x0, z):
        x = abs(x0)
        # Broad planes of the cheek and eye socket blend directly into the nose.
        lift = self.eye_z
        rise = 3.35 if self.woman else 4.4 if self.pilot else 5.1
        cheek = 4.2*bell(x-40, 24)*bell(z-lift+23, 21)
        socket = -rise*bell(x-31, 22)*bell(z-lift, 12)
        arch = (.68 if self.woman else 1)*4.5*bell(x-29, 24)*bell(z-lift-16-.17*(x-30), 10)
        h, w = ring_at(z, self.bridge)
        nose = h*bell(x,w) + h*.195*bell(x,17) + 6.85*bell(x-11.5,6.1)*bell(z-1649,7.35)
        if self.woman:
            nose *= .785
        elif self.pilot:
            nose *= .955
        nostril = -.98*bell(x-8, 4.7)*bell(z-1644.7, 2.5)
        philtrum = .8*bell(x-4.5, 2.7)*bell(z-1636, 7.5)
        muzzle = 3.32*bell(x, 20)*bell(z-1627, 14) - 1.2*bell(x, 17)*bell(z-1610, 7)
        chin = 1.55*bell(x,19)*bell(z-1595, 10.0)
        return cheek+socket+arch+nose+nostril+philtrum+muzzle+chin

    def face_y(self, x, z):
        w,c,d,q = self.dimensions(z)
        factor = max(0, 1-(x/w)**2)**.5
        return c - d*factor**q - self.relief(x,z)*min(1,factor*2)

    def skull(self):
        s = self.s
        s.section('Head/Face')
        rings=[]
        levels = list(range(1582,1638,2)) + list(range(1638,1662)) + list(range(1662,1734,2))
        levels.extend([1734,1740,1746,1752,1758,1764,1770,1776,1782,1788,1794,1800,1805,1810,1813,1815])
        for z in levels:
            w,c,d,q = self.dimensions(z)
            row = []
            # More vertices at the front. The rear of the skull shares the rim.
            for k in range(-48,48):
                a = (pi/2)*(k/48)*(.64+.36*abs(k/48))
                x = w*sin(a)
                row.append((x, self.face_y(x,z)))
            for k in range(32):
                a = pi*k/32
                row.append((w*cos(a), c+d*sin(a)))
            rings.append((z,row))
        s.loft('facial_planes',rings,'porcelain',82)
        for side,tag in SIDES:
            s.spindle('ear'+tag,[
                (side*74,-6,1650,2,3), (side*76,-4,1654,6,7),
                (side*79,-2,1670,7.3,12), (side*82,2,1692,6.7,14),
                (side*82,3,1702,4.8,10), (side*82,3,1706,2,4)
            ],'porcelain')
            s.wire('helix'+tag,[(side*x,y,z) for x,y,z in [
                (78,-11,1678),(81,-12,1691),(85,-6,1701),(86,6,1700),
                (85,13,1690),(83,9,1670),(80,0,1658)]],2.3,'porcelain')
            s.orb('concha'+tag,(side*86,-3,1680),(3.1,6.4,13),'lip',(13,8*side,-7*side))
            s.wire('antihelix'+tag,[(side*x,y,z) for x,y,z in [
                (87,-3,1664),(89,2,1678),(89,1,1685),(87,-6,1691)]],1.8,'porcelain')
            s.orb('tragus'+tag,(side*84,-11,1673),(3.6,4.3,6.2),'porcelain')
            s.orb('nostril'+tag,(side*9,self.face_y(9,1645)-.38,1645.7),
                  (3.55,1.2,.96),'iris',(-13,-side*12,side*30))

    def aperture(self, u):
        k = max(0, 1-u*u)**.7
        c = self.eye_z + self.tilt*u
        return (c - k*(5.54 if self.woman else 4.63)*(1+.17*u),
                c + k*(8.08 if self.woman else 6.9 if self.pilot else 6.16)*(1-.24*u))

    def cornea(self, x, z):
        u = (abs(x)-self.eye_x)/self.half_eye
        lo,hi = self.aperture(u)
        v = (z-lo)/max(.01,hi-lo)*2-1
        return self.face_y(x,z)-.37-2.95*max(0,1-u*u)*max(0,1-v*v)

    def bands(self, name, keys, side, tag, mat, shift=.7):
        rows=[]
        for x,z,r,depth in interpolate(keys,4):
            rows.append((x*side,ellipse(-z,self.face_y(x,z)-shift,r,depth,12)))
        self.s.loft(name+tag,rows,mat,77,'x')

    def eyes(self, side, tag):
        s = self.s
        s.section('Head/Eyes')
        # Closed, almond-shaped sclera. The other patches follow its curvature.
        white=[]
        liner=[]
        water=[]
        for i in range(-24,25):
            u=.999*i/24
            x=side*(self.eye_x+self.half_eye*u)
            lo, hi = self.aperture(u)
            pts=[]
            for j in range(12):
                z = hi+(lo-hi)*j/11
                pts.append((-z, self.cornea(x,z)))
            pts += [(-lo,self.face_y(x,lo)+1.6),(-hi,self.face_y(x,hi)+1.6)]
            white.append((x,pts))
            rr = (1-u*u)**.46
            liner.append((x, ellipse(-hi-.15,self.face_y(x,hi)-.82,.43+rr*(.78+.36*u),
                                    .55+rr*1.1,12)))
            water.append((x,ellipse(-lo+.1,self.face_y(x,lo)-.36,.16+rr*.54,.34+rr*.62,12)))
        s.loft('sclera'+tag,white,'eye',76,'x')
        s.loft('upper_lid'+tag,liner,'recess',70,'x')
        s.loft('lower_lid'+tag,water,'lip',70,'x')
        cx = self.eye_x-1.65
        cz = self.eye_z+1.94
        radius = 8.46 if self.woman else 7.45 if self.pilot else 7.21
        for label,mat,rad,offset in [
            ('limbus','recess',radius,.16), ('iris','iris',radius-.7,.32),
            ('pupil','recess',radius*.56,.48)]:
            rows=[]
            for i in range(-16,17):
                t=.999*i/16
                x=side*(cx+rad*t)
                l,h=self.aperture((abs(x)-self.eye_x)/self.half_eye)
                half=rad*sqrt(1-t*t)
                a,b=max(l+.22,cz-half),min(h-.33,cz+half)
                roi=[a+(b-a)*j/10 for j in range(11)]
                points=[(-z,self.cornea(x,z)-offset) for z in reversed(roi)]
                points.extend([(-z,self.cornea(x,z)+.32) for z in roi])
                rows.append((x,points))
            s.loft(label+tag,rows,mat,75,'x')
        for j,(dx,dz,r) in enumerate([(-2.75,1.93,1.24),(2.95,-2.8,.56)]):
            x,z=side*cx+dx,cz+dz
            s.orb('glint'+tag+str(j),(x,self.cornea(x,z)-.52,z),(r,.7*r,r),'eye',count=12)
        x=self.eye_x+self.half_eye
        h=self.aperture(1)[1]
        self.bands('tail',[(x-6,h+3.5,.83,.99),(x-2,h+1.9,1.1,1.2),
                           (x+1,h+1,.77,.89),(x+5.6,h+3.2,.12,.3)],side,tag,'recess',.61)
        lid = []
        for u in [-.84,-.45,0,.41,.8,.96]:
            l,h = self.aperture(u)
            k=1-u*u
            lid.append((self.eye_x+self.half_eye*u,h+2.8+1.75*k,.11+.25*k,.18+.24*k))
        self.bands('orbital_fold',lid,side,tag,'lip',.23)
        if self.woman:
            # A tapered fan at the outer corner is readable in profile.
            for i in range(4):
                q=.47+.118*i
                x=self.eye_x+q*self.half_eye
                z=self.aperture(q)[1]
                y=self.face_y(x,z)
                s.sweep('lash'+tag+str(i),[(x*side,y,z),((x+1)*side,y-2.1,z+.5),
                        ((x+2+i*.45)*side,y-2.9,z+1.6),
                        ((x+3+i*.7)*side,y-3.3,z+2.7+i*.4)],.52,.47,'recess',.18,8)
        if self.woman:
            brow=[(13,21,.46),(20,21.7,1.82),(33,23.2,2.02),(47,23.55,1.57),(59,19.3,.18)]
        elif self.pilot:
            brow=[(11,15,.68),(17,15.4,2.45),(31,18.5,3.1),(46,21,2.35),(60,18.7,.2)]
        else:
            brow=[(11,14.8,.5),(17,15.2,2.75),(31,18,3.1),(49,23.1,2.17),(61,21.8,.18)]
        self.bands('brow',[(x,self.eye_z+h+self.brow_pitch*(x-31)+(2.35 if self.pilot and side<0 else 0),
                            w, .34+.39*w) for x,h,w in brow],side,tag,'brow',.47)

    def mouth(self):
        self.s.section('Head/Face')
        upper,lower,line=[],[],[]
        for i in range(-24,25):
            t=.999*i/24
            x=t*self.lip_w
            v=(1-t*t)**.87
            z=(1621.5 if not self.woman else 1625.5)+v*(.39-.72*bell(abs(x)-7,5))+t*t*self.smile
            if self.pilot:
                z+=t**3*1.54
            thickness = 1.11 if self.woman else .84
            for rows,up,depth in [(upper,(5+2*bell(abs(x)-6,4))*thickness,2.18),
                                  (lower,-7.4*thickness,2.28)]:
                roi=[]
                for j in range(11):
                    u=j/10
                    zz=z+up*u*(.015+.985*v)
                    y=self.face_y(x,zz) - v*(1.5*(1-u)+depth*sin(u*pi)**.78) -.1
                    roi.append((-zz,y))
                roi.extend([(roi[-1][0],roi[-1][1]+.8),(-z,self.face_y(x,z)+1.4)])
                rows.append((x,roi))
            line.append((x,ellipse(-z,self.face_y(x,z)-v*1.9-.27,.14+.52*v,.5+.36*v,12)))
        self.s.loft('cupids_bow',upper,'lip',78,'x')
        self.s.loft('lower_lip',lower,'lip',78,'x')
        self.s.loft('lip_line',line,'brow',75,'x')

    def model(self):
        self.skull()
        for side, tag in SIDES:
            self.eyes(side, tag)
        self.mouth()
