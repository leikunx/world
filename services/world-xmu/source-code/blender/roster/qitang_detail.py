"""Finish Su Qitang's layered silk, unbroken coiffure and porcelain fox mask."""

from math import cos, exp, pi, sin, tau

import bpy

from yanfei_detail import (brocade_lining, swept_locks, cloth_grid, collider, embroidered_vine, inner_collar, piping, projected,
                           recolor, recolor_sleeve, relief, samples, sleeves, surface, tube)


CHARACTER = 'qitang'
SCALE = .936
HEAD = ('Head','Coiffure')
HAIR = ('Head','LongHair')
SKIRTS = ('Clothes','Skirts')


def scaled(keys):
    return [tuple(value*SCALE for value in row) for row in keys]


def _cap():
    # The hairline is one surface; the ridge amplitudes fade out right at the
    # forehead and do not produce separate caps or shadow gaps over the brow.
    profile = list(samples([(1.598,.068,-.071,.082),(1.635,.079,-.091,.102),
                   (1.674,.087,-.099,.126),(1.717,.090,-.105,.134),(1.751,.088,-.106,.128),
                   (1.783,.079,-.096,.116),(1.807,.062,-.062,.092),(1.828,.040,-.033,.065),
                   (1.846,.012,-.005,.029),(1.849,.003,.008,.019)], 6))

    def cross_section(z):
        for a,b in zip(profile,profile[1:]):
            if b[0]>=z:
                w=(z-a[0])/(b[0]-a[0])
                return tuple(a[i]*(1-w)+b[i]*w for i in (1,2,3))
        return profile[-1][1:]

    rows = []
    for i in range(33):
        t = i/32
        row = []
        for j in range(88):
            a = tau*j/88
            cf = cos(a)
            # A shallow widow's peak, rolled temples and hidden low nape.
            parting = exp(-((sin(a)/.19)**2))*max(0,cf)
            border = 1.755-.023*parting+.016*sin(a)**2-.050*abs(sin(a))**4-.158*max(0,-cf)**.68
            z = border*(1-t)+1.849*t
            w,front,back = cross_section(z)
            v = a + .165*sin(pi*t)*(1-.55*cf) + .020*sin(3*a)*sin(pi*t)
            sweep = sin(14*v+6*t)+.37*cos(23*v-7*t)
            taper = sin(pi*t)**.82
            add = .0036*sweep*taper
            y_mid=(back+front)*.5
            spread=(back-front)*.5
            y = y_mid-(spread+add)*cos(v)
            x = (w+add)*sin(v)
            row.append((x*SCALE,y*SCALE,z*SCALE))
        rows.append(row)
    return surface(CHARACTER,HEAD,'qitang_hair_unbroken_crown',rows,'Hair',wrap=True,caps=True)


def _coiffure(parts):
    parts.append(_cap())
    parts.append(relief(CHARACTER,HEAD,'qitang_hair_rolled_bun',.008*SCALE,.082*SCALE,1.876*SCALE,
                        .053*SCALE,.055*SCALE,.049*SCALE,'Hair'))
    for i in range(8):
        u = (i-3.5)*.019
        wav = sin(i*.78)
        keys = [(u*.51,.100,1.801,.019,.026),(u*.91,.110,1.700,.023,.029),
                (u*1.22,.109,1.597,.024,.033),(u*1.43+.008*wav,.145,1.479,.022,.032),
                (u*1.54-.011*wav,.144,1.354,.026,.036),(u*1.60+.023*wav,.184,1.230,.025,.034),
                (u*1.43-.027*wav,.180,1.103,.020,.027),(u*1.20+.024*wav,.185,1.006,.012,.019),
                (u*1.27+.043*wav,.163,.969+abs(u)*1.48,.0011,.0014)]
        strand=tube(CHARACTER,HAIR,'qitang_hair_back_wave_'+str(i),scaled(keys),'Hair',20,5,7)
        strand.object['roster_combed']=i in (1,5)
        parts.append(strand)
    for sign, side in ((1,'L'),(-1,'R')):
        front=[(sign*.038,-.057,1.773,.012,.011),(sign*.061,-.060,1.737,.015,.013),
               (sign*.074,-.049,1.704,.016,.014),
               (sign*.079,-.044,1.658,.014,.014),(sign*.090,-.041,1.577,.013,.012),
               (sign*.108,-.077,1.507,.015,.013),(sign*.103,-.112,1.430,.014,.013),
               (sign*.089,-.119,1.352,.012,.011),(sign*.101,-.111,1.289,.009,.008),
               (sign*.123,-.116,1.249,.0011,.0014)]
        parts.append(tube(CHARACTER,HEAD,'qitang_hair_front_lock_'+side,scaled(front),'Hair',17,5,6))
        # Low-amplitude second strand keeps the edge soft from the profile camera.
        side_lock=[(sign*.050,-.042,1.778,.008,.008),(sign*.088,-.009,1.671,.012,.010),
                   (sign*.103,.011,1.569,.012,.013),(sign*.127,.008,1.475,.009,.011),
                   (sign*.122,-.026,1.402,.008,.009),(sign*.137,-.028,1.346,.001,.0012)]
        parts.append(tube(CHARACTER,HEAD,'qitang_hair_temple_wave_'+side,scaled(side_lock),'Hair',12,5,6))
    _ornament(parts)
    parts.extend(swept_locks(CHARACTER,SCALE,True))


