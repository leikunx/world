"""Tailored sea-salt cotton and ribbon details for Xia Zhiqing."""

from math import cos, exp, pi, sin, tau

import bpy
from mathutils import Vector

from linyu_detail import Surface, curve_paths, fixed_material, hair_lines, inset_heel, relief, surface_line, surface_piece
from refinement import colour_panel
from yanfei_detail import tube


def strip(surface, name, stations, material, width, lift=.0013):
    rows, faces = [], []
    samples = list(curve_paths(stations, 5))
    for i, center in enumerate(samples):
        tangent = (samples[min(i+1, len(samples)-1)]-samples[max(i-1, 0)]).normalized()
        across = Vector((tangent.y, -tangent.x))
        row = []
        for j in range(5):
            point = center + across*((j-2)*width/4)
            hit = surface.point((point.x, -.44, point.y), (0, 1, 0), lift)
            if hit is None:
                break
            row.append(hit)
        if len(row) == 5:
            rows.append(row)
    for i in range(len(rows)-1):
        for j in range(4):
            a = 5*i+j
            faces.append((a, a+1, a+6, a+5))
    return surface_piece(("zhiqing", "Clothes", "Cross collar"), name,
                         [v for row in rows for v in row], faces, material)


def neck_opening(bodice):
    """One continuous throat and décolletage under the two bound lapels.

    The exposed V follows the jacket surface at the sternum and blends into
    an elliptical neck. Keeping a single front surface avoids doubling the skin
    at the base of the throat during a turn of the head.
    """
    profile = [
        (1290,14, -78, 20), (1306,24, -88, 25), (1320,35, -91, 34),
        (1345,41, -89, 39), (1370,49, -77, 43), (1390,51, -61, 51),
        (1403,48, -47, 55), (1414,43,-37, 55), (1425,39,-31,51),
        (1440,36,-28,46), (1455,35,-27,44), (1488,38,-27,49),
        (1519,37,-26,48),(1542,25,-15,39),
    ]
    vertices, faces = [], []
    rings=list(curve_paths(profile, 2))
    count=44
    for row, (z,w,fore,back) in enumerate(rings):
        v=max(0., min(1., (1419-z)/22))
        blend=v*v*(3-2*v)
        for i in range(count):
            angle=tau*i/count
            x=w*sin(angle)
            front=cos(angle)
            y=(fore+back)*.5-(back-fore)*.5*front
            if front>0 and blend:
                hit=bodice.point((x*.001,-.45,z*.001),(0.,1.,0.),0)
                if hit is not None:
                    exposed=max(.1,min(1.,(z-1306)/97))
                    width= .5 + 46*exposed**.83
                    cover=max(0.,min(1.,(width-abs(x)+7.)/11))
                    follow=max(0.,min(1.,(front-.05)*4))*blend
                    target=1000*hit.y + 6.2 - 9.45*cover
                    y=y*(1-follow)+target*follow
            vertices.append((x*.001, y*.001, z*.001))
            if row:
                j=(i+1)%count
                lo=(row-1)*count
                faces.append((lo+i,lo+j,lo+count+j,lo+count+i))
    faces.append(tuple(reversed(range(count))))
    faces.append(tuple(range(len(vertices)-count,len(vertices))))
    return surface_piece(("zhiqing", "Body", "Neck"), "zhiqing_Neck", vertices, faces, "Skin")


def fit_neckline(part):
    # Recess the front edge where it meets bare skin and keep the shoulders full.
    for vertex in part.object.data.vertices:
        p = vertex.co
        vertical = min(1., max(0., (p.z-1.383)/.032))
        center = min(1., max(0., (.065-abs(p.x))/.023))
        if p.y < .007:
            p.y += .010*vertical*center
    part.object.data.update()


def hair_band(surface):
    verts, faces = [], []
    rows, columns = 45, 7
    radii, profiles = [], []
    for i in range(rows):
        a = .22 + (pi-.44)*i/(rows-1)
        ca, sa = cos(a), sin(a)
        profile, row = [], []
        for j in range(columns):
            y = .034 - .057*sa + .005*ca + (j/(columns-1)-.5)*.019*(.50+.50*sa)
            hit = surface.point((.24*ca,y,1.582+.24*sa), (-ca,0,-sa), 0)
            if hit is None:
                return None
            row.append(hit.x*ca+(hit.z-1.582)*sa)
            profile.append((ca,sa,y))
        radii.append(row)
        profiles.append(profile)

    # Bridge neighboring locks rather than tracing their abrupt individual ridges.
    envelope = [[max(radii[k][j] for k in range(max(0,i-2),min(rows,i+3)))
                 for j in range(columns)] for i in range(rows)]
    for i, profile in enumerate(profiles):
        for j, (ca,sa,y) in enumerate(profile):
            samples = (envelope[min(rows-1,max(0,i+shift))][j] for shift in (-2,-1,0,1,2))
            radius = sum(w*r for w,r in zip((1,4,6,4,1),samples))/16
            rolled = .00075*sin(pi*j/(columns-1))
            radius += .00125 + rolled
            verts.append((radius*ca,y,1.582+radius*sa))
    for i in range(rows-1):
        for j in range(columns-1):
            a = i*columns+j
            faces.append((a,a+columns,a+columns+1,a+1))
    part = surface_piece(("zhiqing", "Head", "Ribbon"), "zhiqing_HeadBlueHairBand", verts, faces, "Accent")
    trim = relief(("zhiqing", "Head", "Ribbon"), "zhiqing_HeadRibbonPiping",
                  [(verts[j::columns],.00052) for j in (0,columns-1)], "Accent")
    return part, trim


