"""Silver feather hardware, layered black plumage and tailored leather for Lu Chenzhou."""

from math import atan2, cos, exp, hypot, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from geometry import mesh_part
from refinement import colour_panel

__all__ = ['prepare', 'finish']


def surface(parts):
    vertices, faces = [], []
    for part in parts:
        mesh = part.object.data
        base = len(vertices)
        vertices.extend(vertex.co.copy() for vertex in mesh.vertices)
        faces.extend([base + index for index in polygon.vertices] for polygon in mesh.polygons)
    return BVHTree.FromPolygons(vertices, faces)


def samples(points, steps=5):
    controls = [Vector(point) for point in points]
    for i, (a, b) in enumerate(zip(controls, controls[1:])):
        m = (b - controls[max(0, i - 1)]) * .5
        n = (controls[min(len(controls) - 1, i + 2)] - a) * .5
        for j in range(steps):
            t = j / steps
            yield a.lerp(b, t*t*(3-2*t)) + m*t*(1-t)**2 + n*t*t*(t-1)
    yield controls[-1]


def object_part(parts, section, name, vertices, faces, role):
    if not vertices:
        return
    part = mesh_part(section, name, vertices, faces, role)
    for face in part.object.data.polygons:
        face.use_smooth = len(face.vertices) < 5
    parts.append(part)


def cords(parts, section, name, paths, role, sides=6):
    """Sweep small closed textile, metal or hair profiles in one material group."""
    vertices, faces = [], []
    for route, radius in paths:
        path=[]
        for point in route:
            point=Vector(point)
            if not path or (path[-1]-point).length > .00013:
                path.append(point)
        if len(path) < 2:
            continue
        base = len(vertices)
        normal = None
        for i, center in enumerate(path):
            center = Vector(center)
            a = Vector(path[max(0, i-1)])
            b = Vector(path[min(len(path)-1, i+1)])
            chord = b-a
            tangent = (chord if chord.length > .00012 else center-a).normalized()
            if normal is None:
                guide = Vector((0,1,0) if abs(tangent.y)<.88 else (1,0,0))
                normal = (guide-tangent*guide.dot(tangent)).normalized()
            else:
                normal = (last.rotation_difference(tangent) @ normal).normalized()
            last = tangent
            other = tangent.cross(normal)
            scale = radius * (.65 if i in (0,len(path)-1) else 1)
            vertices.extend(center+scale*(normal*cos(tau*j/sides)+other*sin(tau*j/sides))
                            for j in range(sides))
        for k in range(len(path)-1):
            for j in range(sides):
                a = base+k*sides+j
                b = base+k*sides+(j+1)%sides
                faces.append((a,b,b+sides,a+sides))
        faces.append(tuple(base+j for j in range(sides-1,-1,-1)))
        tip = base + (len(path)-1)*sides
        faces.append(tuple(tip+j for j in range(sides)))
    object_part(parts, section, name, vertices, faces, role)


def on_front(tree, x, z, offset=0):
    hit, *_ = tree.ray_cast((x,-.47,z), (0,1,0), .63)
    return (x,hit.y-offset,z) if hit is not None else None


def sewing(parts, section, name, tree, controls, radius, role, offset=None):
    paths = []
    for path in controls:
        current = []
        for x,z in samples(path):
            hit = on_front(tree,x,z,radius*.45 if offset is None else offset)
            if hit is None:
                if len(current)>1:
                    paths.append((current,radius))
                current=[]
            else:
                current.append(hit)
        if len(current)>1:
            paths.append((current,radius))
    cords(parts,section,name,paths,role)


def band(parts, section, name, tree, center, height, role, slope=0., thickness=.006, origin=(0.,0.)):
    vertices, faces = [], []
    count = 72
    for row, depth in ((-.5,.001),(-.39,thickness),(.39,thickness),(.5,.001)):
        for i in range(count):
            angle = tau*i/count
            c,s = cos(angle),sin(angle)
            z = center + row*height + slope*s
            hit, *_ = tree.ray_cast((origin[0]+c*.46,origin[1]+s*.46,z), (-c,-s,0), .45)
            if hit is None:
                return
            vertices.append(hit+Vector((c*depth,s*depth,0)))
    for k in range(3):
        for j in range(count):
            a = k*count+j
            b = k*count+(j+1)%count
            faces.append((a,b,b+count,a+count))
    object_part(parts,section,name,vertices,faces,role)


