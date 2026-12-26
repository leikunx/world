"""Swallowtail evening tailoring, silver crescent and iridescent folded feathers for Qi Yelan."""

from math import cos, sin, tau

from geometry import Part

from chenzhou_detail import (band, boot_details, change_roles, cords, folded_feathers,
                             hair_threads, knee_insert, night_material, object_part, on_front, samples, sewing, surface)

__all__ = ['prepare', 'finish']

SCALE = .936
TAILORING = ('yelan', 'Clothes', 'Evening dress')


def crescent(parts, tree):
    """The concho is pierced by an asymmetric moon-shaped cutout."""
    outline = [
        (-.004,.025),(-.016,.022),(-.024,.014),(-.028,.004),(-.027,-.008),
        (-.022,-.018),(-.013,-.024),(-.001,-.026),(.011,-.022),(.019,-.015),
        (.023,-.006),(.015,-.012),(.005,-.014),(-.006,-.010),(-.012,-.003),
        (-.014,.006),(-.012,.016),
    ]
    points=[]
    for x,z in outline:
        p=on_front(tree,x*SCALE,(1.078+z)*SCALE,.009*SCALE)
        if p is None:
            return
        points.append(p)
    count=len(points)
    vertices=[(x,y+d*SCALE,z) for d in (-.004,.002) for x,y,z in points]
    faces=[tuple(range(count)), tuple(range(count*2-1,count-1,-1))]
    faces.extend((i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count))
    object_part(parts,TAILORING,'yelan_pelvis_belt_buckle',vertices,faces,'Hardware')


def emblem(parts, tree):
    """Silver wire winds through the seam as a narrow bundle of stylised feathers."""
    routes=[]
    for i in range(4):
        shift=.012*i
        routes.append([(.093+shift,1.379-.019*i),(.110+shift,1.42-.019*i),
                       (.127+shift,1.435-.025*i),(.112+shift,1.402-.021*i),
                       (.093+shift,1.379-.019*i)])
    routes.append([(.093,1.375),(.122,1.398),(.164,1.418)])
    sewing(parts,TAILORING,'yelan_chest_feather_filigree',tree,
           [[(x*SCALE,z*SCALE) for x,z in path] for path in routes],.0016*SCALE,'Hardware')


def earrings(parts):
    section=('yelan','Head','Jewellery')
    paths=[]
    for y,z,roll in ((-.013,1.648,0),(-.014,1.639,.8)):
        path=[]
        for j in range(23):
            a=tau*j/23
            path.append((SCALE*(.089+.0032*cos(a)), SCALE*(y+roll*.002*sin(a)),
                         SCALE*(z+.0047*sin(a))))
        paths.append((path,.0009*SCALE))
    cords(parts,section,'yelan_head_earring_chain_L',paths,'Hardware',7)


def tailoring(parts):
    for i,part in enumerate(parts):
        name=part.name
        tail=name.startswith('night_thigh_swallowtail')
        hair=name.startswith('night_head_longlock')
        heel=name.startswith(('night_boot_sole_', 'night_boot_vamp_'))
        if not (tail or hair or heel):
            continue
        for v in part.object.data.vertices:
            p=v.co
            x,y,z=(value/SCALE for value in p)
            if tail:
                t=max(0.,min(1.,(1.103-z)/.47))
                sweep=t*t*(3-2*t)
                sign=1 if name.endswith('_l') else -1
                p.z-=.328*SCALE*sweep
                p.x+=sign*.091*SCALE*sweep
                p.y+=.039*SCALE*sweep
            elif hair:
                t=max(0.,min(1.,(1.623-z)/.34))
                p.z-=.104*SCALE*t**1.45
            else:
                stand=max(0.,min(1.,(y+.048)/.063))
                blend=stand*stand*(3-2*stand)
                p.z+=.041*SCALE*blend*max(0,1-z/.128)
        part.object.data.update()
        parts[i]=Part.from_object(part.object,part.section)


def shoulder_panels(parts):
    tree=surface([p for p in parts if p.name=='night_chest_coat'
                  or p.name.startswith('night_upperarm_sleeve')])
    for sign,tag in ((-1,'R'),(1,'L')):
        section=('yelan','Clothes','UpperArm_'+tag)
        plan=((.047,-.025,1.495),(.106,-.065,1.465),(.199,-.030,1.468),
              (.185,.025,1.467),(.146,.077,1.443),(.061,.062,1.476))
        outline=[]
        for x,y,z in plan:
            x,y=x*SCALE*sign,y*SCALE
            hit,*_=tree.ray_cast((x,y,1.58),(0,0,-1),.36)
            height=max(z*SCALE,hit.z+.005) if hit is not None else z*SCALE
            outline.append((x,y,height))
        count=len(outline)
        vertices=outline+[(x,y,z-.004) for x,y,z in outline]
        vertices.append((sign*.128*SCALE,-.001,1.494*SCALE))
        faces=[(i,(i+1)%count,count*2) for i in range(count)]
        faces+=[(i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count)]
        faces.append(tuple(range(count,count*2)))
        object_part(parts,section,'yelan_upperarm_tailored_yoke_'+tag,vertices,faces,'Main')
        cords(parts,section,'yelan_upperarm_yoke_stitch_'+tag,
              [(list(samples(outline+[outline[0]],3)),.00105)],'Accent')


