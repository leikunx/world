"""Individual swept hair locks. Keep wisps, knots and combs separately editable."""

from math import sin, cos, pi, radians
from forms import TAU, interpolate, ellipse
from portrait import SIDES


def lock(s,name,points,axis='z',mat='hair',ridges=0,steps=4):
    """Loft lenticular sections, with channels running along the lock."""
    keys=[]
    for x,y,z,a,b,*roll in points:
        station,u,v={'x':(x,-z,y),'y':(y,x,-z),'z':(z,x,y)}[axis]
        keys.append((station,u,v,a,b,roll[0] if roll else 0))
    if keys[0][0]>keys[-1][0]:
        keys.reverse()
    rows=[]
    for k,u,v,a,b,angle in interpolate(keys,steps):
        loop=[]
        n=28 if ridges else 14
        for i in range(n):
            t=TAU*i/n
            corrugation=1+(.048*sin(7*t) + .03*cos(5*t) if ridges else 0)
            p,q=cos(t)*a*corrugation,sin(t)*b*corrugation
            c,d=cos(radians(angle)),sin(radians(angle))
            loop.append((u+p*c-q*d,v+p*d+q*c))
        rows.append((k,loop))
    s.loft(name,rows,mat,74,axis)


def base(s):
    s.section('Head/Hair')
    s.spindle("swept_crown",[
        (0,65,1610,10,9),(0,63,1625,51,25),(0,58,1663,74,49),
        (0,56,1697,85,65),(0,40,1731,87,84),
        (0,15,1761,84,101),(0,9,1780,79,99),(0,10,1805,61,76),
        (0,13,1822,35,39),(0,15,1828,7,10)
    ],'hair',count=40)
    for side,tag in SIDES:
        lock(s,'temple'+tag,[
            (side*73,-20,1647,.8,.75),(side*76,-29,1671,5.7,8,10*side),
            (side*78,-24,1708,8,19,12*side),(side*73,-18,1742,12,25,10*side),
            (side*53,6,1784,12,15,15*side)
        ],ridges=1)


