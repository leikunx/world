"""Red lacquer, articulated gold insets and the flight shell. Dimensions in mm."""
from math import cos, sin, pi, sqrt

from ironman_geometry import Pattern, edge, ellipse

SHELL = "02 · Flight shell"
BACK = (0, -1, 0)


def reactor(p, armored):
    """A chamfered inverted shield, continuous across both forms."""
    depth = 163 if armored else 146
    # Leave a throat between the two silver-edged top corners.
    outline = [(-43, 24), (-33, 36), (-19, 34), (0, 31), (19, 34), (33, 36),
               (43, 24), (38, 8), (20, -32), (12, -37), (-12, -37), (-20, -32), (-38, 8)]
    for scale, offset, hard, soft in (
        (1.16, -5, "Carbon", "Leather"), (1.05, 0, "Trim", "Frame"),
        (.94, 3, "Ceramic", "Leather"), (.85, 6, "Emitter", "Core"),
    ):
        p.plate(hard if armored else soft, [(x*scale, depth+offset, 1357+z*scale)
                                           for x, z in outline], 1.5, 2)
    if not armored:
        for side in (-1, 1):
            p.wire("Frame", [(side*27, depth+9, 1377), (side*24, depth+9, 1365),
                             (side*6, depth+9, 1332)], 1.25)
            for j in range(3):
                p.disc("Core", (side*(36-3*j), depth+3, 1373-8*j), (0, 1, 0), 2.3)


