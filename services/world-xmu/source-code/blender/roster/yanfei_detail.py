"""Finish Yanfei's satin travel robe and phoenix ornaments against the five views."""

from math import cos, exp, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from refinement import colour_panel


def samples(keys, steps=4):
    points = [Vector(key) if len(key) <= 4 else tuple(key) for key in keys]
    for i, (start, end) in enumerate(zip(points, points[1:])):
        prior = points[max(0, i-1)]
        following = points[min(len(points)-1, i+2)]
        for j in range(steps):
            t = j/steps
            yield tuple(a*(2*t**3-3*t*t+1) + b*(-2*t**3+3*t*t)
                        + (b-p)/2*(t**3-2*t*t+t) + (f-a)/2*(t**3-t*t)
                        for p,a,b,f in zip(prior,start,end,following))
    yield tuple(points[-1])


def piece(character, group, name, vertices, faces, finish):
    part = mesh_part((character, *group), name, vertices, faces, finish)
    for face in part.object.data.polygons:
        face.use_smooth = len(face.vertices) < 5
    return part


def surface(character, group, name, grid, finish, wrap=False, caps=False):
    columns = len(grid[0])
    faces = []
    for row in range(len(grid)-1):
        for col in range(columns if wrap else columns-1):
            i, j = row*columns+col, row*columns+(col+1)%columns
            faces.append((i, j, j+columns, i+columns))
    if caps:
        faces.extend((tuple(reversed(range(columns))), tuple(range((len(grid)-1)*columns, len(grid)*columns))))
    return piece(character, group, name, [point for row in grid for point in row], faces, finish)


def cloth_grid(keys, folds=2, steps=5, columns=13):
    grid = []
    for x,y,z,dx,dy,dz,relief in samples(keys, steps):
        row = []
        for j in range(columns):
            u = 2*j/(columns-1)-1
            roll = relief*(sin(pi*folds*u + .45)*.55 - (1-u*u)*.6)
            row.append((x+dx*u, y+dy*u+roll, z+dz*u+.23*roll))
        grid.append(row)
    return grid


def tube(character, group, name, keys, finish, count=9, steps=4, ribs=0):
    """Tapered round or lenticular strand, with a consistent face along the path."""
    path = list(samples(keys, steps))
    vertices = [Vector(p[:3]) for p in path]
    grid = []
    for i, (center, row) in enumerate(zip(vertices, path)):
        t = (vertices[min(i+1, len(vertices)-1)] - vertices[max(0,i-1)]).normalized()
        across = t.cross((0,1,0))
        if across.length < .14:
            across = t.cross((1,0,0))
        across.normalize()
        high = across.cross(t).normalized()
        section = []
        for j in range(count):
            a = tau*j/count
            rib = 1+.067*cos(ribs*a+.025*i) if ribs else 1
            section.append(center+across*max(.0002,row[3])*cos(a)*rib+high*max(.0002,row[4])*sin(a)*rib)
        grid.append(section)
    return surface(character, group, name, grid, finish, wrap=True, caps=True)


def piping(character, group, name, points, radius, finish='Trim'):
    return tube(character, group, name, [(*p,radius,radius) for p in points], finish, 6, 1)


def relief(character, group, name, x, y, z, rx, ry, rz, finish):
    grid = []
    for i in range(11):
        a = pi*(.014+.972*i/10)
        grid.append([(x+rx*sin(a)*cos(tau*j/24), y+ry*sin(a)*sin(tau*j/24), z+rz*cos(a))
                     for j in range(24)])
    return surface(character, group, name, grid, finish, wrap=True, caps=True)


def collider(parts):
    verts, faces = [], []
    for part in parts:
        offset = len(verts)
        verts.extend(v.co.copy() for v in part.object.data.vertices)
        faces.extend(tuple(i+offset for i in face.vertices) for face in part.object.data.polygons)
    return BVHTree.FromPolygons(verts, faces)


def projected(tree, x, z, front=1, raise_by=.0015):
    hit, *_ = tree.ray_cast((x,-.65*front,z), (0,front,0), 1.2)
    return (x,hit.y-front*raise_by,z) if hit is not None else None