def windswept(s):
    """Lan Yu. High off-centre parting, slanting bangs and loose tips at the neck."""
    s.section('Head/Parting')
    lock(s,'wave',[
        (40,-56,1774,6,4,0),(25,-85,1783,18,14,3),(3,-99,1775,24,17,4),
        (-32,-98,1750,22,16,4),(-59,-78,1731,17,15,-8),
        (-79,-54,1725,10,12,-14),(-99,-21,1737,.7,.48,0)
    ],'x','hair',1)
    lock(s,'undertow',[
        (24,-86,1773,5,7),(10,-99,1754,12,10),(-11,-107,1734,10,8),
        (-35,-97,1720,9,8),(-63,-69,1703,5,6),(-86,-45,1691,.5,.48)
    ],'x','hair',1)
    lock(s,'curl',[
        (14,-98,1767,6,5),(-9,-114,1750,10,6),(-35,-111,1732,7,6),
        (-55,-93,1724,4,4),(-73,-75,1727,.45,.48)
    ],'x','combed')
    lock(s,'parting',[
        (15,-88,1781,9,6),(37,-88,1770,20,17),(54,-76,1743,19,15),
        (68,-56,1728,12,12),(82,-36,1734,6,7),(91,-21,1746,.6,.6)
    ],'x','hair',1)
    lock(s,'flick',[
        (28,-83,1761,6,6),(48,-92,1752,9,8),(66,-75,1724,8,7),
        (68,-62,1701,4,4),(63,-56,1684,.5,.4)
    ],mat='combed')
    lock(s,'bang',[
        (28,-94,1782,4,4),(23,-109,1754,8.5,8),
        (7,-112,1732,6,5),(-3,-109,1703,.55,.53)
    ])
    lock(s,'wing_tip',[
        (31,-90,1770,2,3),(18,-108,1751,5,6),(4,-113,1732,3,3),
        (-19,-107,1715,.38,.38)
    ],mat='combed')
    # Broad combed sections cross the skull from the fringe to the nape.
    for i,(xx,zz) in enumerate([(-61,1776),(-38,1803),(-11,1818),(21,1814),(52,1795),(70,1760)]):
        side=1 if xx>0 else -1
        c=abs(xx)
        lock(s,'windward_'+str(i),[
            (xx*.85+6,-92+c*.34,zz-33,10,12,side*19),
            (xx,-74+c*.35,zz-9,22,20,side*20),
            (xx*1.08,-4,zz+2,22,18,side*24),
            (xx*1.07,44,zz-6,19,18,side*27),
            (xx*.99,93,zz-26,15,15,side*31),
            (xx*.82,107+c*.07,zz-41,11,10,side*32),
            (xx*.83-10,121+c*.12,zz-59+(i%3)*9,.68,.7,side*27)
        ],'y','hair',1)
    for side,tag in SIDES:
        for i in range(3):
            z=1771-i*23
            lock(s,'flying'+tag+str(i),[
                (side*(51+i*4),-71+i*7,z-3,12,9,-side*35),
                (side*(74+i*3),-43+i*9,z+2,14,17,-side*20),
                (side*(80+i*3),5+i*7,z-4,11,15,-side*14),
                (side*(81+i*3),56,z-13,10,11,-side*18),
                (side*(74+i*5),97-i*6,z-21+side*3,7,8,-side*23),
                (side*(87+i*4),122-i*11+9*side,z-9-i*9+4*side,.48,.44,0)
            ],'y','hair' if i!=1 else 'combed',1)
        lock(s,'earlock'+tag,[
            (side*75,26,1726,13,19),(side*82,32,1687,11,16),
            (side*75,33,1650,10,15),(side*72,48,1632,6,8),
            (side*81,67,1619,.6,.44)
        ],ridges=1)
        lock(s,'sideburn'+tag,[
            (side*71,-38,1720,9,8),(side*80,-31,1681,6.8,6),
            (side*78,-25,1661,3,4),(side*81,-14,1643,.4,.5)
        ],mat='combed')
    for i in range(-3,4):
        x=i*18
        c=abs(i)
        lock(s,'nape_'+str(i+3),[
            (x,92-c*7,1740,18,20),(x*1.13,105-c*8,1695,17,22),
            (x*1.17,90-c*8,1653,16,20),(x*.99,76-c*7,1610+c*8,11,12),
            (x*.62-9,78-c*5,1567+c*13+9*(i%2),.5,.55)
        ],ridges=1)
    for i in range(-3,4):
        x=i*18
        z=1726-abs(i)*11
        lock(s,'tumble_'+str(i+3),[
            (x-9,74-abs(i)*4,z+64,8,13),(x,99-abs(i)*6,z+30,18,19),
            (x*1.22+6,116-abs(i)*9,z,17,19),(x*1.1,120-abs(i)*9,z-37,13,13),
            (x*.91-8,110-abs(i)*9,z-61,9,10),(x-28,116-abs(i)*8,z-77-13*(i%2),.55,.64)
        ],ridges=1)
    for i in range(4):
        k=i*10
        lock(s,'swept_fringe_'+str(i),[
            (37-k*.1,-44+k*.4,1782+k*.48,9,8,-18),
            (26-k*.25,-81+k*.45,1796+k*.38,16,14,-14),
            (6-k*.5,-100+k*.65,1792+k*.73,18,11,12),
            (-28-k*.93,-99+k*1.22,1768+k*.6,14,12,20),
            (-58-k*.8,-78+k*1.75,1745+k*.97,10,9,27),
            (-81-k*.43,-52+k*2.4,1744+k,6,7,22),
            (-95-k*.21,-28+k*2.5,1758+k*.67,.56,.61,10),
        ],'x','hair' if i!=2 else 'combed',1)
    s.sweep('curl_west',[(11,-101,1793),(-22,-154,1760),(-91,-85,1723),(-105,-35,1750)],2.6,2,'combed')
    s.sweep('curl_east',[(16,-79,1780),(30,-118,1807),(80,-107,1761),(66,-72,1714)],3.4,2.5,'hair')
    s.sweep('curl_south',[(14,-92,1760),(-22,-128,1710),(-77,-74,1700),(-78,-61,1715)],2.1,2.3,'hair')
    # Loose locks break the silhouette.
    s.sweep('crest',[(25,2,1801),(37,-16,1850),(-2,-36,1866),(-23,-20,1842)],6,4,'combed')
    s.sweep('little_crest',[(28,10,1807),(25,0,1848),(3,-20,1850),(-8,-22,1841)],3,2,'hair')
    s.sweep('stray_bang',[(32,-84,1784),(29,-125,1757),(-10,-116,1732),(-8,-104,1703)],2.65,2.9,'combed')
    s.sweep('stray_wave',[(-16,-95,1765),(-44,-118,1755),(-91,-71,1724),(-88,-45,1743)],3.5,2.3,'combed')
    s.sweep('stray_side',[(44,-83,1775),(76,-80,1756),(81,-61,1719),(72,-57,1696)],2.8,1.6,'combed')


