"""Lake-facing blocks 015–018. Loaded with construction.py by driver.py.

Use the same estimated dimensions for the white study, the close mesh
and pedestrian surfaces. Documentary sources are listed with the tests.
"""
courts = json.loads((ROOT / "data/survey/teaching-courts.json").read_text())


def classroom_end(d, h):
    # J17-03: dark circular frames below a divided, two-leaf upper light.
    group("Public classroom • circular stair landings")
    panel("chalk",0,d-.35,-.16,1.87,.16,h-.12)
    for s in (-1,1):
        curtain(2.52*s,4.58,h-4.83,h-.47,-.362,4,"aqua","iron",levels=5)
        panel("stone",s*(d/2-.45),.61,-.37,1.08,.18,h-.06)
    panel("chalk",0,.45,-.446,1.32,h-4.98,h-.048)
    for z in (h-6.44,h-10.04):
        disk("navy",0,-.215,z,1.048,.107)
        disk("ocean",0,-.274,z,.922,.045)
        ring("iron",0,-.329,z,.972,.073)
        ring("marble",0,-.26,z,1.123,.103)
        for i in (-1,1):
            block("iron",.337*i,-.331,z,.075,.084,1.779)
            block("iron",0,-.345,z+.347*i,1.845,.084,.078)
    with at(y=-.214):
        doors(3.25,2.73,-.125,.18,"aqua")
    block("stone",0,-.826,3.15,4.287,1.865,.236)


def classroom_lake(p):
    # J17-04. The segmental window is part of the fourth-floor rhythm;
    # the two outer lights stop below its crown. Face 2 looks across Qixia.
    group("Lake wing • white spandrels and three-part segmental window")
    w,d,h=p["w"],p["d"],p["h"]
    with at(0,d/2,rot=pi):
        panel("chalk",0,w-.02,-.17,1.355,.17,h-.068)
        a=-w/2+14.8
        pitch=(w/2-a-1.76)/11
        centre=a+pitch*5.5
        for i in range(5):
            z=.2+(h-.2)/5*i
            for k in range(4):
                curtain(-w/2+2.62+3.19*k,1.992,z+1.06,z+2.443,-.322,2,"slate","iron",True)
            for j in range(11):
                if i==3 and 4<=j<=6:
                    continue
                x=a+(j+.5)*pitch
                curtain(x,pitch-.98,z+.574,z+2.907,-.318,4,"aqua","iron",True)
                panel("limestone",x,pitch-.79,-.424,-.173,z+.431,z+.568)
            panel("stone",.07,w+.083,-.283,.231,z+3.248,z+3.465)
        with at(centre):
            base=11.438
            rad=pitch*1.39
            rise=2.27
            arc=arch_curve(rad,base,rise,40)
            elev("ocean",arc,-.306,-.134)
            pipe("iron",[(x,-.361,z) for x,z in arc],.059,8,False,(0,1,0))
            for t in seq(-.9,.9,14):
                v=rise*sqrt(1-t*t)
                panel("iron",t*rad,.061,-.391,-.294,base,base+v)
            for z in (0.,1.38):
                block("iron",0,-.366,base+z,2*rad*sqrt(1-(z/rise)**2),.082,.079)
            for s in (-1,1):
                panel("chalk",s*.5*pitch,.498,-.433,.005,base-.39,base+rise+.34)
        panel("stone",0,w+.71,-.711,.218,h-.269,h+.068)