def flower_lines(x, z, r, angle=0):
    paths = []
    for i in range(5):
        a = angle+tau*i/5
        path = []
        for j in range(11):
            t = j/10
            reach = r*(.13+.88*sin(pi*t)**.88)
            offset = a+(t-.5)*1.03
            path.append((x+reach*cos(offset), z+reach*sin(offset)))
        paths.append(path)
    return paths


def embroidered_vine(character, group, name, targets, anchor, length, width, front=1, flowers=3):
    """Project the stem, leaf outlines and blossoms to the actual tailored surface."""
    x,z = anchor
    tree = collider(targets)
    paths = [[(x+width*sin(pi*i/20), z+length*i/20) for i in range(21)]]
    for i in range(1, 2*flowers+1):
        t = i/(2*flowers+1)
        a, b = x+width*sin(pi*t), z+length*t
        direction = (-1)**i
        end = a + direction*width*(.80+.18*sin(i))
        paths.append([(a,b), ((a+end)*.5,b+.09*length), (end,b+.13*length),
                      ((a+end)*.5,b+.040*length), (a,b)])
        if i%2:
            paths += flower_lines(end,b+.134*length,width*.53,.4*i)
    vertices, faces = [], []
    strand = min(.0011, width*.08)
    for path in paths:
        last = None
        for i,(a,b) in enumerate(path):
            tangent = Vector(path[min(i+1,len(path)-1)])-Vector(path[max(0,i-1)])
            if tangent.length < 1e-8:
                continue
            tangent.normalize()
            ends = [projected(tree,a-tangent.y*strand*sign,b+tangent.x*strand*sign,front)
                    for sign in (-1,1)]
            if any(p is None for p in ends):
                last = None
                continue
            start = len(vertices)
            vertices.extend(ends)
            if last is not None:
                faces.append((last,last+1,start+1,start))
            last = start
    if not faces:
        return None
    return piece(character, group, name, vertices, faces, 'Trim')


def sleeves(character, scale, female=False):
    group = ('Clothes','Sleeves')
    parts = []
    for sign, side in ((1,'L'),(-1,'R')):
        keys = ((.136,.010,1.473,.023,.029),(.163,.009,1.442,.056,.059),
                (.181,.005,1.367,.065,.067),(.199,.004,1.277,.061,.069),
                (.216,.001,1.202,.055,.061),(.226,-.004,1.135,.039,.043),
                (.239,-.010,1.047,.032,.033),(.247,-.014,.950,.024,.027)) if female else (
                (.144,.010,1.483,.029,.034),(.179,.008,1.448,.068,.071),
                (.196,.006,1.373,.075,.073),(.216,.005,1.281,.074,.075),
                (.235,.003,1.205,.065,.066),(.244,-.004,1.164,.044,.045),
                (.254,-.008,1.090,.038,.041),(.264,-.012,1.016,.032,.035),
                (.268,-.014,.953,.025,.031))
        grid = []
        for x,y,z,w,d in samples(keys,5):
            row = []
            for j in range(39):
                a = tau*j/39
                gather = .0047*(sin(5*a+5*z)+.4*cos(9*a-5*z)) if z>1.20 else .0013*sin(5*a)
                row.append((sign*scale*(x+(w+gather)*cos(a)), scale*(y+(d+gather)*sin(a)),scale*z))
            grid.append(row)
        parts.append(surface(character,group,f'{character}_continuous_sleeve_{side}',grid,'Main',wrap=True,caps=True))
    return parts


def inner_collar(character, scale, body, female=False):
    tree = collider([body])
    group = ('Clothes','Collar')
    parts = []
    for sign, side in ((1,'L'),(-1,'R')):
        # The ivory silk edge rounds over the standing throat and crosses precisely on the bodice.
        direction = 1 if sign>0 else -1
        keys = [(sign*.043,1.548,.011),(sign*.052,1.516,.020),(sign*.039,1.461,.025),
                (sign*.004,1.406,.025),(-sign*.036,1.367,.024),(-sign*.068,1.324,.013)]
        grid = []
        for x,z,w in samples(keys,5):
            row = []
            for j in range(9):
                u = 2*j/8-1
                xx, zz = (x+u*w)*scale, (z+u*w*.24*direction)*scale
                hit = projected(tree, xx, zz, raise_by=scale*(.006 + .002*sign))
                yy = hit[1] if hit else scale*(-.032-.24*(1.548-z))
                row.append((xx,yy-.0025*(1-u*u),zz))
            grid.append(row)
        parts.append(surface(character,group,f'{character}_standing_collar_{side}',grid,'Accent' if female else 'Underlayer'))
        parts.append(piping(character,group,f'{character}_inner_collar_welt_{side}',[row[0 if sign>0 else -1] for row in grid],
                            .0036 if female else .003,'Trim'))
    return parts