def hair(s):
    base(s)
    if s.name=='lanyu':
        windswept(s)
    else:
        tied(s)
def tied(s):
    s.section('Head/Parting')
    woman=s.female
    center=-5 if woman else 12
    # Two overlapping fans wrap the temples and travel back to the tied section.
    for side,tag in SIDES:
        for i in range(4):
            lock(s,'combed'+tag+str(i),[
                (center*.68+side*(14+11*i),-85+i*8,1759+i*3,15,10,side*19),
                (side*(20+14*i),-71+i*7,1783-7*i,22-i,16,-side*20),
                (side*(24+18*i),-9,1810-15*i,23-i*3,17,-side*25),
                (side*(19+17*i),50,1813-18*i,19-i,14,-side*25),
                (side*(11+12*i),84,1804-i*16,13,13,-side*20),
                (side*11,106,1784-i*10,6,6,-side*16)
            ],'y','hair' if i!=2 else 'combed',1)
        for i in range(3):
            x=side*(73+6*i)
            lock(s,'pulled'+tag+str(i),[
                (x*.89,-63+i*6,1753-i*20,7,8,side*20),
                (x,-36,1750-i*20,13,13,-side*12),
                (x*1.034,8,1750-i*20,11,13,-side*19),
                (x*.89,63,1759-i*20,13,13,-side*35),
                (x*.58,93,1770-i*19,11,14,-side*35),
                (x*.23,111,1773-i*17,6,9,-side*39)
            ],'y','hair',1)
        for i in range(2):
            x=side*(43+i*20)
            lock(s,'nape'+tag+str(i),[
                (x*.45,73,1611,13,11),(x*.92,74-11*i,1651,17,18),
                (x,88-12*i,1695,18,19),(x*.76,101-9*i,1731,18,22),
                (x*.43,95,1762,16,16),(x*.1,88,1798,12,16)
            ],ridges=1)
        half=side==1
        # Slender locks in front of the ears. Never cover the iris.
        lower=1508 if woman else 1562
        lock(s,'cheek_lock'+tag,[
            (center+side*21,-84,1776,14,11,10*side),
            (side*51,-91,1746 if half else 1754,17,11,39*side),
            (side*70,-59,1713,10,15,18*side),
            (side*78,-45,1677,9,14,12*side),
            (side*77,-51,1636,7,11,-19*side),
            (side*84,-60,1590,5,7,-24*side),
            (side*(100 if woman else 76),-63,lower,.6,.48,0)
        ],ridges=1)
        lock(s,'wisp'+tag,[
            (side*46,-84,1740,6,6),(side*64,-71,1707,5,5),
            (side*68,-63,1665,3.4,4.5),(side*73,-72,1619,1.8,2.4),
            (side*65,-77,1592,.45,.38)
        ],mat='combed')
        # The tight hairline is buried beneath a loose, tapered fringe.
        for i in range(2):
            low=1714 if woman else 1727
            dy=-i*6
            lock(s,'fringe'+tag+str(i),[
                (center-side*6,-82,1763+i*8,10,10,0),
                (center+side*12,-94,1766+i*12,18-i*2,14,side*8),
                (center+side*29,-97+dy,1751+i*11,14-i,12-i,side*3),
                (side*54,-84+dy,low+7+i*14,12-i,9,side*9),
                (side*68,-63+dy,low+i*14,6,7,side*16),
                (side*77,-43+dy,low+3+i*14,.54,.6,0)
            ],'x','hair' if i==0 else 'combed',1)
        s.sweep('silk_strand'+tag,[(center+side*8,-93,1765),
                (side*36,-131,1756),(side*71,-80,1710),(side*76,-62,1671)],2.3,2.8,'combed')
        for i in range(2):
            # A pair of light flyaways interrupts each panel's straight border.
            s.sweep('temple_wisp'+tag+str(i),
                    [(side*(58+i*5),-66,1747-i*12),(side*(108+i*4),-41,1741-i*12),
                     (side*(113-i*3),-5,1716-i*12),(side*(83-i*4),55,1729-i*13)],
                    2.7-i*.7,2.2-i*.6,'combed')
        lock(s,'forelock'+tag,[
            (center-side*3,-49,1782,10,12),
            (center+side*12,-74,1790,18,19),
            (center+side*29,-89,1778,18,13),
            (side*57,-79,1759,14,12),
            (side*80,-48,1759,11,11),
            (side*92,-12,1774,.4,.5)
        ],'x','hair',1)
    # The folded nape ends in individual wisps rather than a horizontal rim.
    for i in range(-2,3):
        u=16*i
        lock(s,'nape_tip_'+str(i+2),[
            (u*.82,93-abs(i)*4,1717,15,17),(u*1.23,93-abs(i)*6,1670,16,18),
            (u*1.18,83-abs(i)*5,1630,14,16),
            (u*.86,65-abs(i)*4,1610,10,10),(u*.56-7,53,1584+abs(i)*5,.82,.9)
        ])
    if woman:
        maiden(s)
    else:
        rider(s)