def lecture_link(p):
    group("Round lecture room • stair windows and gallery")
    study=courts["lecture"]
    r, x, top=study["radius"],study["axis"],study["top"]
    half=p["w"]*.5
    block("stone",-5.03,0,9.635,23.62,10.51,19.27)
    for s in (-1,1):
        for i in range(5):
            z=i*3.82+.32
            curtain(-5.03,22.91,z,z+3.109,-5.457*s,15,"aqua","iron",True)
    with at(x):
        spindle("chalk",0,0,[(0,r-.06),(.4,r),(top,r)],64)
        spindle("stone",0,0,[(0,r+.14),(.24,r+.14)],64)
        spindle("chalk",0,0,[(top-.04,r+.22),(top+.313,r+.32)],64)
        # J17-02/04: the upper ribbon is continuous, lower windows are
        # separated by tall white piers and narrow horizontal floor bands.
        for k in range(48):
            with at(rot=k*tau/48):
                for i in range(5):
                    z=.3+3.81*i
                    if i<4 and k%6 not in (0,1):
                        continue
                    v=-r-.136
                    block("aqua" if (k+i)%3 else "fir",0,v,z+1.716,1.045,.145,2.572)
                    for j in range(3):
                        block("iron",(j-1)*.52,v-.08,z+1.716,.054,.082,2.61)
                    for j in range(4):
                        block("iron",0,v-.098,z+.419+j*.863,1.07,.063,.063)
        for i in range(5):
            z=.312+3.81*i
            spindle("limestone",0,0,[(z,r+.148),(z+.135,r+.148)],64)
    for i in range(6):
        low=i*3.82
        block("stone",(x-half)/2,0,low+.095,half+x,11.25,.19)
        if i<5:
            for s in (-1,1):
                railing(-1,23.32,s*5.31,low+.187)
    for s in (-1,1):
        for u in (-half+1,-6.2,1.9,9.3):
            block("chalk",u,5.26*s,9.56,.42,.42,19.12)
    for i in range(1,6):
        z=i*3.56+.02
        block("stone",10.9,9.38,z-.14,6.74,8.02,.28)
        if i<5:
            for s in (-1,1):
                with at(10.9+s*3.21,9.38,rot=pi/2):
                    railing(0,7.89,0,z)


def science_lantern(p):
    # J15-01/02/04 and AV1•031. The headroom is a sloping glass
    # roof resting on a tall solid back. The pergola remains open to sky.
    w, d = 9.6, 8.4
    group("Engineering • tower and open grid canopy")
    with at((p["w"]-d)/2+.248,-(p["d"]-w)/2,rot=pi/2):
        stairs_tower(w,d,21.21,6,"aqua")
        block("stone",0,0,21.341,w+1.06,d+1.02,.398)
        for s in (-1,1):
            block("chalk",s*5.066,-5.956,21.367,.546,3.651,.56)
        block("limestone",0,-7.551,21.367,10.715,.529,.61)
        block("metal",0,-7.822,21.226,10.755,.061,.121)
        for i in range(11):
            block("chalk",(i-5)*.883,-5.9,21.279,.186,3.104,.273)
            beam("nickel",((i-5)*.883,-4.15,22.25),((i-5)*.883,-6.011,21.38),.074,.091)
        block("cap",0,2.85,25.905,9.23,1.101,9.14)
        for k in range(7):
            block("shade",0,2.263,22.15+1.26*k,9.35,.082,.032)
        for s in (-1,1):
            block("chalk",s*4.578,2.773,25.978,.332,1.336,9.289)
            profile("aqua", [(-3.54,21.51),(2.41,21.51),(2.41,29.4),(-3.54,24.19)],
                    s*4.295-.069,s*4.295+.069)
        curtain(0,8.75,21.542,24.17,-3.756,8,"aqua","alloy",levels=2)
        for x in seq(-4.39,4.39,8):
            beam("alloy",(x,-3.714,24.185),(x,2.521,29.676),.128,.131)
        for j in range(8):
            x=-4.39+j*1.0975
            sheet("ice" if j%3 else "aqua",
                  [[(x,-3.67,24.24),(x+1.0975,-3.67,24.24)],
                   [(x,2.53,29.674),(x+1.0975,2.53,29.674)]], (0,.098,-.077))
        for k in range(4):
            block("nickel",0,-3.68+k*2.063,24.266+k*1.812,8.86,.138,.083)
        for u in seq(-4.21,4.21,3):
            block("chalk",u,-3.93,22.796,.352,.509,2.551)