def blade_layer(parts, section, name, blades, role):
    """Build the lenticular vanes along a curved rachis, each with a tapered edge."""
    vertices, faces = [], []
    columns, length = 7, 14
    for root,middle,tip,width,side in blades:
        root,middle,tip = Vector(root),Vector(middle),Vector(tip)
        base=len(vertices)
        for layer in (-1,1):
            for i in range(length):
                t=i/(length-1)
                point=root*(1-t)**2+middle*(2*t*(1-t))+tip*t*t
                tangent=(middle-root)*(1-t)+(tip-middle)*t
                lateral=Vector((-tangent.z,0,tangent.x)).normalized()
                w=width*(.035+.97*sin(pi*(.08+.92*t))**.77)*(1-.24*t)
                for j in range(columns):
                    u=2*j/(columns-1)-1
                    lift=side*w*(.19*(1-abs(u)**1.35)+.18*u*u)
                    lift+=layer*(.00055+.0014*(1-u*u)*sin(pi*t))
                    vertices.append(point+lateral*u*w+Vector((0,lift,0)))
        depth=columns*length
        for layer in (0,depth):
            for i in range(length-1):
                for j in range(columns-1):
                    a=base+layer+i*columns+j
                    faces.append((a,a+1,a+columns+1,a+columns))
        perimeter=([j for j in range(columns)]+
                   [i*columns+columns-1 for i in range(1,length)]+
                   [(length-1)*columns+j for j in range(columns-2,-1,-1)]+
                   [i*columns for i in range(length-2,0,-1)])
        for a,b in zip(perimeter,perimeter[1:]+perimeter[:1]):
            faces.append((base+a,base+b,base+b+depth,base+a+depth))
    object_part(parts,section,name,vertices,faces,role)


def folded_feathers(parts, character, scale, long):
    section = (character,'Clothes','Folded plumage')
    back=surface([part for part in parts if part.name=='night_chest_coat'
                  or part.name.startswith('night_upperarm_sleeve')])
    for sign, tag in ((-1,'R'),(1,'L')):
        for tier,(count,role) in enumerate(((9,'Underlayer'),(9,'Main'),(10,'Accent'))):
            feathers=[]
            for i in range(count):
                u=i/(count-1)
                if long:
                    x0=.045+.128*u
                    y0=.101-.028*u+tier*.011
                    z0=1.386+.045*u+tier*.024
                    x1=.051+.190*u
                    y1=.142+.048*u+tier*.011
                    z1=1.036+.133*u+tier*.084
                    w=.022+.009*sin(pi*u)-tier*.002
                else:
                    x0=.061+.086*u
                    y0=.091-.021*u+tier*.012
                    z0=1.423+.040*u+tier*.016
                    x1=.079+.163*u
                    y1=.151+.037*u+tier*.013
                    z1=1.088+.099*u+tier*.073
                    w=.021+.007*sin(pi*u)-tier*.0015
                z1+=.012*sin(i*3.7+tier)
                hit,*_=back.ray_cast((scale*sign*x0,.40,scale*z0),(0,-1,0),.4)
                if hit is not None:
                    y0=hit.y/scale-.001+tier*.004
                root=(sign*x0,y0,z0)
                mid=(sign*(x0*.44+x1*.56+.013),max(y0,y1-.014),.57*z0+.43*z1)
                tip=(sign*x1,y1,z1)
                feathers.append(tuple(tuple(scale*a for a in v) for v in (root,mid,tip))+
                                (w*scale,1))
            blade_layer(parts,section,f'{character}_folded_feather_{tier}_{tag}',feathers,role)


def hair_threads(parts, character, scale, long):
    hair=[part for part in parts if 'Hair' in part.section and
          ('crown' in part.name or part.name.startswith('night_head'))]
    tree=surface(hair)
    strands=[]
    if long:
        for i in range(21):
            u=2*i/20-1
            x=.080*u
            path=[]
            for j in range(28):
                t=j/27
                z=scale*(1.752-(.355+.060*(1-u*u))*t)
                px=scale*(x*(.69+.29*sin(pi*t/2))-.034*t*t)
                hit,normal,*_=tree.ray_cast((px,.44,z),(0,-1,0),.60)
                if hit is not None and hit.y>.049*scale:
                    path.append(hit+normal*.00040*scale)
            strands.append((path,.00037*scale))
    else:
        for i in range(25):
            u=2*i/24-1
            path=[]
            for j in range(26):
                t=j/25
                x=u*(.052+.016*sin(pi*t))+.020*sin(pi*t)-.010*(1-t)
                y=-.093+.220*t+.020*u*u*(1-t)
                if t<.68:
                    hit,normal,*_=tree.ray_cast((x,y,1.99),(0,0,-1),.43)
                else:
                    point=Vector((x,y,1.818-.072*((t-.68)/.32)))
                    center=Vector((0,.032,1.722))
                    d=(point-center).normalized()
                    hit,normal,*_=tree.ray_cast(center+.31*d,-d,.31)
                if hit is not None:
                    if path and (hit-path[-1]).length>.034:
                        break
                    path.append(hit+normal*.00044)
            strands.append((path,.00043))
    cords(parts,(character,'Head','Hair'),'night_head_combed_threads',
          strands,'Hair',5)


