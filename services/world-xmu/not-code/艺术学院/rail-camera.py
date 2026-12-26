from math import cos, sin, sqrt, log, exp
import sys
# Map positions are based on features that can be associated across the road plan and two overhead images.
# A-cylinder grade sets the relative height origin. Y priors only regularize ambiguous roof associations.
controls = [
# key, x, z, y, map sigma, y sigma, pixels in 10.4, 6.1 and a1/full19
('aCylinderLow', 471.5, 376.2, 0, 2.4, 0, (802,739),(790,746),(879,568)),
('aCylinderHigh',471.5,376.2,20.5,2.4,5,(783,327),(777,532),(873,317)),
('redTop',493.3,398.6,13,3.2,5,(1270,379),(1008,553),(1172,378)),
('redFoot',493.3,398.6,5,3.2,5,(1264,522),(1009,621),(1175,466)),
('ovalTop',476.8,399.0,7,3.2,5,(1195,585),(987,652),(1118,499)),
('ovalFoot',476.8,399.0,4,3.2,5,(1189,663),(985,684),(1113,535)),
('fBridgeRoof',460.8,356.8,19,3,5,(420,386),(581,563),(669,356)),
('fBridgeRoofTower',461.3,352.5,22,3,7,(422,276),(586,522),(666,284)),
('fOverlook',475.0,342.2,24,3,7,(319,178),(516,488),(615,248)),
('farA',517.7,375.5,18,4,5,(1150,142),(920,452),(1117,253)),
('aRoofSide',478.8,380.2,18,3,5,(969,400),(872,563),(972,360)),
('walkRoofWest',471.5,389.5,4,3.5,6,(928,657),(845,700),(947,529)),
('annexBackCornerW',431.0,362.7,6,3.5,6,(241,813),(507,799),(528,581)),
('annexBackCornerE',440.6,369.0,6,3.5,6,(482,798),(637,782),(672,579)),
('gateTopMid',458.8,388.7,4,5,5,(756,888),(778,820),None),
]
size=[(1920,1080),(1920,1080),(1671,940)]
def camera(v):
    x,y,z,heading,pitch,roll,f = v[:7]
    right=(cos(heading),0,sin(heading))
    down=(-sin(heading)*sin(pitch),-cos(pitch),cos(heading)*sin(pitch))
    forward=(sin(heading)*cos(pitch),-sin(pitch),-cos(heading)*cos(pitch))
    return (x,y,z), exp(f), right,down,forward,cos(roll),sin(roll)
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def project(v, p, index):
    center,f,r,d,g,c,s = v
    dr=tuple(a-b for a,b in zip(p,center))
    a,b,w = dot(dr,r),dot(dr,d),dot(dr,g)
    u = (a*c-b*s)*f/w+size[index][0]/2
    q = (a*s+b*c)*f/w+size[index][1]/2
    return u,q
def solve(a,b):
    a=[list(x)+[q] for x,q in zip(a,b)]
    n=len(b)
    for j in range(n):
        k=max(range(j,n),key=lambda i:abs(a[i][j]))
        a[j],a[k]=a[k],a[j]
        diag=a[j][j]
        if abs(diag)<1.e-12: return [0]*n
        a[j] = [v/diag for v in a[j]]
        for k in range(n):
            if k==j or abs(a[k][j])<1.e-12:
                continue
            q=a[k][j]
            row=a[k]
            a[k]=[v-q*m for v,m in zip(row,a[j])]
    return [x[-1] for x in a]
def lm(fun, param, n=65):
    d=[0.001]*len(param)
    y=fun(param)
    score=dot(y,y)
    lam=.05
    for t in range(n):
        ja=[]
        for j,step in enumerate(d):
            p=param[:]
            p[j]+=step
            ja.append([(v-q)/step for v,q in zip(fun(p),y)])
        a=[[dot(u,v) for v in ja] for u in ja]
        b=[-dot(u,y) for u in ja]
        accepted=False
        for k in range(15):
            m=[r[:] for r in a]
            for j in range(len(param)): m[j][j]+=lam*max(1,a[j][j])
            diff=solve(m,b)
            trial=[v+q for v,q in zip(param,diff)]
            if min(trial[6],trial[13],trial[20])<3 or max(trial[6],trial[13],trial[20])>11:
                lam*=4
                continue
            try: test=fun(trial)
            except (OverflowError, ZeroDivisionError):
                lam*=4
                continue
            score2=dot(test,test)
            if score2<score:
                accepted=True
                if score-score2<1e-8: return trial,score2
                param,y,score=trial,test,score2
                lam=max(.0000001,lam*.35)
                break
            lam*=4
        if not accepted: break
    return param,score