def science_front(p):
    # The entrance stair serves a raised platform next to an open walk.
    # The old full-height ground-floor shell would seal this arcade.
    q=courts["science"]
    w, d = p["w"], p["d"]
    group("Engineering • lake arcade and stair")
    top = q["rise"]*q["count"]
    start = q["landing"]
    block("chalk",5.54,1.73,2.603,12.22,4.977,5.206)
    with at(5.54,-.821):
        panel("terracotta",0,11.93,-.14,.203,4.47,4.92)
        doors(3.288,2.86,-.206,top)
        for s in (-1,1):
            curtain(3.908*s,3.814,top+.325,top+2.673,-.206,4,"aqua","iron",True)
    width = q["width"]
    step = q["depth"]/q["count"]
    front = q["front"]
    for i in range(q["count"]):
        z=(i+1)*q["rise"]
        v=-front-q["depth"]+(i+.5)*step
        block("shade",start,v,(z-.04)*.5,width-.048,step,z-.04)
        block("oyster",start,v-.012,z-.025,width,step+.024,.05)
    block("stone",start,-(front+.8)/2,top/2,width,front-.8,top)
    for i in range(6):
        u=(i-2.5)*q["bay"]
        block("chalk",u,-5.35,2.611,.553,.553,5.222)
        block("stone",u,-5.35,5.019,.942,.942,.41)
    for i in range(1,6):
        z=i*3.62
        block("stone",15.46,9.26,z-.115,6.66,6.73,.23)
        if i<5:
            for s in (-1,1):
                with at(15.46+s*3.17,9.26,rot=pi/2):
                    railing(0,6.69,0,z)
    for s in (-1,1):
        block("chalk",15.46+s*3.17,10.47,9.013,.32,.312,18.026)
    # Six horizontal layers. The outward bow is seen in the two
    # middle glass ribbons, with the roof lifting towards the tower.
    group("Engineering • curving bronze transoms")
    block("shadow",-2.42,.19,12.52,w-5.53,11.08,14.78)
    for k in range(5):
        z=5.24+k*3.78
        block("stone",0,0,z,w+.126,d+.06,.345)
    for s in (-1,1):
        with at(s*(w/2-.022),0,rot=s*pi/2):
            for i in range(4):
                z=5.24+i*3.78
                panel("chalk",0,d-.17,-.061,.721,z,z+3.78)
                curtain(0,d-.974,z+.58,z+3.21,-.228,9,"aqua","iron",True)
    with at(0,d/2,rot=pi):
        for i in range(4):
            z=5.24+3.78*i
            curtain(0,w-.06,z+.135,z+3.651,-.021,27,"aqua","nickel",True)
    last=11.617
    for k in range(21):
        x0 = -w/2+k*(last+w/2)/21
        x1 = x0+(last+w/2)/21
        def depth(x):
            return 7.051+1.849*(1-(2*(x+w/2)/(last+w/2)-1)**2)
        y0,y1 = -depth(x0),-depth(x1)
        pitch = hypot(x1-x0,y1-y0)
        with at((x0+x1)/2,(y0+y1)/2,rot=atan2(y1-y0,x1-x0)):
            for i in range(4):
                z=5.24+3.78*i
                panel("limestone",0,pitch+.021,-.092,2.11,z+.02,z+.666)
                panel("chalk",0,pitch+.025,-.164,2.09,z+3.268,z+3.804)
                curtain(0,pitch-.049,z+.63,z+3.28,.082,2,"aqua","iron",True)
                if i in (1,2):
                    panel("metal",0,pitch+.033,-.251,.207,z+.36,z+.518)
                    panel("nickel",0,pitch+.021,-.192,.316,z+3.099,z+3.188)
                if (i==0 or i==3) and k%3==0:
                    block("chalk",0,.179,z+1.941,.452,.846,3.87)
            block("stone",0,.74,5.142,pitch+.015,2.313,.36)
    beam("chalk",(-w/2-.83,-7.77,19.833),(w/2+.43,-7.77,21.361),1.83,.543)
    block("chalk",0,-.46,20.317,w+1.11,d+.95,.362)
    science_lantern(p)


def open_arcade_return(p):
    # The old visibility cut removed the whole strip behind the piloti.
    # Fill only the exposed run between the end of the adjoining wing
    # and the lift. Brass transoms sit behind the plane of the piers.
    group("Engineering • shaded door recesses")
    with at(0,-p["d"]/2):
        panel("stone",13.027,35.74,-.091,.498,.043,5.239)
        for j in range(8):
            x=-2.453+4.391*j
            if j==4:
                with at(x,-.11):
                    doors(3.42,3.16,-.243,.24,"aqua")
            else:
                curtain(x,3.84,.422,3.654,-.261,4,"aqua","iron",True)
            panel("terracotta",x,4.398,-.289,.087,3.823,4.278)
            panel("chalk",x-2.14,.456,-.41,.331,.072,4.919)
        panel("stone",13.11,35.978,-.341,.299,4.277,4.72)


def pierced_screen(width,base,top):
    # Through-thickness crossbars. Behind them a separate glazed skin
    # catches the light without turning the outer grid into painted dots.
    z0=base+.086
    n=round(width/.438)
    m=round((top-z0)/.437)
    curtain(0,width-.09,z0,top-.028,.289,max(3,round(width/1.94)),"navy","iron",levels=5)
    for x in seq(-width/2,width/2,n):
        block("stone",x,.036,(top+z0)/2,.096,.297,top-z0)
    for z in seq(z0,top,m):
        block("limestone",0,.046,z,width,.294,.091)
    for s in (-1,1):
        block("stone",s*width/2,.003,(top+z0)/2,.186,.376,top-z0)