def heel_blocks(parts):
    for sign,tag in ((-1,'R'),(1,'L')):
        section=('yelan','Clothes','Boot_'+tag)
        outline=((-1,-1),(.61,-1),(1,-.48),(1,.76),(.4,1),(-.56,1),(-1,.55))
        rings=((.026,.013,.016,0),(.026,.014,.017,.005),(.023,.018,.021,.042),
               (.022,.020,.022,.047))
        points=[(SCALE*sign*(.10+x*w),SCALE*(y+v*d),SCALE*z)
                for y,w,d,z in rings for x,v in outline]
        n=len(outline)
        faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j)
               for i in range(len(rings)-1) for j in range(n)]
        faces.extend((tuple(range(n)),tuple(range((len(rings)-1)*n,len(rings)*n))))
        object_part(parts,section,'yelan_boot_stacked_heel_'+tag,points,faces,'Grip')


def waist_chains(parts, tree):
    chains=[
        [(-.145,1.040),(-.108,1.011),(-.070,1.005),(-.029,1.023),(.005,1.050)],
        [(.005,1.050),(.047,1.014),(.099,1.001),(.143,1.015)],
        [(-.143,1.020),(-.107,.990),(-.055,.990),(-.018,1.007)],
        [(.055,1.033),(.093,1.00),(.135,.988)],
        [(-.103,1.013),(-.104,.989),(-.101,.974)],
        [(.086,1.004),(.086,.984),(.084,.968)],
    ]
    sewing(parts,TAILORING,'yelan_pelvis_silver_waist_chains',tree,
           [[(x*SCALE,z*SCALE) for x,z in route] for route in chains],
           .0012*SCALE,'Hardware',.0035)


def prepare(parts):
    change_roles(parts,True)
    tailoring(parts)
    for part in parts:
        if part.name in ('night_chest_biasplacket','night_pelvis_fronthem'):
            part.object['roster_material']='Main'
        elif part.name.startswith(('night_thigh_swallowtail_', 'night_neck_mandarincollar')):
            part.object['roster_material']='Main'
        elif part.name.startswith(('night_chest_pearlclasp_', 'night_shin_bootpiping_')):
            part.object['roster_material']='Hardware'
    body=[part for part in parts if part.name in ('night_chest_coat','night_pelvis_fronthem')
          or part.name.startswith('night_thigh_swallowtail_')]
    torso=surface(body)
    band(parts,TAILORING,'yelan_pelvis_belt',torso,1.078*SCALE,.048*SCALE,'Underlayer',
         -.004*SCALE,.006*SCALE)
    crescent(parts,torso)
    waist_chains(parts,torso)
    emblem(parts,torso)
    seams=[
        [( .028,1.514),(.054,1.475),(.062,1.431),(.051,1.361),(.019,1.285),(-.016,1.227),(-.043,1.145)],
        [(-.081,1.477),(-.101,1.418),(-.114,1.342),(-.099,1.275),(-.081,1.213),(-.071,1.153)],
        [(-.093,1.049),(-.101,1.017),(-.092,.981),(-.060,.951),(-.021,.94)],
        [(.093,1.049),(.101,1.017),(.092,.981),(.060,.951),(.021,.94)],
    ]
    sewing(parts,TAILORING,'yelan_evening_topstitch',torso,
           [[(x*SCALE,z*SCALE) for x,z in path] for path in seams],.0011*SCALE,'Accent')
    folded_feathers(parts,'yelan',SCALE,False)
    shoulder_panels(parts)
    heel_blocks(parts)
    boot_details(parts,'yelan',SCALE,True)
    knee_insert(parts,'yelan',SCALE,True)
    hair_threads(parts,'yelan',SCALE,True)
    earrings(parts)


def finish(parts, points, palette):
    colors=((.012,.011,.022),(.026,.020,.047),(.040,.028,.069))
    materials=[night_material(palette,'Violet feather '+str(i+1),color,.49-i*.052,.15+i*.064)
               for i,color in enumerate(colors)]
    for part in parts:
        if part.name.startswith('yelan_folded_feather_'):
            tier=int(part.name.split('_')[-2])
            part.object.data.materials[0]=materials[tier]
        elif part.name.startswith('night_thigh_swallowtail_'):
            mesh=part.object.data
            index=len(mesh.materials)
            mesh.materials.append(palette['Accent'])
            for face in mesh.polygons:
                if face.normal.y < -.58:
                    face.material_index=index
    for role, roughness in (('Main',.46), ('Accent',.39), ('Underlayer',.64), ('Hardware',.26)):
        palette[role].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=roughness