def brocade_lining(character, parts, palette, ivory, scale):
    """A soft bias-cut lining, dipping under the crossed panels at the front."""
    rows = []
    for height, dip, rx, ry in (
            (1482, 18, 78, 66), (1512, 18, 67, 59),
            (1544, 13, 57, 54), (1556, 13, 55, 53),
            (1560, 13, 54, 52), (1561, 13, 49, 49), (1546, 13, 43, 40)):
        row = []
        for j in range(44):
            a = j*tau/44
            front = max(0, cos(a))
            w = rx - (4 if character == 'qitang' else 0)
            row.append((w*sin(a), 10-(ry+6*front)*cos(a),
                        height - dip*front**1.7 + 1.3*sin(a)))
        rows.append([tuple(v*scale*.001 for v in xyz) for xyz in row])
    neckline = surface(character, ('Clothes', 'Collar'), character+'_brocade_neck',
                       rows + [rows[0]], 'Accent', wrap=True)
    # Weld the final ring back to the bottom of the lining.
    import bmesh
    mesh = neckline.object.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.00001)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    mesh.materials.append(palette['Accent' if character == 'qitang' else 'Underlayer'])
    mesh.materials.append(ivory)
    mesh.materials.append(palette['Trim'])
    for face in mesh.polygons:
        row=face.index//44
        face.material_index = 2 if row == 3 else 1 if row == 4 else 0
        face.use_smooth = True
    parts.append(neckline)


def swept_locks(character, scale, female):
    """Layer the swept hairline with fine flyaways at the part and temples."""
    if female:
        curves = [
            ((10,-94,1780,4),(-2,-106,1752,7),(-23,-101,1737,6),
             (-49,-86,1731,3),(-64,-69,1715,.4)),
            ((3,-104,1753,3),(-3,-111,1737,2.1),(-10,-112,1725,.45)),
            ((-36,-91,1770,4),(-52,-94,1745,6),(-64,-86,1722,4),
             (-68,-79,1698,1.9),(-61,-85,1671,.3)),
            ((18,-101,1765,4),(38,-96,1744,7),(56,-84,1734,5),
             (69,-72,1717,3.1),(73,-71,1696,.4)),
            ((52,-75,1748,3),(72,-69,1721,3),(81,-53,1690,1.6),
             (77,-60,1664,.35)),
            ((-50,-69,1745,3),(-67,-70,1723,3.2),(-75,-65,1700,2.7),
             (-74,-67,1675,1.3),(-67,-66,1659,.4)),
        ]
    else:
        curves = [
            ((22,-91,1800,4),(6,-108,1771,8),(-15,-111,1750,6),
             (-35,-106,1739,3.6),(-46,-97,1726,.4)),
            ((17,-96,1783,4),(4,-112,1752,3.7),(1,-112,1736,1.6),(3,-114,1714,.3)),
            ((3,-103,1771,3),(-5,-112,1749,3.9),(-16,-115,1727,1.4),(-18,-116,1716,.3)),
            ((-9,-102,1772,6),(-31,-104,1751,7),(-59,-91,1739,5),
             (-74,-74,1718,3),(-76,-70,1702,.4)),
            ((45,-75,1770,4),(66,-72,1752,5.5),(75,-62,1732,4),
             (78,-53,1695,.45)),
        ]
    for index, curve in enumerate(curves):
        path=[tuple(value*scale*.001 for value in (x,y,z,r,.73*r)) for x,y,z,r in curve]
        yield tube(character, ('Head','Locks'), f'{character}_hair_wisp_{index}', path,
                   'Hair', count=8, steps=4)