def taper_ribbon(part):
    is_posterior = "hairponylock" in part.name or "ponyribbontail" in part.name
    is_bow = "ponyribbonfold" in part.name
    if not is_posterior and not is_bow:
        return
    for vertex in part.object.data.vertices:
        p = vertex.co
        height = max(0, min(1., (1.523-p.z)/.224))
        if is_posterior:
            p.x *= 1-.43*height
            p.z -= .025*height**1.13
            p.y += .016*height
        elif is_bow:
            p.x *= 1.20
            p.y += .0025*sin(120*p.x)
    part.object.data.update()


def trouser_folds(part):
    for vertex in part.object.data.vertices:
        p = vertex.co
        x,y,z = p
        sign = 1 if x >= 0 else -1
        center_x = sign*(.105-.025*min(1., max(0., (z-.20)/.76)))
        drape = exp(-((z-.397)/.215)**2)
        drape += .33*exp(-((z-.675)/.153)**2)
        drape *= min(1., max(0., (z-.227)/.11))
        p.x = center_x+(x-center_x)*(1+.23*drape)
        p.y = .008+(y-.008)*(1+.17*drape)
        crease = .0034*drape*sin(157*(x-center_x)+21*z+11*sign)
        crease += .0047*exp(-((z-.264-.073*(x-center_x))/.03)**2)*sin(177*z+61*x)
        crease += .0026*exp(-((z-.892-.22*x)/.052)**2)*sin(159*x+14*z)
        p.y += .68*crease*(1 if y > .008 else -1)
        waist = max(0.,min(1.,(z-.93)/.116))**1.6
        p.z += .042*waist
        p.x *= 1+.037*waist
        p.y *= 1+.044*waist
    part.object.data.update()


def fit_shoe(part):
    for vertex in part.object.data.vertices:
        p = vertex.co
        # Reduce the bulky midsole and raise the heel cover just enough to meet the foot.
        if p.z < .029:
            p.z *= .86
        else:
            p.z -= .00406
        rise = min(1., max(0., (p.z-.044)/.057))*min(1., max(0., (p.y+.016)/.070))
        p.z += (.028 if 'bootcanvas' in part.name else .009)*rise
    part.object.data.update()


def floral(parts, surface, placement, section, name, plane="front"):
    """Tiny relief embroidery built from twigs and five-point jasmine rosettes."""
    lines = []
    for cx, cz, size, slant in placement:
        plant = [
            [(cx,cz-size*.77),(cx+size*.08*slant,cz-size*.40),(cx+size*.12*slant,cz)],
            [(cx+size*.04*slant,cz-size*.5),(cx-size*.39,cz-size*.33),(cx-size*.51,cz-size*.17)],
            [(cx+size*.04*slant,cz-size*.41),(cx+size*.31,cz-size*.23),(cx+size*.43,cz-size*.06)],
        ]
        for path in plant:
            lines.append((surface_line(surface,path,plane,.00082,4),.00062))
        bx, bz = cx+size*.12*slant, cz
        for k in range(5):
            a = tau*k/5 + .33*slant
            x, z = .31*size*cos(a), .31*size*sin(a)
            w, l = -z*.44, x*.44
            path = [(bx,bz),(bx+.69*x+w,bz+.69*z+l),(bx+x,bz+z),
                    (bx+.63*x-w,bz+.63*z-l),(bx,bz)]
            lines.append((surface_line(surface,path,plane,.00084,3),.00063))
    decoration = relief(("zhiqing", "Clothes", section), name, lines, "Accent")
    if decoration:
        parts.append(decoration)


def drawstrings():
    lines = []
    for sign in (-1, 1):
        loop = [(0,-.075,1.078),(.024*sign,-.083,1.070),(.023*sign,-.09,1.053),
                (.009*sign,-.09,1.055),(0,-.075,1.078)]
        end = [(0,-.075,1.078),(.009*sign,-.085,1.053),(.012*sign,-.090,1.030),
               (.016*sign,-.094,1.020)]
        lines.extend(((list(curve_paths(loop, 4)), .00135),(list(curve_paths(end, 4)), .00137)))
    return relief(("zhiqing", "Clothes", "Waist"), "zhiqing_PelvisJoggerDrawcord", lines, "Accent")