def ray(cam,p,k):
    center,f,r,d,g,c,s = cam
    a,b = (p[0]-size[k][0]/2)/f,(p[1]-size[k][1]/2)/f
    a,b=a*c+b*s,-a*s+b*c
    v=[a*i+b*j+l for i,j,l in zip(r,d,g)]
    length=sqrt(dot(v,v))
    return center,[x/length for x in v]
def triang(cams, obs):
    rays=[ray(c,p,k) for k,(c,p) in enumerate(zip(cams,obs)) if p]
    A=[[0.0]*3 for _ in range(3)]
    B=[0.0]*3
    for C,u in rays:
        Q=[[(1 if i==j else 0)-u[i]*u[j] for j in range(3)] for i in range(3)]
        for i in range(3):
            for j in range(3): A[i][j]+=Q[i][j]
            B[i]+=dot(Q[i],C)
    loc=solve(A,B)
    reproj=[tuple(round(v,1) for v in project(c,loc,k)) for k,(c,p) in enumerate(zip(cams,obs)) if p]
    return [round(v,2) for v in loc],reproj
def fit(ctrl):
    start = [420,45,442,.57,.46,0,log(1250), 410,55,495,.40,.32,0,log(1700), 400,43,454,.65,.41,0,log(1310)]
    pts={}
    def add(key,value):
        pts[key]=len(start)
        start.append(value)
    for name,x,z,y,sz,sy,*_ in ctrl:
        key=('aCylinder' if name.startswith('aCylinder') else 'red' if name.startswith('red') else 'oval' if name.startswith('oval') else name)
        if (key,'X') not in pts:
            add((key,'X'),x)
            add((key,'Z'),z)
        if sy: add((name,'Y'),y)
    def coord(p,name,axis,key):
        if axis=='Y': return p[pts[(name,axis)]] if (name,axis) in pts else 0.
        return p[pts[(key,axis)]]
    def allpoints(p):
        for name,x,z,y,sz,sy,*views in ctrl:
            key=('aCylinder' if name.startswith('aCylinder') else 'red' if name.startswith('red') else 'oval' if name.startswith('oval') else name)
            yield name,(coord(p,name,'X',key),coord(p,name,'Y',key),coord(p,name,'Z',key)),(x,y,z,sz,sy),views
    def residual(p):
        cs=[camera(p[i:i+7]) for i in (0,7,14)]
        terms=[]
        for name, xyz, (x,y,z,sz,sy), views in allpoints(p):
            terms.extend(((xyz[0]-x)/sz,(xyz[2]-z)/sz))
            if sy: terms.append((xyz[1]-y)/sy)
            for k,(view,ca) in enumerate(zip(views,cs)):
                if not view: continue
                projected=project(ca,xyz,k)
                sigma=5 if name in ('aCylinderLow','aCylinderHigh','redTop','fOverlook') else 9
                terms.extend((v-target)/sigma for v,target in zip(projected,view))
        for j in (0,7,14):
            terms.append(p[j+5]/.035)
            terms.append((p[j+6]-log(1450))/.5)
        return terms
    p,score=lm(residual,start)
    cams=[camera(p[j:j+7]) for j in (0,7,14)]
    return score,p,cams,list(allpoints(p))
stair_corner = [(647, 488), (690, 635), (789, 438)]
candidates = {
    "courtyard U landing": (483.1, 358.0),
    "bridge north stair": (468.7, 359.9),
    "gate-adjacent stair": (460.8, 388.2),
}
control_groups = (
    (),
    ("gateTopMid",),
    ("farA",),
    ("annexBackCornerW", "annexBackCornerE"),
    ("aRoofSide",),
    ("redTop", "redFoot"),
    ("fBridgeRoof", "fBridgeRoofTower"),
    ("fOverlook",),
    ("walkRoofWest",),
)

def compare_candidates(cameras):
    for label, (x, z) in candidates.items():
        offsets = []
        elevations = []
        for index, (view, (px, py)) in enumerate(zip(cameras, stair_corner)):
            lower, upper = -30, 40
            for _ in range(40):
                y = (lower + upper) / 2
                image_x, image_y = project(view, (x, y, z), index)
                if image_y > py:
                    lower = y
                else:
                    upper = y
            offsets.append(round(image_x - px, 1))
            elevations.append(round(y, 1))
        print(label, "horizontal offsets", offsets, "rail-top elevations", elevations)

if __name__ == "__main__":
    groups = control_groups if "--sensitivity" in sys.argv[1:] else ((),)
    for group in groups:
        score, parameters, cameras, points = fit(
            [control for control in controls if control[0] not in group]
        )
        print("omitted", group, "loss", round(score, 1))
        location, reprojection = triang(cameras, stair_corner)
        print("unconstrained X,Y,Z", location, "reprojected pixels", reprojection)
        compare_candidates(cameras)