def helmet():
    """Loft the faceplate, brow, orbits and mandible over a sealed skull.

    V3 87–96 crosses the front; V4 70–78 shows how the temple rail folds
    back over the ear. All sections share the same x/depth convention.
    """
    p = Pattern(SHELL, "Head")

    def recess(v, a, z):
        front = max(0, cos(a))
        v.y -= 13 * front**2.2 * edge(1725, 1702, z)
        v.y += 2.6 * front**2 * edge(1713, 1736, z) * edge(1778, 1740, z)
        return v
    p.form("Main", [
        (1527, 33, 62, 0, 33), (1533, 49, 75, 0, 27),
        (1548, 62, 86, 0, 18), (1570, 77, 95, 0, 10),
        (1610, 91, 103, 0, 2), (1660, 99, 113, 0, -1),
        (1707, 98, 112, 0, -1), (1725, 96, 109, 0, -1), (1745, 92, 105, 0, -2),
        (1764, 85, 98, 0, -3), (1781, 73, 85, 0, -4),
        (1793, 57, 68, 0, -6), (1800, 39, 50, 0, -8),
        (1804, 21, 29, 0, -10), (1805, 3, 6, 0, -11)], 52, .86, recess)
    # Sealed chin support extends underneath both cheek rails. The horizontal
    # mouth seam is a recess in this material, never a gap through to the neck.
    p.form("Ceramic",[
        (1526, 29, 47, 0, 57), (1529, 42, 56, 0, 53),
        (1542, 53, 59, 0, 53), (1567, 63, 64, 0, 47),
        (1606, 75, 66, 0, 39), (1647, 79, 66, 0, 37)],32,.69)

    def visor(material, belts, thickness, section=None):
        grid = []
        for z, width, depth, setback, slope in belts:
            row = []
            for i in range(-18, 19):
                f = abs(i/18)
                h, d = section(f, z) if section else (0,0)
                row.append((width*i/18, depth-setback*(.33*f*f+.67*f**3.55)+d,
                            z + slope*f**1.6 + h))
            grid.append(row)
        p.panel(material, grid, (0,-thickness,0))

    def forehead(f,z):
        # Blunt centre with chamfered shoulders; avoid a sharp V-shaped peak.
        v = edge(1669,1721,z)
        notch = (edge(.069,.55,f)-.15*edge(.71,1,f))*v
        return (24*notch, -2.4*notch-1.55*edge(.57,.73,f))

    visor("Accent",[
        (1656,76,121.5,35,12), (1657,77,123.7,35,12),
        (1659,78,124,35,11), (1665,79,124,36,10),
        (1681,80,121,35,7), (1704,78,116,34,3),
        (1721,75,110,33,0), (1726,74,108,32,0),
        (1727,74,107,32,0)], 18, forehead)
    # The red crown is the skull itself. Matching its outer surface to
    # the stepped lip avoids a separate cap intersecting the top highlight.
    visor("Ceramic",[(1725.7,74.2,107.8,32,0),(1728.2,74.3,107.8,32,0)],14,forehead)

    def cheek(f,z):
        bridge = (1-edge(.04,.24,f))*edge(1629,1645,z)
        # A shallow break either side of the mouth runs into the cheek.
        # Keep a flat central facet and a sharper return under each orbit.
        ledge = edge(1573,1581,z)*edge(1645,1634,z)
        fold = (edge(.58,.67,f)*1.35+edge(.67,.88,f)*2.25)*ledge
        wing = edge(.75,.96,f)*edge(1581,1573,z)
        return (12.6*bridge-4.6*wing, 1.04*bridge-fold+.72*edge(.84,.95,f))

    # The broad cheek ledge turns down into a long, nearly flat gold plane.
    visor("Accent",[
        (1573,39,117,6,-1),(1574.5,40,119,7,-1),
        (1581,44,120,8,-1),(1594,54,121.4,11,-1),
        (1612,63,122,17,-2),(1622,70,122,20,0),(1628,73,122.5,22,2),
        (1635,75,123,23,4),(1640,76,122.1,25,6),
        (1645,76,121.2,27,9),(1646,76,120,27,9)], 25, cheek)
    visor("Carbon", [(1548,40,113,8,0),(1554,45,117,9,-3),
                     (1567,42,119,7,-7),(1575,39,118,6,-4)],27)
    visor("Accent", [
        (1533,32,112,6,2),(1535,34,115,6,2),(1543,36,118,7,1),
        (1552,40,119.5,8,-1),(1558,40,120,7,-3),(1566,37,120,5,-6),
        (1569,35,119,5,-6)], 26)
    # Occipital lens seated in its red and dark-metal backing plate.
    p.panel("Ceramic", [
        [(-22,-102,1619),(0,-108,1614),(22,-102,1619)],
        [(-36,-109,1650),(0,-118,1646),(36,-109,1650)],
        [(-40,-108,1682),(0,-119,1684),(40,-108,1682)],
        [(-42,-104,1719),(0,-114,1726),(42,-104,1719)]
    ], (0,15,0))
    p.plate("Carbon",[(-16,-117,1661),(16,-117,1661),(13,-118,1652),
                      (-13,-118,1652)],2,1.8,BACK)
    p.plate("Emitter",[(-13,-120,1659),(13,-120,1659),(10,-120,1655),
                       (-10,-120,1655)],.5,1,BACK)
    yield helmet_fit(p)

    for side in (-1, 1):
        p = Pattern(SHELL, "Head", side)
        def orbit(mat, stations, offset):
            rows=[]
            for t in (0,.12,.48,.88,1):
                rows.append([(x,123.6-34.5*(.33*(x/77)**2+.67*(x/77)**3.55)
                               +offset+.5*min(t,1-t),base+height*t)
                             for x,base,height in stations])
            p.panel(mat, rows, (0,-2.5 if offset else -19,0))
        orbit("Carbon",[(9,1655.6,2),(15,1647,11),(19,1646,12),(36,1647,13),
                        (53,1650,13),(65,1653,12),(71,1656,10),(74,1665,2)],0)
        orbit("Emitter",[(13,1655.3,1),(18,1649.2,7.4),(28,1649.0,8.8),
                         (44,1651.1,9.1),(60,1653.7,9.0),(66,1655.6,7.9),
                         (70,1663.9,1)],1.05)
        # Close the side of the orbital socket with a faceted zygomatic rail.
        p.panel("Accent",[
            [(35,111,1572),(44,108,1574),(55,91,1587)],
            [(54,106,1595),(63,100,1598),(74,82,1609)],
            [(67,96,1617),(75,91,1626),(86,73,1637)],
            [(74,91,1646),(81,86,1649),(94,57,1656)],
            [(75,87,1663),(84,84,1666),(95,56,1677)],
            [(77,84,1688),(85,79,1692),(95,53,1699)],
            [(76,80,1715),(84,74,1717),(93,54,1718)],
            [(73,73,1745),(81,66,1741),(89,53,1735)]
        ],(-9,-18,0))
        p.panel("Main", [
            [(16,102,1528),(32,101,1530),(45,77,1532)],
            [(26,110,1536),(43,103,1537),(59,72,1551)],
            [(37,113,1555),(53,98,1562),(73,66,1573)],
            [(45,109,1570),(62,91,1579),(83,52,1595)],
            [(64,96,1598),(74,83,1606),(87,49,1612)],
            [(77,80,1620),(85,68,1626),(94,44,1632)],
            [(88,65,1637),(93,55,1643),(94,44,1645)]
        ],(-16,-28,0))
        p.wire("Ceramic",[(33,113,1559),(41,112,1570),(61,99,1596),
                          (76,85,1617),(85,71,1630)], [1,1.45,1.5,1.25,.45],6)

        # A continuous seam at the mandibular hinge under the lower lip.
        p.wire("Carbon",[(30,115.1,1570.2),(36.7,113.7,1565.3),
                         (41,111.7,1558),(42.4,109.1,1554)],
                         [1.35,1.65,1.14,.18],6)

        # Low-profile ear, flanked by two stepped metal bands set into the
        # helmet. They continue from the temple to behind the hinge.
        for x,rad,mat in [(97,35,"Carbon"),(99,32.5,"Ceramic"),(100,28,"Main")]:
            p.disc(mat,(x,-10,1631),(1,0,0),rad,7,26)
        p.plate("Main",[(101,19,1634),(101,2,1649),(101,-21,1648),
                       (100,-37,1632),(100,-23,1609),(101,0,1606),(101,18,1616)],
                1.3,1.8,(1,0,0),True)
        rail = [(86,69,1660),(97,47,1670),(101,20,1681),(102,-5,1689),
                (98,-32,1695),(93,-49,1688),(87,-66,1671),(79,-79,1645)]
        def stripe(material, rise, height, thickness, expand):
            grid=[]
            for v in (0,.18,.82,1):
                grid.append([(x+expand+min(v,1-v)*3,d,
                              z+rise+height*v*(.5 if j in (0,7) else 1))
                             for j,(x,d,z) in enumerate(rail)])
            p.panel(material,grid,(-thickness,0,0))
        stripe("Ceramic",-22,27,16,.15)
        stripe("Trim",-18,10.9,8,1.7)
        stripe("Accent",-5,8.5,8,2.2)
        p.panel("Accent",[
            [(86,67,1647),(91,56,1641),(97,47,1645),(98,36,1654)],
            [(86,66,1653),(95,53,1655),(98,44,1654),(99,34,1658)]
        ],(-14,-3,0))
        p.wire("Ceramic",[(74,-74,1657),(74,-68,1626),(61,-75,1605),
                          (24,-90,1584)],[1,1.8,2,1])
        yield helmet_fit(p)