def boot_details(parts, character, scale, tall):
    for sign,tag in ((-1,'R'),(1,'L')):
        source=[part for part in parts if part.name.endswith('_'+tag.lower()) and
                ('shin_tallboot' in part.name or 'boot_vamp' in part.name)]
        tree=surface(source)
        section=(character,'Clothes','Boot_'+tag)
        x=sign*(.100 if tall else .109)*scale
        if not tall:
            band(parts,section,'night_shin_ankleboot_collar_'+tag,tree,.245,.029,'Accent',.008,.004,(x,.008))
        paths=[]
        count=8 if tall else 7
        start=.113*scale
        step=(.025 if tall else .016)*scale
        for j in range(count):
            z=start+step*j
            width=(.016 if tall else .019)*scale
            paths.append([(x-width,z),(x,z+.45*step),(x+width,z+.75*step)])
            paths.append([(x+width,z),(x,z+.45*step),(x-width,z+.75*step)])
        sewing(parts,section,'night_boot_laces_'+tag,tree,paths,.00155*scale,'Underlayer',.0027*scale)
        seam=[[(x+s*.025*scale,.102*scale),(x+s*.024*scale,.145*scale),
               (x+s*.023*scale,(.433 if tall else .241)*scale)] for s in (-1,1)]
        sewing(parts,section,'night_boot_tongue_seam_'+tag,tree,seam,.00110*scale,'Accent')


def knee_insert(parts, character, scale, female):
    for sign,tag in ((-1,'R'),(1,'L')):
        count=28
        center=(.093 if female else .102)*sign
        radius=(.040 if female else .047)
        section=(character,'Clothes','Thigh_'+tag)
        rings=15
        vertices=[]
        for j in range(rings):
            d=j/(rings-1)
            envelope=.78+.22*sin(pi*d)
            z=.451+.142*d
            for i in range(count):
                a=tau*i/count
                vertices.append((scale*(center+radius*envelope*cos(a)),
                                 scale*((radius+.008)*envelope*sin(a)-.001),scale*z))
        faces=[(i*count+j,i*count+(j+1)%count,(i+1)*count+(j+1)%count,(i+1)*count+j)
               for i in range(rings-1) for j in range(count)]
        faces.extend((tuple(range(count)),tuple(range((rings-1)*count,rings*count))))
        object_part(parts,section,'night_knee_flex_insert_'+tag,vertices,faces,'Underlayer')


COMB_CENTER = (.014, .013, 1.709)


def hairline(angle):
    rear = (.5-.5*cos(angle))**1.29
    part = .011*exp(-((angle-.39)/.26)**2)
    lowered = .015*exp(-((angle+.51)/.38)**2)
    temple = .012*exp(-((abs(angle)-1.31)/.17)**2)
    fine = .00048*sin(19*angle+.3) + .00022*sin(47*angle)
    return 1.749-.111*rear+part-lowered-temple+fine


def brushed_lock(x, y, z):
    """Return the curving comb lanes and the recessed off-centre part."""
    curve = sin(pi*(y+.112)/.242)
    part = .027-.124*(y+.064)-.008*curve
    lane = x-part + .028*curve*(part-x)/.10
    groove = .88*exp(-((x-part)/.0047)**2-((y+.052)/.065)**2)
    valley = groove*max(0., min(1., (z-1.747)/.046))
    return tau*lane/.020, valley