def _ornament(parts):
    def pos(p):
        return tuple(v*SCALE for v in p)

    origin=(.005,.031,1.865)
    parts.append(relief(CHARACTER,HEAD,'qitang_phoenix_crown_button',*pos(origin),.010,.007,.010,'Hardware'))
    for sign, side in ((1,'L'),(-1,'R')):
        branch=[origin,(sign*.038,.024,1.857),(sign*.074,.018,1.879),
                (sign*.113,.015,1.902),(sign*.146,.009,1.917)]
        parts.append(tube(CHARACTER,HEAD,'qitang_phoenix_crown_stem_'+side,
                     scaled([(*p,r,r*.8) for p,r in zip(branch,(.004,.004,.0035,.0027,.001))]),'Hardware',8,5))
        for i in range(4):
            x,y,z=branch[min(i+1,3)]
            a=(x,y-.001,z)
            b=(x+sign*(.012+i*.002),y-.006,z+(.020 if i%2==0 else -.006))
            c=(x+sign*(.026+i*.002),y-.006,z+(.032 if i%2==0 else -.006))
            parts.append(tube(CHARACTER,HEAD,f'qitang_phoenix_crown_leaf_{i}_{side}',
                         scaled([(*a,.002,.002),(*b,.006,.0025),(*c,.0008,.001)]),'Hardware',7,5))
        tip=branch[-1]
        parts.append(relief(CHARACTER,HEAD,'qitang_phoenix_crown_bud_'+side,*pos(tip),.006,.003,.004,'Gem'))
    for i in range(5):
        a=.35+tau*i/5
        length=.031 if i<2 else .024
        x,y,z=origin
        points=[(x,y-.005,z), (x+.53*length*cos(a-.27),y-.014,z+.53*length*sin(a-.27)),
                (x+.87*length*cos(a),y-.016,z+.87*length*sin(a)),
                (x+length*cos(a+.18),y-.012,z+length*sin(a+.18))]
        parts.append(tube(CHARACTER,HEAD,'qitang_phoenix_crown_petals_'+str(i),
                     scaled([(*p,w,d) for p,w,d in zip(points,(.003,.010,.011,.0008),(.0018,.004,.004,.001))]),
                     'Gem',12,5,3))