def rider(s):
    s.section('Head/Topknot')
    lock(s,'free_fringe',[
        (9,-85,1776,9,10),(8,-100,1751,11,9),(-6,-109,1728,7,6),
        (-12,-108,1703,3,4),(-8,-105,1684,.55,.7)
    ],ridges=1)
    s.sweep('thread_brow',[(10,-92,1761),(-24,-119,1734),(-26,-102,1720),(-18,-99,1704)],3.25,2.3,'combed')
    s.spindle('topknot',[(0,41,1779,26,35),(0,43,1824,41,47),
                         (0,46,1863,30,37),(-3,60,1879,19,31),(-6,63,1886,6,12)],
              'hair',count=28)
    for j,z in enumerate([1822,1838,1851]):
        s.spindle('comb_ring'+str(j),[(0,42,z-6,42,50),(0,42,z,44,52),
                               (0,42,z+6,41,48)],'edge' if j!=1 else 'groove',count=32)
    s.spindle('jade_ridge',[(0,-4,1799,2,6),(0,-9,1835,21,9),
                          (0,-5,1860,11,7),(0,9,1904,1.1,1.4)],'tool',count=8,soft=25)
    s.orb('jade_inlay',(0,-17,1836),(8,5,14),'groove')
    for side,tag in SIDES:
        s.sweep('comb_wing'+tag,[(side*6,-13,1821),(side*16,-21,1852),
                  (side*36,-3,1850),(side*58,16,1881)],6.6,7.3,'edge')
    s.spindle('pin', [(-81,51,1841,1,1),(-54,51,1841,5,5),(48,51,1841,4,4),
                    (72,51,1841,8,8),(88,51,1841,1,1)],'tool',axis='x',count=10)
    s.section('Head/Ponytail')
    for i in range(-2,3):
        v=i*13
        c=abs(i)
        lock(s,'cascade_'+str(i+2),[
            (v,62,1866,13,19),(v-14,110-c*4,1854,15,34),
            (v-44,165-c*6,1789,23,36),(v-73,191-c*10,1680,22,31),
            (v-106,185+i*13,1567,19,26),(v-211,178+i*16,1430+c*16,16,19),
            (v-315,219+i*19,1358+c*21,11,12),
            (v-437+sin(i)*41,225+i*26,1298+c*15+11*i,.82,.8)
        ],mat='combed' if i==1 else 'hair',ridges=1)
    for i in range(3):
        s.sweep('pony_thread_'+str(i),[(-24+i*22,117,1841),
            (-123-i*17,218+i*18,1659),(-24-i*31,97,1386),
            (-468+i*43,173+i*38,1280+i*24)],8-i,5,'combed',.066,30)
    for i in range(2):
        s.ribbon('knot_streamer_'+str(i),[
            (12,75,1842,4,13,7),(-88,125,1808,7,8,15),(-225,135+i*59,1670+i*49,12,9,20),
            (-392,159+i*103,1652+i*49,-4,17,9),(-565-i*76,128+i*183,1709-i*24,8,7,8)
        ],'fold' if i else 'under',3.8,True,6)