def cut_silver_hair(parts):
    """Fit one continuous, sculpted scalp to the finished portrait."""
    kept = []
    for part in parts:
        if "Hair" in part.section:
            bpy.data.objects.remove(part.object, do_unlink=True)
        else:
            kept.append(part)
    parts[:] = kept

    skull = surface([part for part in parts if part.name == 'facial_planes'])
    center = Vector(COMB_CENTER)
    columns, rows = 176, 51
    meridians = []
    for i in range(columns):
        angle = tau*i/columns-pi
        lateral = Vector((sin(angle),-cos(angle),0))
        edge_origin = Vector((center.x,center.y,hairline(angle)))
        edge, *_ = skull.ray_cast(edge_origin+.27*lateral,-lateral,.30)
        if edge is None:
            raise ValueError('The short hairline does not meet the portrait')
        polar = atan2(hypot(edge.x-center.x,edge.y-center.y),edge.z-center.z)
        meridians.append((angle, lateral, polar))

    def scalp(direction):
        point, *_ = skull.ray_cast(center+.27*direction,-direction,.30)
        if point is None:
            raise ValueError('The short comb does not meet the portrait')
        return point

    up = Vector((0,0,1))
    vertices = [scalp(up)+.015*up]
    for row in range(1,rows+1):
        t = row/rows
        fade = sin(pi*t)**.86
        for angle, lateral, polar in meridians:
            tilt = polar*t
            direction = sin(tilt)*lateral + Vector((0,0,cos(tilt)))
            base = scalp(direction)
            flow, groove = brushed_lock(*base)
            mass = .0148*(1-t)**.66+.0052*fade
            crest = .022*exp(-((angle+.47)/.54)**2-((t-.51)/.23)**2)
            sweep = .0070*exp(-((angle-.72)/.46)**2-((t-.51)/.25)**2)
            rear_strength = 1-.67*max(0.,-cos(angle))**1.6
            lift = .0045*((.50+.50*cos(flow))**1.9-.38)
            ribs = .00135*sin(3*flow+.7*t)+.00055*sin(6*flow-1.1*t)
            strands = fade*(rear_strength*(lift+ribs)-.0049*groove)
            # Thin the leading hairline into the skin. It is one edge all around.
            seating = -.0020*max(0., (t-.93)/.07)**2
            vertices.append(base+direction*(mass+(crest+sweep)*fade+strands+seating))


    faces = [(0, 1+(j+1)%columns, 1+j) for j in range(columns)]
    for i in range(rows-1):
        for j in range(columns):
            a = 1+i*columns+j
            b = 1+i*columns+(j+1)%columns
            faces.append((a,b,b+columns,a+columns))
    first = 1+(rows-1)*columns
    inner = len(vertices)
    for edge in vertices[first:first+columns]:
        vertices.append(edge.lerp(center,.084))
    for j in range(columns):
        k = (j+1)%columns
        faces.append((first+j,first+k,inner+k,inner+j))
    vertices.append(center)
    faces.extend((inner+j,inner+(j+1)%columns,len(vertices)-1) for j in range(columns))
    object_part(parts,('chenzhou','Head','Hair'),'chenzhou_head_silver_comb',
                vertices,faces,'Hair')


def tint_silver_comb(parts, palette):
    mesh = next(part.object.data for part in parts if part.name=='chenzhou_head_silver_comb')
    tint = mesh.color_attributes['RosterTint']
    cx,cy,cz = COMB_CENTER
    for vertex in mesh.vertices:
        x,y,z = vertex.co
        angle = atan2(x-cx,cy-y)
        turn = atan2(hypot(x-cx,y-cy), z-cz)
        end = atan2(.084,hairline(angle)-cz)
        t = max(0.,min(1.,turn/end))
        flow, groove = brushed_lock(x,y,z)
        root = max(0.,(t-.82)/.18)**1.4
        lane = .5+.5*cos(flow)
        brush = .076*(lane**1.65-.40)+.021*sin(3*flow+.7*t)+.008*sin(6*flow-1.1*t)
        silver = .229+.062*cos(angle+.29)*sin(pi*t*.84)+brush-.072*root-.085*groove
        tint.data[vertex.index].color = (silver*.95,silver,silver*1.10,1.)

    hair = palette['Hair']
    shader = hair.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .43
    shader.inputs['Coat Weight'].default_value = .03
    shader.inputs['Specular IOR Level'].default_value = .29