def _dress(parts):
    for sign, side in ((1,'L'),(-1,'R')):
        for layer in range(2):
            grid=[]
            for i in range(38):
                t=i/37
                row=[]
                for j in range(44):
                    inner = -.058 + .123*t - (.016 if sign < 0 else 0)
                    outer = sign*pi + .023
                    a = inner + (outer-inner)*j/43
                    ruffle=(.004+.016*t)*(.73*sin(14*a+2.7*t)+.21*cos(21*a-3*t))
                    w=.126+(.135 if layer else .114)*t**.78
                    d=.094+(.094 if layer else .075)*t**.74
                    if sign < 0:
                        # A hairline lip prevents coincident sewing edges of the two halves.
                        d+=.0018
                    tail=.147+.017*sin(5*a)+.027*cos(2*a+.62)
                    if layer:
                        tail+=.048+.060*max(0,cos(a))+.075*sin(1.7*a+.42)**2
                    z=1.061+(tail-1.061)*t
                    row.append(((w+ruffle)*sin(a)*SCALE,
                                (.007+.028*t*t-(d+ruffle)*cos(a))*SCALE,z*SCALE))
                grid.append(row)
            name=f'qitang_skirt_{"voile" if layer else "satin"}_{side}'
            skirt=surface(CHARACTER,SKIRTS,name,grid,'Main' if layer else 'Accent')
            parts.append(skirt)
            if layer:
                parts.append(piping(CHARACTER,SKIRTS,f'qitang_skirt_sheer_welt_{side}',grid[-1],.0014))
            else:
                for i,(z,x,front) in enumerate(((.26,.11,1),(.39,.136,1),(.22,.066,-1),(.34,.125,-1))):
                    motif=embroidered_vine(CHARACTER,SKIRTS,f'qitang_skirt_branch_{i}_{side}',
                                           [skirt],(sign*x,z),.22,.021,front)
                    if motif:
                        parts.append(motif)
    front=cloth_grid(scaled([(0,-.094,1.083,.044,.001,-.005,.002),(.002,-.128,1.014,.057,-.002,.002,.006),
            (.015,-.152,.878,.068,-.004,.010,.010),(.007,-.174,.683,.071,-.004,.014,.008),
            (.012,-.199,.475,.067,-.006,.011,.010),(.015,-.208,.292,.072,-.007,.004,.008),
            (.024,-.211,.218,.061,-.005,-.011,.004)]))
    apron=surface(CHARACTER,SKIRTS,'qitang_skirt_front_brocade',front,'Accent')
    parts.append(apron)
    for i,edge in enumerate((0,-1)):
        parts.append(piping(CHARACTER,SKIRTS,'qitang_skirt_front_piping_'+str(i),[row[edge] for row in front],.0013))
    for i,(x,z,length,width) in enumerate(((-.023,.258,.26,.020),(.014,.545,.29,.019))):
        motif=embroidered_vine(CHARACTER,SKIRTS,'qitang_skirt_brocade_phoenix_'+str(i),[apron],(x,z),length,width)
        if motif:
            parts.append(motif)


def _silk_sleeves(parts):
    for sign,side in ((1,'L'),(-1,'R')):
        group=('Clothes','Sleeves')
        veil=cloth_grid(scaled([(sign*.170,-.008,1.439,.042,-.062,-.008,.004),
              (sign*.198,.008,1.356,.060,-.078,-.020,.011),(sign*.233,.017,1.256,.073,-.092,-.020,.014),
              (sign*.279,.031,1.138,.072,-.091,-.016,.017),(sign*.305,.042,1.012,.067,-.070,-.013,.019),
              (sign*.323,.072,.883,.076,-.065,-.018,.015),(sign*.319,.097,.722,.063,-.047,-.023,.019),
              (sign*.286,.132,.565,.041,-.028,-.028,.015),(sign*.260,.132,.472,.003,-.004,-.009,.003)]),folds=2)
        # The sleeve train starts at the shoulder, so the free hem follows the
        # garment drape bones rather than swinging rigidly with a hand.
        drape=('Clothes','Silk drape')
        parts.append(surface(CHARACTER,drape,'qitang_shoulder_drape_voile_'+side,veil,'Main'))
        parts.append(piping(CHARACTER,drape,'qitang_shoulder_drape_silk_edge_'+side,[row[-1 if sign>0 else 0] for row in veil],.00135))
        source=next(part for part in parts if part.name.endswith('continuous_sleeve_'+side.lower()))
        for i,(x,z,length,width) in enumerate(((.163,1.201,.113,.025),(.221,1.006,.095,.018))):
            embroidery=embroidered_vine(CHARACTER,group,f'qitang_sleeve_phoenix_{i}_{side}',[source],(sign*x,z),length,width,flowers=2)
            if embroidery:
                parts.append(embroidery)


def _belt(parts):
    group=('Clothes','Belt')
    parts.append(relief(CHARACTER,group,'qitang_waist_phoenix_clasp',.009,-.095,1.001,.031,.008,.022,'Hardware'))
    parts.append(relief(CHARACTER,group,'qitang_waist_rose_stone',.009,-.105,1.002,.014,.006,.013,'Gem'))
    for sign,side in ((1,'L'),(-1,'R')):
        woven=cloth_grid(scaled([(sign*.026,-.115,1.069,.009,.004,0,.003),
                (sign*.064,-.114,1.047,.014,-.005,.013,.004),(sign*.091,-.116,.974,.014,-.003,.010,.006),
                (sign*.116,-.133,.838,.011,-.010,.006,.006),(sign*.144,-.145,.678,.010,-.008,.002,.006),
                (sign*.163,-.153,.529,.008,-.007,.003,.004),(sign*.197,-.160,.392+sign*.055,.005,-.003,.003,.002)]),folds=1)
        parts.append(surface(CHARACTER,group,'qitang_sash_end_silk_'+side,woven,'Main'))
        parts.append(piping(CHARACTER,group,'qitang_sash_end_gold_'+side,[row[-1] for row in woven],.00135))
        chain=[(sign*.046,-.114,.994),(sign*.085,-.119,.968),(sign*.129,-.116,.936),
               (sign*.155,-.104,.899),(sign*.184,-.086,.904)]
        parts.append(piping(CHARACTER,group,'qitang_sash_chain_'+side,list(samples(chain,5)),.0017,'Hardware'))