def screen_hall(p):
    # M puts the small freestanding roof inside the approach to the
    # central wing. Keep the documented open circulation around the screen.
    q=courts["hall"]
    dx=q["x"]-p["x"]
    dy=p["z"]-q["z"]
    c,s=cos(p["yaw"]), sin(p["yaw"])
    a=q["edge"]
    with at(c*dx+s*dy,c*dy-s*dx,rot=q["yaw"]-p["yaw"]):
        group("Humanities • three-sided approach stair")
        level=q["count"]*q["rise"]
        for i in range(q["count"]):
            v=a+(q["count"]-i)*q["run"]
            z=i*q["rise"]
            block("oyster",0,(a-v)/2,z+(q["rise"]-.044)/2,2*v-.037,v+a-.032,q["rise"]-.044)
            block("stone",0,(a-v)/2,z+q["rise"]-.022,2*v,v+a,.044)
            for j in range(-6,7):
                block("shade",2.08*j+(.59 if i%2 else -.38),-v+.19,z+q["rise"]-.002,.013,.38,.006)
        group("Humanities • lattice walls and canopy")
        top=q["top"]-.45
        w=q["side"]
        block("shadow",0,0,(level+top)/2,w-.879,w-.878,top-level)
        block("chalk",0,0,top+.216,q["canopy"],q["canopy"],.432)
        block("stone",0,0,top+.446,q["canopy"]+.09,q["canopy"]+.09,.056)
        block("cap",0,0,top+.54,w+.26,w+.26,.183)
        for k in range(4):
            with at(rot=k*pi/2):
                with at(0,-w/2):
                    if k%2==1:
                        pierced_screen(w,level,top)
                    else:
                        for side in (-1,1):
                            with at(side*(w+3.63)/4):
                                pierced_screen((w-3.63)/2,level,top)
                        panel("brick",0,3.53,-.042,.516,level,level+4.87)
                        curtain(0,3.18,level+4.91,top-.192,-.181,4,"aqua","metal",levels=3)
                        doors(2.676,3.12,-.235,level+.017,"slate")
                        block("navy",0,-.173,level+3.837,1.78,.062,.494)
                for i in range(-2,2):
                    x=i*4.07
                    col("alloy",x,-8.14,level,top,.19,24)
                    col("metal",x,-8.14,level,level+.12,.225,24)
                    col("nickel",x,-8.14,top-.097,top,.216,24)
                for x in seq(-5.72,5.72,3):
                    col("aluminium",x,-7.47,top-.027,top+.01,.179,12)


def economics_crossing(p):
    # A single rounded end faces the water. The three gallery storeys
    # cross an open ground floor, rather than a second enclosed drum.
    q=courts["passage"]
    x, r = p["w"]/2-.37, q["radius"]
    group("Economics • glazed drum and short link")
    with at(x):
        curtain_drum(r,q["height"],48,"aqua",-.46)
        spindle("stone",0,0,[(q["height"]+.11,r-.39),(q["height"]+.44,r-.44)],48)
    with at(0,-q["offset"]):
        left, right=-p["w"]/2,x-r+.66
        span=right-left
        u=(right+left)/2
        for k in range(4):
            z=k*4.12
            block("limestone",u,0,z+.13,span,q["width"],.26)
            if k<3:
                for side in (-1,1):
                    block("terracotta",u,side*2.261,z+3.782,span,.179,.507)
                    if k:
                        railing(u,span-.232,side*2.04,z+.28)
        for u in (-15,-10,-5,0,5,10):
            for s in (-1,1):
                block("chalk",u,s*1.97,q["height"]/2,.45,.45,q["height"])


def high_links():
    group("Economics • gallery returns")
    for x in (-14.82,22.69):
        with at(x,-13.66,rot=pi/2):
            for i in range(1,5):
                z=i*3.57
                block("limestone",0,0,z-.135,18.24,4.71,.27)
                if i<4:
                    for s in (-1,1):
                        railing(0,17.92,s*2.146,z+.013)
            for v in (-6.81,-1.31,5.49):
                for s in (-1,1):
                    block("chalk",v,s*2.141,7.14,.433,.401,14.28)