def change_roles(parts, female):
    kept=[]
    for part in parts:
        name=part.name
        removed = ('night_chest_foldedfeather_',)
        if female:
            removed+=('night_chest_brooch_',)
        else:
            removed+=('night_shin_bootbinding_', 'night_shin_bootpiping_',
                      'night_chest_silverfeather_', 'night_chest_hook_', 'night_head_forelock')
        if name.startswith(removed):
            bpy.data.objects.remove(part.object, do_unlink=True)
            continue
        if name.startswith('night_forearm_cuffpiping_') and not female:
            part.object['roster_material']='Trim'
        elif name.startswith(('night_forearm_cuffpiping_','night_chest_overlappiping',
                            'night_chest_pocket_', 'night_thigh_swallowtailpiping_')):
            part.object['roster_material']='Accent'
        elif name.startswith(('night_neck_collarpiping', 'night_chest_biaspiping')):
            part.object['roster_material']='Hardware' if female else 'Accent'
        elif name.startswith(('night_boot_welt_', 'night_boot_sole_')):
            part.object['roster_material']='Grip'
        elif name.startswith(('night_chest_overlap','night_forearm_cuff_', 'night_shin_tallboot',
                              'night_boot_vamp')):
            part.object['roster_material']='Main'
        elif name.startswith(('night_head_earring',)):
            part.object['roster_material']='Gem' if 'stone' in name else 'Hardware'
        kept.append(part)
    parts[:]=kept


def chenzhou_pin(parts, tree):
    section=('chenzhou','Clothes','Chest')
    blades=[]
    for i in range(8):
        t=i/7
        cx=-.083-.064*t
        cz=1.365+.099*t
        for side in (-1,1):
            tx=cx-side*(.019+.007*sin(pi*t))-.011
            tz=cz+.021+side*.018
            root=on_front(tree,cx,cz,.0025)
            middle=on_front(tree,tx+.012,tz-.009,.013)
            tip=on_front(tree,tx,tz,.010)
            if root and middle and tip:
                blades.append((root,middle,tip,.0055*(1-.46*t),-1))
    blade_layer(parts,section,'chenzhou_silver_feather_pin',blades,'Hardware')
    sewing(parts,section,'chenzhou_silver_feather_rachis',tree,
           [[(-.069,1.346),(-.093,1.38),(-.126,1.427),(-.166,1.486)]],
           .00225,'Hardware',.010)


def prepare(parts):
    change_roles(parts, False)
    section=('chenzhou','Clothes','Tailoring')
    body=next(part for part in parts if part.name=='night_chest_coat')
    torso=surface([body])
    band(parts,section,'chenzhou_pelvis_belt',torso,1.088,.040,'Underlayer',-.002,.007)
    sewing(parts,section,'chenzhou_belt_buckle',torso,[
        [(-.028,1.078),(-.028,1.098),(.025,1.098),(.026,1.078),(-.028,1.078)],
        [(-.022,1.088),(.011,1.088)],
    ],.0025,'Hardware',.009)
    chenzhou_pin(parts,torso)
    sewing(parts,section,'chenzhou_coat_double_stitch',torso,[
        [(-.062,1.493),(-.102,1.47),(-.124,1.41),(-.145,1.28),(-.121,1.158)],
        [(.076,1.493),(.104,1.466),(.132,1.396),(.153,1.283),(.126,1.155)],
        [(-.137,1.149),(-.073,1.146),(.027,1.144),(.088,1.142),(.146,1.144)],
        [(-.137,1.140),(-.073,1.138),(.027,1.136),(.088,1.134),(.141,1.136)],
    ],.00125,'Accent')
    folded_feathers(parts,'chenzhou',1,True)
    boot_details(parts,'chenzhou',1,False)
    knee_insert(parts,'chenzhou',1,False)
    cut_silver_hair(parts)


def night_material(palette, name, color, roughness, metallic=0):
    material=palette['Main'].copy()
    material.name=name
    material.diffuse_color=(*color,1)
    material.roughness=roughness
    material.metallic=metallic
    shader=material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=roughness
    shader.inputs['Metallic'].default_value=metallic
    return material


def finish(parts, points, palette):
    tint_silver_comb(parts,palette)
    colors=((.010,.010,.016),(.014,.014,.022),(.020,.021,.030))
    materials=[night_material(palette,'Raven vane '+str(i+1),color,.49-i*.045,.12+i*.04)
               for i,color in enumerate(colors)]
    for part in parts:
        if part.name.startswith('chenzhou_folded_feather_'):
            tier=int(part.name.split('_')[-2])
            part.object.data.materials[0]=materials[tier]
        elif part.name.startswith('night_shin_tallboot_'):
            colour_panel(part.object, (((0,0,.244),(0,0,1)),),
                         lambda point: int(point.z>.244),palette,('Main','Underlayer'))
    for role, roughness in (('Main',.39), ('Underlayer',.66), ('Hardware',.29)):
        palette[role].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=roughness