def _porcelain(parts):
    group=('Accessories','Fox mask')
    shell=next(part for part in parts if part.name=='fox_mask_shell')
    tree=collider([shell])
    x,z=shell.center.x,shell.center.z
    for sign,side in ((1,'L'),(-1,'R')):
        for i in range(2):
            keys=[]
            for t in range(16):
                p=t/15
                u=x+sign*(.008+.032*p)
                v=z-.014+i*.008+.024*p**1.45+sign*.004*p
                hit=projected(tree,u,v,raise_by=.0005)
                if hit:
                    r=.0003+.0022*sin(pi*p)**.72
                    keys.append((*hit,r,r*.53))
            if len(keys)>3:
                parts.append(tube(CHARACTER,group,f'qitang_fox_mask_cheek_line_{i}_{side}',
                                  keys,'Gem',7,1))


def prepare(parts):
    old=('front_wave_', 'rolled_bun', 'swept_crown', 'cheek_curl_', 'curl_veil_',
         'blossom_hairpin', 'phoenix_hair_', 'crossed_lapel_', 'skirt_', 'upperarm_',
         'forearm_l', 'forearm_r', 'waist_clasp')
    kept=[]
    for part in parts:
        if part.name.startswith(old):
            bpy.data.objects.remove(part.object,do_unlink=True)
            continue
        if part.name.startswith(('boot_l','boot_r','forearm_cuff')) and 'binding' not in part.name:
            part.object['roster_material']='Accent'
        elif part.name.startswith(('thigh_','shin_')):
            part.object['roster_material']='Underlayer'
        elif part.name.startswith(('fox_mask_shell','fox_mask_muzzle','fox_mask_ear_')) and 'inlay' not in part.name:
            part.object['roster_material']='Trim'
        elif part.name.startswith(('fox_mask_nose','fox_mask_eye_','fox_mask_ear_inlay')):
            part.object['roster_material']='Gem'
        kept.append(part)
    parts[:]=kept
    body=next(part for part in parts if part.name=='tailored_jacket')
    parts.extend((*inner_collar(CHARACTER,SCALE,body,True),*sleeves(CHARACTER,SCALE,True)))
    _coiffure(parts)
    _dress(parts)
    _silk_sleeves(parts)
    _belt(parts)
    _porcelain(parts)
    for sign,side in ((1,'L'),(-1,'R')):
        motif=embroidered_vine(CHARACTER,('Clothes','Bodice'),'qitang_bodice_phoenix_'+side,
                               [body],(sign*.044,1.168),.155,.022,flowers=2)
        if motif:
            parts.append(motif)
        boot=next(part for part in parts if part.name=='boot_'+side.lower())
        motif=embroidered_vine(CHARACTER,('Clothes','Boots'),'qitang_boot_gold_blush_'+side,
                               [boot],(sign*.081,.055),.136,.014,flowers=2)
        if motif:
            parts.append(motif)


def finish(parts, points, palette):
    voile=recolor(palette['Main'],'Qitang Peach Voile',(.99,.65,.57),.59,opacity=.66)
    porcelain=recolor(palette['Trim'],'Qitang White Porcelain',(.94,.91,.87),.29)
    red=recolor(palette['Gem'],'Qitang Vermilion Lacquer',(.76,.18,.18),.42)
    for part in parts:
        name=part.name
        material=None
        if name.startswith('qitang_continuous_sleeve_'):
            recolor_sleeve(part,palette,1.081,True)
        elif name.startswith(('qitang_skirt_voile_','qitang_shoulder_drape_voile_')):
            material=voile
        elif name.startswith(('qitang_fox_mask_cheek_line','fox_mask_eye_','fox_mask_ear_inlay','fox_mask_nose')):
            material=red
        elif name.startswith(('fox_mask_shell','fox_mask_muzzle','fox_mask_ear_')) or 'inner_collar_welt' in name:
            material=porcelain
        elif name.startswith(('qitang_phoenix_crown_petals','qitang_phoenix_crown_bud')):
            material=red
        if material is not None:
            part.object.data.materials[0]=material
    brocade_lining(CHARACTER, parts, palette, porcelain, SCALE)