def bracelets(parts):
    forearm = next(part for part in parts if part.name == "zhiqing_forearmskin_l")
    z = forearm.minimum.z+.036
    upper = Surface((forearm,))
    ring = []
    for i in range(41):
        angle = tau*i/40
        d = Vector((sin(angle),-cos(angle),0))
        center = Vector((forearm.maximum.x-.020, forearm.minimum.y+.027,z))
        hit = upper.point(center+d*.11, -d, .0007)
        if hit is not None:
            ring.append(hit)
    return relief(("zhiqing","Clothes","Sleeves","L"),"zhiqing_ForearmShellBracelet_L",
                  [(ring,.00142)],"Hardware")


def tendrils():
    """Curved side part, fine fringe and a loose lock outside the hairband."""
    curves = (
        ((.013,-.068,1.674,.004), (-.003,-.092,1.646,.009), (-.024,-.096,1.631,.009),
         (-.054,-.081,1.616,.005), (-.062,-.070,1.591,.0005)),
        ((.005,-.086,1.659,.004),(-.006,-.100,1.629,.003),(-.015,-.101,1.615,.0004)),
        ((.012,-.081,1.671,.003),(.021,-.096,1.644,.006),(.047,-.088,1.631,.007),
         (.060,-.078,1.601,.003),(.059,-.081,1.589,.0004)),
        ((.041,-.071,1.655,.004),(.061,-.073,1.620,.005),(.073,-.059,1.584,.0035),
         (.073,-.057,1.554,.002),(.063,-.065,1.535,.0004)),
    )
    for i, curve in enumerate(curves):
        yield tube('zhiqing', ('Head','Ribbon'), f'zhiqing_hair_wisp_{i}',
                   [(*xyz, radius, radius*.64) for *xyz, radius in curve], 'Hair', count=7, steps=4)