def maiden(s):
    s.section('Head/Jade')
    s.orb('twist',(0,67,1794),(69,67,55),'hair',count=32)
    for side,tag in SIDES:
        lock(s,'bun'+tag,[(side*41,80,1754,23,17),
              (side*54,72,1790,32,32),(side*43,70,1825,31,29),
              (side*23,68,1846,14,22),(side*18,68,1852,4,8)],ridges=1)
        s.orb('pearl'+tag,(side*79,-13,1652),(5,4,5),'edge')
        chain=[(side*79,-13,1652),(side*83,-18,1640),
               (side*86,-13,1622),(side*87,-9,1607)]
        s.wire('pendant'+tag,chain,1.09,'tool')
        s.spindle('pear_drop'+tag,[(side*87,-9,1587,.88,.8),(side*87,-9,1598,5,6),
                                  (side*87,-9,1611,.9,1)],'edge')
    # Asymmetric forked hairpin with white egret plumes.
    s.spindle('jade_pin',[(-130,74,1769,1,1),(-95,74,1778,4,4),
                           (71,74,1817,4,4),(99,74,1824,7,7),(122,74,1830,1,1)],
              'edge',axis='x',count=10)
    s.orb('jade_button',(87,54,1810),(14,13,14),'groove')
    for i in range(4):
        s.spindle('wing_comb_'+str(i),[
            (76,57,1801+i*2,4,6),(105,45,1812+i*9,7,9),
            (128-i*5,46,1816+i*15,7.2,7.3),
            (159-i*11,56,1818+i*22,.57,.8)
        ],'edge' if i!=2 else 'tool',axis='x',count=9)
    for i in range(2):
        h=1721-i*28
        s.wire('chain_'+str(i),[(106+i*10,52,1818),(113+i*10,51,1797),(111+i*10,51,h)],1.3,'tool')
        s.orb('dew_'+str(i),(111+i*10,51,h),(4,4,8),'edge')
    s.section('Head/LongHair')
    # Delicate parted fringe and a loose strand along each cheekbone.
    for side,tag in SIDES:
        lock(s,'temple_fan'+tag,[
            (-5+side*8,-94,1764,4,5),(-5+side*22,-104,1746,8,6),
            (side*49,-94,1725,5,5),(side*62,-78,1702,2.8,1.8),
            (side*57,-77,1679,.49,.51)],mat='combed')
        s.sweep('loose_strand'+tag,[(side*72,-47,1701),(side*85,-87,1646),
                 (side*49,-76,1620),(side*55,-85,1580)],2.1,2.1,'combed')
    s.sweep('light_fringe',[(-11,-95,1766),(-6,-124,1756),
            (33,-102,1739),(46,-92,1715)],2.65,2.8,'combed')
    for i in range(-2,3):
        u=i*18
        lock(s,'drape_'+str(i+2),[
            (u*.5,94,1810,10,15),(u,122-abs(i)*4,1773,16,20),
            (u*1.44,129-abs(i)*6,1712,17,22),(u*1.31,126-abs(i)*3,1649,19,22),
            (u*1.4-11,166+i*5,1538,16,17),(u*1.58-63,185+i*8,1399,14,15),
            (u*1.7-176+16*i,212+i*13,1190+i*36,6,11),
            (u*1.75-369,243+i*21,1002+i*27,.61,.55)
        ],ridges=1)
    for i in range(-3,4):
        u=i*18
        c=abs(i)
        lock(s,'veil_'+str(i+3),[
            (u*.62,78,1802,14,20),(u*1.08,94-c*8,1733,19,26),
            (u*1.3,104-c*10,1642,18,28),(u*1.47-16,136+i*7,1549,17,26),
            (u*1.7-62,151+i*9,1393,23,24),(u*1.6-132,175+i*15,1252,20,25),
            (u*1.74-172,218+i*18,1123,17,22),(u*1.63-296,236+i*20,987+c*21,11,18),
            (u*1.68-416+sin(i)*37,216+i*21,861+c*36+21*i,.7,.62)
        ],mat='combed' if i in (-2,2) else 'hair',ridges=1)
    for side,tag in SIDES:
        lock(s,'tendril'+tag,[
            (side*66,12,1710,14,14),(side*83,18,1655,11,11),
            (side*92,-24,1580,10,12),(side*101,-86,1521,9,11),
            (side*98,-121,1440,9,8),(side*90,-143,1361,7,7),
            (side*121,-135,1284,.55,.61)
        ],ridges=1)
    for i in range(3):
        s.sweep('veil_thread_'+str(i),[(-63+24*i,98+16*i,1672),
            (-107-i*46,168+i*14,1444),(-145+i*77,123,1186),
            (-532+i*30,184+i*35,896+i*27)],7.85-i,6,'combed',.08,32)
    for i in range(2):
        s.ribbon('silk_streamer_'+str(i),[(37,114,1797,4,5,13),(-83,172,1669,11,8,21),
                (-226,217+i*56,1541+i*29,17,9,14),(-373,172+i*151,1511-i*17,5,21,12),
                (-550-i*65,183+i*147,1399-i*117,-5,11,8)],'fold' if not i else 'robe',3.7,True,6)