def recolor(material, name, rgb, roughness, metallic=0, opacity=1):
    material = material.copy()
    material.name = name
    linear = tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)
    material.diffuse_color = (*linear,opacity)
    material.roughness = roughness
    material.metallic = metallic
    shader = material.node_tree.nodes.get('Principled BSDF')
    for socket, value in (('Base Color',(*linear,1)), ('Alpha',opacity),
                          ('Roughness',roughness), ('Metallic',metallic)):
        shader.inputs[socket].default_value=value
    if opacity < 1:
        material.surface_render_method='BLENDED'
        material.use_backface_culling=False
    return material


def recolor_sleeve(part, palette, falls_at, female=False):
    # A single shell reaches both joints. Cutting material at the tailored seam
    # removes the overlapping, decimated sleeve caps from the white model.
    sign = 1 if part.name.endswith('_l') else -1
    slope = (sign*.34,.02,1)
    origin = (sign*.22,-.005,falls_at)
    colour_panel(part.object, ((origin,slope),),
                 lambda p: int((p-Vector(origin)).dot(slope)<0), palette,
                 ('Main','Accent' if female else 'Grip'))


def _scarf():
    character='yanfei'
    group=('Clothes','Scarf')
    top = cloth_grid([(-.218,-.046,1.407,.014,.007,.034,.009), (-.168,-.098,1.438,.001,.007,.044,.010),
           (-.098,-.126,1.393,.002,.009,.050,.013), (-.018,-.142,1.372,-.009,-.006,.053,.020),
           (.075,-.138,1.398,-.016,.005,.057,.020), (.159,-.097,1.457,-.005,.002,.047,.013),
           (.213,-.028,1.468,-.010,-.006,.028,.009)], folds=2)
    lower = cloth_grid([(-.131,-.054,1.465,-.006,.006,.018,.006),(-.114,-.104,1.425,-.016,.003,.019,.006),
            (-.049,-.126,1.366,-.018,-.002,.019,.009),(.045,-.134,1.341,-.025,.003,.026,.007),
            (.123,-.116,1.353,-.009,.007,.029,.008),(.182,-.078,1.396,-.005,.003,.027,.007)], folds=1)
    parts = [surface(character,group,'yanfei_satin_scarf_outer',top,'Main'),
             surface(character,group,'yanfei_satin_scarf_inner',lower,'Accent'),
             piping(character,group,'yanfei_scarf_gold_welt',[row[0] for row in top],.00175)]
    for sign,side in ((1,'L'),(-1,'R')):
        length = .397 if side=='L' else .505
        train = cloth_grid([(sign*.156,.038,1.476,.059,.004,-sign*.018,.007),
                 (sign*.166,.097,1.425,.075,.016,-sign*.030,.012),
                 (sign*.205,.138,1.292,.072,.021,-sign*.046,.017),
                 (sign*.234,.147,1.120,.066,.013,-sign*.058,.018),
                 (sign*.246,.151,.922,.080,.034,-sign*.054,.021),
                 (sign*.263,.177,.743,.072,.036,-sign*.067,.024),
                 (sign*.255,.208,.559,.039,.029,-sign*.043,.018),
                 (sign*.221,.230,length,.004,.004,-sign*.012,.004)], folds=2)
        parts.append(surface(character,group,'yanfei_shoulder_drape_'+side,train,'Main' if side=='L' else 'Accent'))
        parts.append(piping(character,group,'yanfei_shoulder_drape_welt_'+side,[row[-1 if sign>0 else 0] for row in train],.0018))
    return parts