def helmet_fit(p):
    # Flatter underside and a broader jaw at the hinge.
    p.vertices = [(x * (1+.026*edge(1655,1582,z)), d, 1536+.955*(z-1530))
                  for x,d,z in p.vertices]
    return p


def breastplate():
    p = Pattern(SHELL, "Torso")
    p.form("Carbon", [(975, 119, 90, 0, -3), (1045, 149, 96, 0, 0),
        (1115, 132, 97, 0, 0), (1220, 149, 104, 0, 0),
        (1330, 187, 119, 0, 0), (1425, 211, 117, 0, 0),
        (1478, 183, 89, 0, -3), (1520, 74, 71, 0, -7)], 32)
    # Independent manubrium and telescoped lamellae over the flexible core.
    for i, (z, w, depth) in enumerate([(1020, 154, 110), (1071, 145, 111),
                                         (1125, 144, 116), (1176, 152, 121),
                                         (1225, 163, 124), (1273, 179, 129)]):
        def arch(v, a, h):
            v.z += (32 if i else 11) * abs(sin(a))**1.35
            v.z -= (14 if i else 7)*max(0, cos(a))**5
            return v
        p.form(["Carbon", "Trim" if i in (1, 4) else "Ceramic", "Main", "Main", "Main"], [
            (z-23, w-9, depth-8, 0, 1), (z-19, w, depth, 0, 1),
            (z-15, w+1, depth+2, 0, 1), (z-9, w+2, depth+3, 0, 1),
            (z+6,w+4,depth+3,0,1), (z+43, w+6, depth-2, 0, 1)], 36, .84, arch)
    p.form("Main", [(1250, 158, 132, 0, 4), (1273, 181, 142, 0, 4),
        (1344, 202, 150, 0, 1), (1392, 208, 149, 0, -1),
        (1434, 197, 125, 0, -4), (1470, 162, 111, 0, -5),
        (1494, 100, 92, 0, -6)], 36, .86,
        lambda v,a,z: (v.x, v.y, z + (31*abs(sin(a))**2 if z<1390 else 0)))
    # The gorget overlaps the shoulders at rest and turns under the jaw.
    p.form(["Main","Main","Ceramic","Main","Trim","Ceramic"], [
        (1433,187,112,0,0),(1452,194,114,0,-3),(1470,177,113,0,-5),
        (1473,174,110,0,-4),(1491,131,102,0,-2),(1497,110,95,0,-5),
        (1512,79,80,0,-7)], 32,.86)
    p.form("Ceramic", [(1456, 95, 87, 0, -6), (1497, 77, 76, 0, -5),
                         (1550, 63, 72, 0, -4), (1580, 60, 67, 0, -2)], 20)
    for j in range(5):
        z = 1503 + j*11
        p.form(["Trim" if j == 0 else "Carbon", "Main"], [
            (z, 72-j, 76, 0, -1), (z+4, 74-j, 79, 0, -1), (z+13, 71-j, 74, 0, -2)], 20, .82)
    reactor(p, True)
    p.plate("Ceramic", [(-48,-143,1436), (0,-139,1477), (48,-143,1436),
                        (51,-155,1350), (0,-144,1265), (-51,-155,1350)], 14, 3, BACK, True)
    p.plate("Main", [(-44,-150,1431), (0,-145,1466), (44,-150,1431),
                     (39,-168,1360), (0,-158,1278), (-39,-168,1360)], 13, 4, BACK, True)
    p.plate("Accent", [(-104,-112,1476),(0,-124,1447),(104,-112,1476),
                        (54,-148,1435),(0,-172,1395),(-54,-148,1435)], 7, 2, BACK, True)
    p.plate("Emitter", [(-16,-151,1443),(16,-151,1443),(0,-161,1428)], 1, 1, BACK)
    yield p
    for sign in (-1, 1):
        p = Pattern(SHELL, "Torso", sign)
        p.plate("Main", [(3,123,1444),(67,117,1480),(140,90,1470),(192,74,1422),
                         (190,89,1374),(141,123,1332),(66,156,1300),(43,161,1335),
                         (51,161,1385),(4,157,1400)], 34, 3, smooth=True)
        p.panel("Trim", [
            [(0,162,1401),(11,162,1401),(15,163,1407)],
            [(0,155,1426),(28,157,1427),(39,158,1435)],
            [(14,137,1449),(46,140,1454),(61,138,1461)],
            [(48,119,1475),(71,126,1477),(85,121,1481)],
            [(67,90,1497),(88,88,1494),(97,85,1491)]
        ], (0,-17,0))
        p.panel("Ceramic", [
            [(0,165,1405),(8,165,1409),(13,165,1411)],
            [(0,162,1435),(27,161,1438),(35,160,1442)],
            [(0,145,1451),(40,147,1458),(52,144,1467)],
            [(0,128,1472),(47,131,1479),(60,129,1484)],
            [(0,108,1487),(48,112,1495),(69,106,1499)],
            [(0,83,1508),(36,82,1511),(61,71,1511)]
        ],(0,-22,0))
        p.plate("Carbon", [(112,103,1478),(166,76,1496),(214,39,1457),
                            (187,89,1424),(151,108,1440)], 6, 3)
        p.plate("Trim", [(118,110,1476),(161,95,1488),(197,70,1457),
                          (180,98,1436),(151,118,1446)], 5, 3)
        p.plate("Emitter", [(135,118,1469),(156,109,1478),(172,104,1462),
                             (158,117,1457),(146,121,1458)], 2, 1.5)
        # Flank inlays wrap across the ribs, connecting the front and the back.
        for i, (w,d) in enumerate([(153,117),(154,119),(161,124),(172,130)]):
            h = 1070 + i*51
            coords = [(w*.52,d*.956,h-8),(w*.81,d*.716,h+18),(w*.985,d*.38,h+40),
                      (w+7,0,h+52),(w*.99,-d*.38,h+53),(w*.81,-d*.72,h+48)]
            p.panel("Accent" if i!=1 else "Trim", [
                coords, [(x+1,y,z+b) for (x,y,z),b in zip(coords,(1,6,11,17,9,1))]
            ],(-10,0,0))
        p.panel("Trim", [
            [(40,155,1280),(102,140,1302),(153,116,1328),(191,88,1363)],
            [(41,156,1283),(105,140,1308),(154,117,1335),(192,87,1365)]
        ],(0,-14,0))
        # Scapular cutouts, inset conduits and spine. Rear silhouette is as
        # important as the chest during third-person play.
        p.plate("Carbon", [(40,-152,1414),(117,-127,1490),(196,-66,1480),
                           (217,-63,1426),(181,-101,1344),(101,-148,1302)], 17, 3, BACK, True)
        p.plate("Main", [(63,-162,1410),(123,-136,1474),(192,-85,1469),
                         (199,-89,1423),(166,-132,1366),(111,-153,1346)], 21, 4, BACK, True)
        p.wire("Accent", [(6,-139,1205),(41,-150,1256),(69,-158,1314),(66,-164,1353),
                          (54,-168,1394),(83,-162,1440),(134,-134,1483),(173,-89,1495)],
               [2,5,6,5,6,7,7,3], 8, .57)
        p.wire("Trim", [(60,-125,1174),(83,-127,1238),(128,-144,1309),(177,-118,1354),
                        (193,-100,1385)], [2,5,5,5,2])
        p.wire("Accent", [(79,-114,1113),(105,-113,1168),(127,-112,1220),
                          (156,-97,1265),(175,-84,1280)], [2,5,6,6,2])
        p.plate("Ceramic", [(13,-119,1050),(45,-116,1120),(61,-131,1208),
                         (22,-143,1239),(3,-140,1211)], 7, 2, BACK)
        for x in (18,49,77):
            p.wire("Trim", [(x,-111+x*.17,1020),(x+4,-117+x*.20,1055),
                            (x+12,-115+x*.23,1082)], [2,4,2])
        yield p