def prepare(parts):
    obsolete = ("zhiqing_neck", "zhiqing_torsostandcollar", "zhiqing_torsocollarbinding", "zhiqing_torsoasymmetricplacket",
                "zhiqing_torsoplacketedging", "zhiqing_torsoshellsnap", "zhiqing_torsopatchpocket",
                "zhiqing_pelviswaistband", "zhiqing_upperarmsleevecuff", "zhiqing_bootanklesock")
    kept = []
    for part in parts:
        name = part.name
        obj = part.object
        if name.startswith(obsolete):
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        taper_ribbon(part)
        if name == "zhiqing_pelvistrouser":
            trouser_folds(part)
        elif "shintrouserturnup" in name:
            obj["roster_material"] = "Accent"
        elif name == "zhiqing_torsocroppedhem" or "torsotopstitch" in name:
            obj["roster_material"] = "Main"
        elif name == "zhiqing_torsocottonunderlayer":
            obj["roster_material"] = "Skin"
            for vertex in obj.data.vertices:
                point = vertex.co
                amount = .050*exp(-((point.z-1.067)/.043)**2) + .18*min(1.,max(0.,(point.z-1.25)/.125))
                point.x *= 1-amount
                point.y *= 1-.7*amount
            obj.data.update()
        elif name.startswith("zhiqing_shinankle"):
            inset_heel(part,.110 if name.endswith("_l") else -.110,.0085,.137)
        elif name.startswith("zhiqing_boot"):
            fit_shoe(part)
            obj["roster_material"] = "Grip" if "outsole" in name else "Trim"
        elif "ponyribbon" in name:
            obj["roster_material"] = "Accent"
        kept.append(part)
    parts[:] = kept

    coat = next(part for part in parts if part.name == "zhiqing_torsocroppedjacket")
    bodice = Surface((coat,))
    neck = neck_opening(bodice)
    parts.append(neck)
    parts.extend(tendrils())
    fit_neckline(coat)
    under = [(-.048,1.406),(-.054,1.380),(-.034,1.341),(.008,1.312)]
    over = [(.054,1.405),(.053,1.378),(.029,1.34),(-.020,1.31),(-.050,1.279),
            (-.077,1.253),(-.089,1.218)]
    parts.append(strip(bodice, "zhiqing_TorsoUnderlapBinding", under, "Accent",.020,.004))
    parts.append(strip(bodice, "zhiqing_TorsoCrossCollar", over, "Accent",.027,.0044))
    neckline = [(.037,1.408),(.035,1.381),(.016,1.349),(-.029,1.319),
                (-.057,1.291),(-.086,1.251)]
    thin = relief(("zhiqing","Clothes","Cross collar"),"zhiqing_TorsoCollarTopstitch",
                  ((surface_line(bodice,neckline,lift=.0045),.00080),), "Main")
    if thin:
        parts.append(thin)
    closure = [(-.089,1.235),(-.091,1.206),(-.093,1.171),(-.095,1.117)]
    knots = [
        [(-.104,z+.004),(-.097,z+.002),(-.087,z-.003),(-.080,z-.002)]
        for z in (1.231,1.183)
    ]
    fastener = relief(("zhiqing","Clothes","Cross collar"),"zhiqing_TorsoKnottedFasteners",
                      [(surface_line(bodice,closure,lift=.0008),.00106),
                       *((surface_line(bodice,path,lift=.0015),.00156) for path in knots)],"Accent")
    if fastener:
        parts.append(fastener)
    necklace = [(-.040,1.410),(-.027,1.390),(-.001,1.367),(.026,1.389),(.040,1.409)]
    skin = Surface((neck,coat))
    accessory = relief(("zhiqing","Clothes","Cross collar"),"zhiqing_TorsoShellNecklace",
                       ((surface_line(skin,necklace,lift=.0018),.00098),), "Hardware")
    if accessory:
        parts.append(accessory)
        center = skin.point((0, -.44, 1.361), (0, 1, 0), .0031)
        if center is not None:
            shell = tube('zhiqing', ('Clothes','Cross collar'), 'zhiqing_shell_drop',
                         [(0.,center.y,1.368,.001,.001), (0.,center.y-.003,1.358,.0055,.003),
                          (0.,center.y-.004,1.353,.0006,.0006)], 'Hardware', count=10)
            parts.append(shell)

    floral(parts,bodice,[(.082,1.346,.035,1),(.110,1.211,.026,-1),(-.071,1.338,.020,1)],
           "Jasmine embroidery","zhiqing_TorsoJasmineEmbroidery")
    trousers = next(part for part in parts if part.name=="zhiqing_pelvistrouser")
    for sign, side in ((1,"L"),(-1,"R")):
        floral(parts,Surface((trousers,)),
               [(-.045,.37 if sign == 1 else .67,.042,sign),(-.038,.413 if sign == 1 else .716,.022,-sign)],
               "Legs",f"zhiqing_ThighJasmineEmbroidery_{side}","left" if sign == 1 else "right")
    parts.append(drawstrings())
    bracelet = bracelets(parts)
    if bracelet:
        parts.append(bracelet)
    hair = [part for part in parts if part.name.startswith(("zhiqing_hair", "swept_crown"))]
    band = hair_band(Surface(hair))
    if band:
        parts.extend(band)
    guides = [
        ("top",[(x*.52,-.061),(x,-.026),(x*1.25,.024),(x*1.05,.071),(x*.56,.103)])
        for x in (-.046,-.034,-.022,-.013,.015,.026,.039,.052)
    ]
    guides += [
        ("back",[(x*.61,1.682),(x,1.632),(x*1.09,1.583),(x*.80,1.545),(x*.48,1.521)])
        for x in (-.046,-.031,-.016,.001,.017,.035,.047)
    ]
    strands = hair_lines(hair,"zhiqing",guides,.00060)
    if strands:
        parts.append(strands)


def finish(parts, points, palette):
    canvas = fixed_material(palette,"SeaCanvasIvory","Trim",(.844,.826,.767,1),.77)
    blue = fixed_material(palette,"SeaSilkLustre","Accent",(.235,.463,.607,1),.34)
    jade = fixed_material(palette,"SeaJasmineThread","Accent",(.20,.376,.33,1),.71)
    deep = fixed_material(palette,"SeaGatherBand","Accent",(.086,.213,.249,1),.72)
    for part in parts:
        name = part.name
        mesh = part.object.data
        if name == "zhiqing_pelvistrouser":
            colour_panel(part.object,(((0,0,1.066),(0,0,1)),),lambda p:int(p.z>1.066),
                         palette,("Accent","Underlayer"))
            mesh.materials[1] = deep
        elif "shintrouserturnup" in name or "joggerdrawcord" in name:
            mesh.materials[0] = deep
        elif "upperarmsleeve" in name:
            sign = 1 if name.endswith("_l") else -1
            point = (.211*sign,0,1.214)
            angle = (-.27*sign,0,.961)
            colour_panel(part.object,((point,angle),),
                         lambda p:int((p.x-point[0])*angle[0]+(p.z-point[2])*angle[2]<0),
                         palette,("Main","Accent"))
        elif "boot" in name and "outsole" not in name:
            mesh.materials[0] = canvas
        elif name.startswith(("zhiqing_headbluehairband","zhiqing_headribbonpiping","zhiqing_headponyribbon")):
            mesh.materials[0] = blue
        elif "jasmineembroidery" in name:
            mesh.materials[0] = jade