def _skirts():
    character='yanfei'
    group=('Clothes','Coattails')
    parts=[]
    for sign, side, extent in ((1,'L',.32),(-1,'R',.28)):
        grid=[]
        for i in range(38):
            t=i/37
            row=[]
            for j in range(44):
                outer=pi+sign*.027
                a=sign*(.34+(outer-.34)*j/43)+.12*t
                fold=(.003+.013*t)*(.61*sin(15*a+2*t)+.39*sin(9*a-3*t))
                front=max(0,cos(a))
                hem=extent + .20*front**2+.027*sin(4*a+.13)+.017*cos(8*a)
                hip_clearance=.027*exp(-((t-.18)/.145)**2)*min(1,8*t)
                w=.129+.108*t**.63+hip_clearance
                d=.097+.065*t**.71+.76*hip_clearance
                row.append(((w+fold)*sin(a),.009+.036*t*t-(d+fold)*cos(a),1.068+(hem-1.068)*t))
            grid.append(row)
        skirt=surface(character,group,'yanfei_skirt_satin_'+side,grid,'Main')
        parts.append(skirt)
        parts.append(piping(character,group,'yanfei_skirt_hem_'+side,grid[-1],.0018))
        for j, (anchor, length, width, facing) in enumerate([
            ((sign*.101,.457),.233,.033,1), ((sign*.169,.442),.182,.027,1),
            ((sign*.071,.325),.264,.038,-1), ((sign*.154,.382),.208,.032,-1),
        ]):
            motif=embroidered_vine(character,group,f'yanfei_skirt_embroidered_vine_{j}_{side}',[skirt],anchor,length,width,facing)
            if motif:
                parts.append(motif)
    apron=cloth_grid([(.005,-.093,1.085,.057,0,.004,.002),(.014,-.127,1.029,.072,-.008,.004,.006),
           (.013,-.142,.911,.074,-.008,-.005,.012),(.025,-.153,.764,.071,-.007,-.020,.011),
           (.039,-.170,.617,.066,-.009,-.045,.011),(.052,-.174,.508,.036,-.008,-.032,.008),
           (.079,-.163,.463,.005,-.001,-.006,.002)])
    front=surface(character,group,'yanfei_skirt_brocade_front',apron,'Main')
    parts.extend((front,piping(character,group,'yanfei_skirt_front_gold_welt',[row[-1] for row in apron],.0016)))
    motif=embroidered_vine(character,group,'yanfei_skirt_front_phoenix',[front],(.022,.525),.258,.021)
    if motif:
        parts.append(motif)
    return parts


def _fan():
    character='yanfei'
    group=('Accessories','Fan')
    origin=Vector((-.140,-.117,.915))
    grid=[]
    for t in (.20,.28,.42,.58,.76,.925,1):
        row=[]
        for j in range(45):
            a=.58+2.03*j/44
            row.append(origin+Vector((.112*t*cos(a),-.025*t*sin(a)+.006*t*cos(j*pi/2),.121*t*sin(a))))
        grid.append(row)
    parts=[surface(character,group,'yanfei_folded_fan_painted_leaf',grid,'Accent')]
    for j in range(0,45,4):
        end=grid[-1][j]
        parts.append(piping(character,group,'yanfei_folded_fan_gold_rib_'+str(j),[origin,grid[2][j],end],.00135,'Hardware'))
    parts.extend((piping(character,group,'yanfei_folded_fan_arc',grid[-1],.0016),
                  relief(character,group,'yanfei_folded_fan_hinge',*origin,.009,.005,.009,'Hardware'),
                  piping(character,group,'yanfei_folded_fan_loop',[(-.119,-.092,1.075),(-.144,-.124,1.053),
                         (-.165,-.130,1.022),(-.159,-.126,.956),origin],.0024,'Hardware')))
    parts.append(tube(character,group,'yanfei_folded_fan_tassel',[(*origin,.002,.002),(-.147,-.125,.872,.006,.004),
                      (-.154,-.127,.845,.008,.004),(-.162,-.127,.784,.010,.004)],'Accent',10,5,5))
    return parts


def _gilded_clasp(parts):
    group=('Clothes','Belt')
    character='yanfei'
    belt=next(part for part in parts if part.name=='wrapped_waistband')
    tree=collider([belt])
    for index, rise in enumerate((-.025,.019)):
        grid=[]
        for i in range(26):
            x=-.116+.232*i/25
            z=1.081+rise*x/.116+.006*cos(pi*x/.116)
            row=[projected(tree,x,z+v,raise_by=.003) for v in (-.010,0,.010)]
            if None not in row:
                grid.append(row)
        parts.append(surface(character,group,f'yanfei_waist_cross_belt_{index}',grid,'Underlayer'))
        parts.append(piping(character,group,f'yanfei_waist_gilt_stitch_{index}',[row[0] for row in grid],.00155))
    for side in (-1,1):
        x,z=side*.087,1.076+side*.007
        hit=projected(tree,x,z,raise_by=.010)
        parts.append(relief(character,group,'yanfei_waist_gold_seat_'+str(side),*hit,.015,.006,.016,'Hardware'))
        parts.append(relief(character,group,'yanfei_waist_amber_'+str(side),x,hit[1]-.004,z,.009,.006,.011,'Gem'))