def gloves(side, sign, armored):
    """The same finger centres and palm socket serve both states."""
    p = Pattern(SHELL if armored else "01 · Civilian", "Hand_"+side, sign)
    skin = "Main" if armored else "Skin"
    pad = "Carbon" if armored else "Skin"
    p.oval(pad, (284, 28, 845), (28 if armored else 24, 49, 64), 16, 9)
    # Distinct thumb and 3 phalanges on each of the 4 fingers.
    for i, length in enumerate([69, 83, 89, 81]):
        d = -3+i*21
        for j in range(3):
            h = 810-length*j/3
            x = 283 - j*j*1.1
            r = (9 if i == 0 else 10.4) * (1-j*.086)
            p.wire("Accent" if armored and j == 1 else skin,
                   [(x,d,h+3),(x,d,h),(x-1-j*2,d+1,h-length/3+3),(x-2-j*2,d+1,h-length/3-1)],
                   [r*.8, r, r*.96, r*.7], 8)
        p.oval(skin,(281, d, 810), (12,10,13),8,5)
    p.wire(skin, [(275,54,866),(271,72,842),(266,85,820),(254,86,800),(251,86,796)],
           [14,17,13,11,7], 10)
    if armored:
        p.plate("Main", [(307,-5,874),(307,49,881),(310,70,848),
                         (310,58,810),(310,-3,810),(310,-14,846)], 7, 2.5, (1,0,0))
        p.plate("Ceramic", [(316,4,870),(318,47,860),(318,40,828),(316,5,837)], 2, 1, (1,0,0))
        for x, r, finish in ((259,27,"Main"),(256,22,"Trim"),(253,17,"Emitter")):
            p.disc(finish, (x,28,840),(-1,0,0),r,4)
    return p


def fluted(p, material, rings, back, exponent=.85):
    """Stamp a curved flange onto each of the joint's superelliptic sections.
    Rings are z, radii, centre, arc limits and the rise along the edge.
    """
    grid = []
    for z,w,r,x,d,a,b,h in rings:
        row = []
        for i in range(6):
            t = i/5
            row.append(ellipse(x,d,z+h*t,w,r,a+(b-a)*t,exponent))
        grid.append(row)
    p.panel(material,grid,back)


def armor_limbs(side, sign):
    p = Pattern(SHELL, "UpperArm_"+side, sign)
    p.form("Accent", [(1160,45,43,254,-18),(1191,55,58,248,-15),(1260,61,70,238,-8),
                      (1313,68,81,226,0),(1380,69,79,214,2),(1427,65,62,207,0)],22,.89)
    p.oval("Carbon",(201,0,1443),(77,85,77),18,9)
    p.form(["Ceramic","Trim","Accent","Accent","Accent","Trim","Main","Main","Main"],
           [(1340,66,81,215,1),(1345,73,89,214,1),(1350,74,90,214,1),
            (1400,83,100,212,0),(1443,88,101,207,-1),(1479,78,91,204,-2),
            (1496,64,80,204,-2),(1503,61,77,203,-3),(1516,47,61,198,-5),
            (1524,31,42,194,-6),(1528,13,18,193,-6),(1529,4,7,192,-6)], 24, .85,
           lambda v,a,z:(v.x,v.y,z+max(0,cos(a))*12*edge(1528,1490,z)-abs(sin(a))*15*edge(1440,1340,z)-32*abs(sin(a))*edge(1410,1488,z)*edge(1524,1501,z)))
    # A silver inner flange and a lacquered cap wrap the shoulder. The
    # lower flutes slide under it when the arm reaches across the chest.
    fluted(p,"Trim",[
        (1349,77,94,214,1,-.23,-.145,2),(1362,82,100,213,1,-.27,-.1,10),
        (1411,88,105,211,-1,-.31,-.031,13),(1453,91,104,206,-1,-.33,-.1,12),
        (1484,77,94,204,-2,-.36,-.07,7)
    ],(0,-13,0))
    fluted(p,"Main",[
        (1381,84,103,212,0,2.78,2.94,-5),(1414,91,107,210,-1,2.29,3.37,-14),
        (1441,93,106,206,-1,1.73,3.60,17),(1470,88,100,205,-1,1.41,3.54,22),
        (1494,72,88,204,-2,1.2,3.44,8)
    ],(-9,14,-7))
    fluted(p,"Ceramic",[
        (1379,85,101,212,0,2.69,2.78,-2),(1410,91,106,210,-1,2.23,2.33,-2),
        (1440,94,106,207,-1,1.68,1.81,-5),(1468,88,100,205,-1,1.38,1.5,-3),
        (1493,73,88,204,-2,1.19,1.27,-2)
    ],(-14,6,-4))
    fluted(p,"Trim",[
        (1185,56,60,249,-16,2.33,2.51,1),(1235,64,72,242,-10,2.25,2.48,5),
        (1283,70,81,233,-5,2.54,2.76,2),(1312,71,85,226,0,2.84,2.94,-3),
        (1344,74,88,220,1,3.02,3.08,-6)
    ],(-9,10,0))
    fluted(p,"Ceramic",[
        (1173,53,55,251,-17,2.64,3.22,-4),(1198,60,65,247,-14,2.51,3.71,24),
        (1251,67,76,239,-8,2.49,3.57,45),(1299,69,84,230,-1,2.78,3.36,25),
        (1341,74,88,220,1,3.08,3.19,5)
    ],(0,12,0))
    fluted(p,"Trim",[
        (1172,55,57,251,-17,.05,.42,-7),(1204,61,67,246,-14,.0,.47,3),
        (1243,65,73,241,-10,.13,.27,22),(1284,66,80,232,-5,.36,.43,8)
    ],(0,-12,0))
    p.wire("Trim", [(291,24,1427),(296,10,1408),(294,-17,1382),
                    (284,-42,1362),(277,-50,1348)], [1.5,3,3,2.5,1.2])
    p.plate("Accent", [(265,36,1331),(291,-4,1322),(287,-44,1251),
                       (275,-48,1209),(275,23,1210)], 8, 3, (1,0,0))
    p.wire("Carbon",[(243,66,1322),(255,58,1286),(268,41,1235),(273,34,1211)], [1.5,3,3,1.4])
    p.oval("Carbon", (253,-18,1166),(54,54,52),14,8)
    for x,r,finish in ((303,34,"Ceramic"),(307,26,"Trim"),(310,19,"Carbon")):
        p.disc(finish,(x,-20,1166),(1,0,0),r,4)
    yield p
    p = Pattern(SHELL, "Forearm_"+side, sign)
    p.form(["Carbon","Trim","Main","Ceramic","Main","Main","Main","Main","Trim"],
           [(875,37,41,284,29),(887,42,46,284,28),(893,43,48,284,28),
            (906,44,48,283,26),(915,43,48,282,24),(956,48,54,276,18),
            (1030,64,69,269,7),(1090,66,71,263,-3),(1130,59,62,257,-11),
            (1154,46,51,254,-15)],20,.77)
    p.plate("Main",[(262,56,1132),(318,38,1102),(328,32,1038),(297,66,945),
                    (279,78,920),(244,68,978),(221,62,1062),(231,50,1112)],7,3,smooth=True)
    p.wire("Trim",[(235,60,1110),(255,71,1077),(271,80,1041),(283,81,1038),
                    (316,53,1087)], [1.5,4,5,4,2],8)
    p.wire("Emitter",[(242,65,1099),(265,80,1055),(280,83,1042),(300,70,1063)],
           [1,2,2,1])
    p.plate("Ceramic",[(315,-47,1139),(335,-5,1070),(330,37,1028),
                       (322,26,963),(320,-20,990),(307,-61,1081)], 6, 2, (1,0,0))
    for i in range(3):
        p.wire("Trim",[(323,5,968+i*23),(322,-15,976+i*23),(310,-33,992+i*23)],1.65)
    yield p
    yield gloves(side, sign, True)
    p = Pattern(SHELL, "Thigh_"+side, sign)
    p.form("Carbon", [(526,52,57,109,15),(592,62,69,108,14),(711,69,77,103,12),
                      (874,82,95,91,-3),(967,80,87,85,-5),(1000,69,69,83,-8)],24)
    # A common cross-section mesh for the bicolour sliding leg plates.
    # Metal returns share the same edge vertices so the lacquer never clips
    # into the gold at the knee or at the hip, even on the inside of a turn.
    belts = [(587,65,75,108,12),(597,69,79,108,13),(612,70,80,108,13),
             (628,73,84,107,12),(634,74,85,107,12),(651,77,88,106,11),
             (706,81,92,103,9),(782,86,100,100,5),(848,89,108,94,-3),
             (892,86,108,92,-6),(898,87,109,91,-6),(926,84,105,90,-8),
             (941,82,101,90,-8),(963,77,94,90,-8)]
    def leg(v,a,z):
        fore, lateral = cos(a), sin(a)
        rear = edge(.15,-.55,fore)
        wedge = rear*(1-.59*abs(lateral+.17))
        v.z += 23*lateral + 14*max(0,fore)**2
        if z<=706:
            v.z += (81*wedge + 47*rear*max(0,lateral) - 23*fore)*edge(597,633,z)*edge(808,672,z)
            v.z += 14*edge(651,630,z)*max(0,fore)
        elif z>=848:
            v.z -= 17*rear*edge(892,848,z)
            v.z -= 41*rear*edge(848,892,z)*edge(963,898,z)*(1-.72*abs(lateral+.29))
        return v
    p.form(["Carbon","Ceramic","Main","Trim","Accent","Accent","Accent","Accent",
            "Accent","Trim","Ceramic","Main","Main"],belts,36,.8,leg)
    p.wire("Carbon", [(40,67,895),(75,107,833),(119,111,772),(171,77,767),
                      (185,32,807)], [1.5,2.6,3,2,1.7])
    p.panel("Accent", [
        [(172,19,654),(176,-1,673),(170,-27,700)],
        [(178,43,740),(191,2,744),(179,-57,773)],
        [(172,66,846),(189,-7,849),(175,-70,829)],
        [(163,68,914),(181,13,944),(168,-52,921)]
    ],(-18,0,0))
    p.wire("Trim",[(166,70,876),(185,28,824),(190,7,779),(183,0,718)], [2,5,6,1.5])
    # Recesses along the outside of each thigh.
    p.wire("Ceramic",[(168,59,846),(173,58,821),(181,45,786),
                       (181,38,744),(178,33,702)], [1,1.5,2.1,2,1])
    p.oval("Carbon",(109,13,549),(62,60,62),18,8)
    p.disc("Trim",(166,14,549),(1,0,0),31,7)
    p.disc("Ceramic",(170,14,549),(1,0,0),22,5)
    yield p
    p = Pattern(SHELL,"Shin_"+side,sign)
    p.form(["Carbon","Trim","Main","Main","Main","Main","Main","Ceramic","Carbon"],
           [(79,49,55,111,-4),(126,52,56,111,-3),(148,49,55,111,-2),
            (240,50,64,110,-2),(332,62,74,110,-7),(411,68,79,110,-6),
            (465,62,66,110,6),(492,60,65,109,9),(511,55,58,109,11),
            (547,49,52,109,17)],22,.83)
    p.plate("Main",[(60,75,572),(92,96,603),(131,95,600),(165,72,569),
                    (159,77,511),(114,98,472),(72,85,504)], 10, 4)
    p.plate("Accent",[(72,80,578),(112,100,605),(151,80,580),(137,103,570),
                      (111,111,552),(85,101,567)],2,2)
    p.plate("Main",[(68,71,460),(113,88,438),(161,68,456),(144,55,223),
                    (127,59,147),(89,59,158)],6,3)
    p.wire("Trim",[(166,42,450),(176,9,405),(171,24,344),(156,33,259),
                    (155,29,197)], [1.6,3,3.4,3,1.3])
    p.plate("Ceramic",[(61,-46,449),(99,-89,462),(147,-78,444),
                        (136,-75,325),(107,-73,248),(72,-64,315)],10,2,BACK,True)
    for i in range(3):
        p.wire("Trim",[(85,-82,368+i*20),(110,-96,358+i*20),(141,-84,377+i*20)], 1.8)
    yield p
    yield shoe(side,sign,True)