def _hair(parts):
    character='yanfei'
    group=('Head','Ponytail')
    for j in range(8):
        u=(j-3.5)*.017
        parts.append(tube(character,group,'yanfei_hair_queue_'+str(j),[(u*.39,.104,1.817,.015,.019),
                     (u*.84,.115,1.722,.021,.020), (u*1.02,.128,1.611,.023,.024),
                     (u*1.09+.004,.147,1.466,.023,.024), (u*.97+.014,.170,1.288,.021,.027),
                     (u*.90+.027,.195,1.112,.014,.020), (u*.78+.037,.199,.994+abs(u)*1.5,.0011,.0014)],
                     'Hair',18,5,7))
    parts.append(relief(character,('Head','Topknot'),'yanfei_hair_topknot',.009,.082,1.873,.046,.045,.050,'Hair'))
    rim=[(.009+.046*cos(tau*j/32),.081+.044*sin(tau*j/32),1.849+.008*sin(tau*j/32)) for j in range(33)]
    parts.append(piping(character,('Head','Topknot'),'yanfei_gold_topknot_band',rim,.0032,'Hardware'))
    for sign,side in ((1,'L'),(-1,'R')):
        points=[(.008,-.001,1.842),(sign*.023,.008,1.851),(sign*.040,.015,1.877),
                (sign*.038,.031,1.899),(sign*.030,.036,1.919)]
        parts.append(tube(character,('Head','Topknot'),'yanfei_gold_fox_crown_'+side,
                     [(*p,r,r*.8) for p,r in zip(points,(.004,.005,.006,.004,.001))],'Hardware',9,5))
    parts.append(relief(character,('Head','Topknot'),'yanfei_crown_amber_point',.004,.005,1.862,.008,.006,.011,'Gem'))


def prepare(parts):
    removed=('crossed_lapel_', 'folded_fan_', 'shoulder_mantle_', 'mantle_', 'skirt_',
             'front_coat_underlap', 'upperarm_', 'forearm_l', 'forearm_r', 'bound_queue_', 'gathered_topknot')
    kept=[]
    for part in parts:
        if part.name.startswith(removed):
            bpy.data.objects.remove(part.object,do_unlink=True)
            continue
        if part.name.startswith(('boot_l','boot_r','tailored_jacket')):
            part.object['roster_material']='Main'
        elif part.name.startswith(('forearm_cuff','thigh_','shin_','satin_trouser')):
            part.object['roster_material']='Grip' if 'binding' not in part.name else 'Hardware'
        kept.append(part)
    parts[:]=kept
    body=next(part for part in parts if part.name=='tailored_jacket')
    parts.extend((*inner_collar('yanfei',1,body),*sleeves('yanfei',1),*_scarf(),*_skirts(),*_fan()))
    _gilded_clasp(parts)
    _hair(parts)
    parts.extend(swept_locks('yanfei',1,False))
    for side, sign in (('L',1),('R',-1)):
        boot=next(part for part in parts if part.name==f'boot_{side.lower()}')
        marks=embroidered_vine('yanfei',('Clothes','Boots'),'yanfei_boot_stitched_phoenix_'+side,
                              [boot],(sign*.102,.144),.145,.015,flowers=2)
        if marks:
            parts.append(marks)


def finish(parts, points, palette):
    pale=recolor(palette['Trim'],'Yanfei Ivory Collar',(.88,.82,.74),.59)
    for part in parts:
        if part.name.startswith('yanfei_continuous_sleeve_'):
            recolor_sleeve(part,palette,1.203)
        elif 'inner_collar_welt' in part.name:
            part.object.data.materials[0]=pale
    brocade_lining('yanfei', parts, palette, pale, 1)