def shoe(side,sign,armored):
    p = Pattern(SHELL if armored else "01 · Civilian","Boot_"+side,sign)
    p.form(["Carbon","Trim","Ceramic","Main","Main","Main","Carbon"] if armored
           else ["Leather","Frame","Leather","Leather","Leather","Twill","Leather"],
           [(3,55,118,112,47),(8,62,130,112,49),(16,63,130,112,49),(26,64,128,112,50),
            (52,64,121,112,47),(78,59,86,111,22),(111,56,64,111,0),
            (144,51,57,111,-1)], 20,.76)
    if armored:
        p.wire("Accent",[(61,98,51),(80,115,76),(112,116,82),(144,115,76),(165,98,51)], 4)
        for i in (0,1):
            p.wire("Ceramic", [(60,12+i*27,92-i*11),(93,40+i*25,109-i*10),
                     (129,40+i*25,109-i*10),(163,11+i*27,88-i*10)],3.2)
        for z,r,mat in [(5,50,"Carbon"),(3,42,"Trim"),(1,34,"Emitter")]:
            p.disc(mat,(112,49,z),(0,0,-1),r,3,24)
        for d in (-38,125,146):
            p.wire("Carbon",[(75,d,4),(111,d+9,4),(148,d,4)],3.3)
    else:
        for i in range(4):
            p.wire("Hem",[(79,50+14*i,98-i*6),(112,65+13*i,102-i*6),
                          (146,50+14*i,98-i*6)], 3.1)
    return p


def build():
    yield from helmet()
    yield from breastplate()
    p = Pattern(SHELL,"Pelvis")
    p.form(["Carbon","Ceramic","Main","Main","Main","Ceramic","Carbon"],
           [(875,101,79,0,-8),(898,141,98,0,-7),(923,158,110,0,-5),
            (959,173,116,0,-7),(990,168,108,0,-4),(1010,155,106,0,-5),
            (1022,150,104,0,-5),(1045,137,99,0,-5)],28,.85,
           lambda v,a,z:(v.x,v.y,z+35*abs(sin(a))**2*edge(1030,900,z)))
    p.plate("Main",[(-84,100,1005),(0,111,1023),(84,100,1005),(57,108,949),
                    (0,101,878),(-57,108,949)],10,3)
    yield p
    for sign,side in ((1,"L"),(-1,"R")):
        yield from armor_limbs(side,sign)
