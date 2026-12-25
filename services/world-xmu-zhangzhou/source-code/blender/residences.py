"""Three distinct residential profiles with ventilated balconies."""


def open_bay(x, w, z, h, brick, *, depth=1.176, parapet=False):
    with at(x):
        # The opaque sides are the party walls between recessed balconies.
        panel(brick, 0, w - 0.153, depth + 0.101, depth + 0.441, z + 0.006, z + h - 0.096)
        curtain(-w * 0.067, w * 0.656, z + 0.188, z + h - 0.671, depth - 0.063, 3, "slate", "iron", True)
        panel("stone", -w * 0.058, w * 0.688, depth - 0.158, depth + 0.183, z + 0.061, z + 0.181)
        panel("chalk", 0, w + 0.028, -0.036, depth + 0.481, z + h - 0.221, z + h - 0.023)
        panel(brick, -w / 2 + 0.091, 0.251, -0.013, depth + 0.261, z, z + h - 0.187)
        panel("stone", w / 2 - 0.106, 0.23, 0.112, depth + 0.218, z, z + h - 0.204)
        if parapet:
            panel(brick, 0, w - 0.241, 0.038, 0.283, z - 0.014, z + 0.692)
            panel("cap", 0, w - 0.216, -0.032, 0.333, z + 0.679, z + 0.763)
            block("iron", 0, 0.093, z + 0.986, w - 0.119, 0.071, 0.069)
            for u in (-w * 0.308, 0, w * 0.308):
                block("metal", u, 0.093, z + 0.863, 0.042, 0.061, 0.262)
        else:
            railing(0, w - 0.268, 0.092, z - 0.02, 1.04, 1.117, "iron")
            for u in seq(-w / 2 + 0.172, w / 2 - 0.17, max(4, int(w / 0.244))):
                block("metal", u, 0.102, z + 0.521, 0.028, 0.03, 0.882)


def entrance_canopy(w, h=3.121):
    panel("stone", 0, w, -1.33, 1.822, 0, 0.325)
    doors(w - 0.96, h - 0.569, -0.18, 0.294)
    panel("stone", 0, w + 0.253, -1.317, 0.511, h - 0.306, h - 0.101)
    panel("chalk", 0, w + 0.52, -1.473, 0.639, h - 0.149, h + 0.037)
    for s in (-1, 1):
        panel("limestone", s * (w / 2 - 0.148), 0.453, -1.258, 0.296, 0.274, h - 0.129)
        panel("skirt", s * (w / 2 - 0.155), 0.553, -1.302, 0.361, 0.245, 0.679)
    steps_front(0, w + 0.042, 0.319, -1.341, n=2)


def lingyun(p):
    w, d, h = p["w"], p["d"], p["h"]
    floor = (h - 0.31) / 16
    group("High-rise • brick ends and sixteen shaded loggias")
    shell(p, 0.31)
    for s in (-1, 1):
        with at(-s * w / 2, 0, rot=-s * pi / 2):
            # Two deep brick cheeks flank the stair slit on the short ends.
            for k in (-1, 1):
                x = k * (d * 0.25 + 0.528)
                length = d * 0.5 - 1.082
                panel("terracotta", x, length, -0.264, 2.735, 3.134, h - 3.273)
                panel("limestone", x, length, -0.151, 0.728, h - 3.621, h)
                panel("skirt", x, length, -0.157, 1.62, 0.121, 3.341)
                for j in range(16):
                    z = 0.31 + (j + 1) * floor
                    panel("chalk", x, length + 0.126, -0.436, 0.242, z - 0.244, z - 0.045)
                    if j % 4 == 2:
                        panel("clay", x, length + 0.176, -0.397, 0.221, z - 0.391, z - 0.261)
                    curtain(
                        k * 2.417,
                        1.268,
                        z - 2.364,
                        z - 0.774,
                        -0.279 if j in (0, 15) else -0.415,
                        2,
                        "slate",
                        "metal",
                        True,
                    )
            panel("stone", 0, 2.476, 0.113, 1.69, 0.214, h - 0.027)
            curtain(0, 1.589, 0.409, h - 0.614, -0.033, 2, "navy", "metal", levels=32)
        with at(y=-s * d / 2, my=s):
            axis = w * 0.5 - 1.116
            for sign in (-1, 1):
                panel(
                    "brick" if s == -1 else "limestone",
                    sign * (w / 2 - 0.468),
                    1.396,
                    -0.242,
                    2.477,
                    0.171,
                    h - 0.167,
                )
                panel("stone", sign * 2.843, 0.503, -0.538, 0.542, 0.211, h - 0.196)
                panel("chalk", sign * 2.419, 0.273, -0.737, 0.611, 3.175, h - 0.661)
            curtain(0, 5.356, 0.243, h - 0.813, -0.153, 6, "slate", "iron", levels=32)
            for j in range(16):
                z = 0.31 + floor * j
                panel("stone", 0, 5.603, -0.439, 0.627, z - 0.154, z + 0.269)
                for sign in (-1, 1):
                    with at(mx=sign):
                        x0 = 3.091
                        span = (axis - x0) / 3
                        for k in range(3):
                            x = x0 + (k + 0.5) * span
                            if k == 0 or s == 1:
                                open_bay(
                                    x, span, z, floor, "limestone" if s == 1 else "brick", parapet=j != 15
                                )
                            else:
                                panel("terracotta", x, span, -0.153, 0.391, z, z + floor - 0.052)
                                curtain(
                                    x,
                                    span - 0.659,
                                    z + 0.528,
                                    z + floor - 0.596,
                                    -0.292,
                                    2,
                                    "slate",
                                    "iron",
                                    True,
                                )
                            if j == 15:
                                with at(x):
                                    arch(
                                        "limestone",
                                        span - 0.47,
                                        z + 1.811,
                                        0.884,
                                        z + floor - 0.114,
                                        -0.304,
                                        0.423,
                                    )
                            if j in (0, 7, 14):
                                panel(
                                    "chalk",
                                    x,
                                    span + 0.195,
                                    -0.344,
                                    0.688,
                                    z + floor - 0.351,
                                    z + floor - 0.103,
                                )
                        panel(
                            "stone" if s == 1 else "terracotta",
                            x0 + span,
                            0.461,
                            -0.283,
                            1.111,
                            z - 0.016,
                            z + floor - 0.188,
                        )
            entrance_canopy(6.431, 3.257)
    group("Daylit drying terrace • two lines of open A-frames")
    roof_slab(w, d, h, 0.728)
    block("limestone", 0, 0, h + 1.465, 7.237, 5.114, 2.933)
    block("chalk", 0, 0, h + 2.987, 7.629, 5.686, 0.203)
    for sign in (-1, 1):
        y = sign * (d / 2 - 0.523)
        block("chalk", 0, y, h + 0.329, w + 0.726, 0.445, 0.38)
        block("stone", 0, sign * 0.836, h + 5.391, w + 0.519, 0.414, 1.137)
        block("chalk", 0, sign * 0.836, h + 5.994, w + 0.811, 0.507, 0.145)
        for x in seq(-w / 2 + 0.518, w / 2 - 0.518, 10):
            beam("chalk", (x, y, h + 0.347), (x, sign * 0.836, h + 5.337), 0.413, 0.374)
            beam("chalk", (x, sign * 0.836, h + 0.043), (x, sign * 0.836, h + 5.237), 0.226, 0.236)
            beam("limestone", (x, sign * 2.218, h + 0.176), (x, sign * 4.811, h + 2.658), 0.221, 0.261)
            panel("stone", x, 0.767, y - 0.48, y + 0.49, h - 0.051, h + 0.855)
    for t in (-1, 1):
        for x in (-w * 0.402, 0, w * 0.402):
            beam("cap", (x, t * 7.422, h + 0.42), (x, t * 0.619, h + 5.101), 0.306)
        block("chalk", t * (w / 2 - 0.497), 0, h + 5.349, 0.613, 2.162, 0.846)


def residence(p, pink):
    w, d, h, r = p["w"], p["d"], p["h"], p["rise"]
    floor = (h - 0.222) / 6
    group("Garden balconies" if pink else "Waterfront brick bays")
    shell(p, 0.222)
    colour = "pink" if pink else "terracotta"
    n = 11 if pink else 12
    span = (w - 0.328) / n
    for s in (-1, 1):
        with at(y=-s * d / 2, my=s):
            for j in range(6):
                z = 0.222 + j * floor
                bg = "sandstone" if j == 0 and pink else colour
                for i in range(n):
                    x = (i - (n - 1) / 2) * span
                    if j == 0 or (pink and i in (0, 3, 7, 10)):
                        panel(bg, x, span, -0.062, 1.858, z, z + floor - 0.044)
                        if abs(x) > 2.261 or j:
                            if j:
                                for t in (-1, 1):
                                    curtain(x + t * 0.64, 0.611, z + 0.869, z + 2.306, -0.203, 1, "slate")
                            else:
                                curtain(x, 1.686, z + 0.648, z + 2.418, -0.19, 2, "navy", "iron", True)
                    else:
                        open_bay(x, span, z, floor, bg, parapet=not pink and (i + j) % 3 != 1)
                    if i in (0, 2, 4, 6, 8, 10):
                        panel("limestone", x - span / 2 + 0.083, 0.31, -0.189, 0.349, z, z + floor - 0.083)
                panel("limestone", 0, w + 0.226, -0.236, 1.901, z + floor - 0.192, z + floor + 0.017)
                if j == 0:
                    panel("stone", 0, w + 0.427, -0.309, 0.461, z + floor - 0.324, z + floor - 0.133)
            entry = 0 if not pink else -span
            # The ground-floor shop occupies this entrance. Keeping the
            # generic canopy here would put its pillars inside the shutter.
            if p["id"] != "fengting-6" or s < 0:
                with at(entry):
                    entrance_canopy(4.352)
            if pink:
                x = entry
                panel("limestone", x, 3.068, -0.561, 0.465, 3.213, h + 1.618)
                curtain(x, 1.943, 3.243, h + 0.878, -0.737, 2, "navy", "metal", levels=11)
                panel("stone", x, 3.187, -0.782, 0.586, h + 0.716, h + 1.057)
                with at(x, 1.436, h + 1.11, rot=pi / 2):
                    gable_roof(4.298, 3.199, 0, 1.046, 0.326, 0.066, False)
        with at(s * w / 2, 0, rot=s * pi / 2):
            panel("limestone" if not pink else "pink", 0, d, -0.025, 2.396, 0.124, h - 0.138)
            panel("stone", 0, 2.474, -0.196, 0.791, 0.097, h - 0.217)
            for j in range(6):
                z = 0.222 + j * floor
                curtain(0, 1.879, z + 0.35, z + floor - 0.402, -0.352, 2, "slate", "bronze", True)
                panel("chalk", 0, d + 0.219, -0.346, 0.447, z + floor - 0.264, z + floor - 0.063)
            if s < 0:
                entrance_canopy(3.407)
            for x in seq(-d / 2 + 0.431, d / 2 - 0.399, 5):
                panel("cap", x, 0.123, -0.241, 0.457, h - 0.327, h + 0.246)
    corner_posts(p)
    group(
        "Kicked clay ridge and curved garden gables" if pink else "Rolled terracotta roof and masonry end"
    )
    gable_roof(w, d, h, r, 0.546, 0.238, True, not pink, wall="pink" if pink else "limestone")
    # F43 and J23-22 show alternating cream and pink stacks, a row of
    # raised stair heads with fanlights and a darker arcade at garden level.
    # J23-03/07/28 show the broader red ends and projecting balconies.
    for face in (0, 2):
        qx, qy, side, angle = side_frame(p, face)
        count = max(1, round(side / (16 if pink else 22)))
        with at(qx,qy,rot=angle):
            for i in range(count):
                x = side * ((i+.5)/count-.5)
                with at(x):
                    garden_stack(h, floor, pink)
    for face in (1,3):
        qx, qy, side, angle = side_frame(p, face)
        with at(qx,qy,rot=angle):
            house_crest(h-.025, pink, end=True)
            if not pink:
                for i in range(1,6):
                    # The light end tiles are crossed by a thin red stripe.
                    panel("terracotta",0,side+.29,-.415,-.31,i*floor+.065,i*floor+.347)
    if not pink:
        # A square stair turret on the return, just below the main ridge.
        with at(-w * 0.394, d * 0.491):
            block("limestone", 0, 0, h * 0.495, 3.224, 2.117, h * 0.99)
            hip_roof(3.279, 2.416, h - 0.358, 1.784, 0.172, False)
            with at(0, 1.063, rot=pi):
                for i in range(6):
                    z = 0.42 + i * floor
                    curtain(0, 1.162, z + 0.561, z + 2.319, -0.165, 2, "slate", "metal", True)

def house_crest(z, pink, end=False):
    # Proportions are estimates. The D-grade part layout is shared by the
    # long elevation facing the garden and the opposite side pending imagery.
    width = 3.591 if pink or end else 5.11
    if pink:
        top = [(0,2.31),(.58,2.24),(1.14,2.051),(1.86,1.64),
               (2.92,1.64),(2.92,.883),(width,.883)]
    elif end:
        top = [(0,2.826),(2.61,1.205),(2.61,.868),(width,.868)]
    else:
        top = [(0,2.73),(1.56,1.735),(2.36,1.735),(2.36,1.256),
               (3.12,1.256),(3.12,.737),(width,.737)]
    path = [(-a,z+b) for a,b in reversed(top[1:])]+[(a,z+b) for a,b in top]
    y = -.694 if end else -1.187
    col = "limestone" if pink or end else "terracotta"
    elev(col,path+[(width,z-.174),(-width,z-.174)],y,.215)
    bar("chalk",[(x,y+.052,t+.05) for x,t in path],.376,.141)
    rise = .612 if pink or end else .799
    base = z+.718
    fan = arch_curve(rise,base,rise,22)
    elev("navy",fan,y-.082,y+.04)
    bar("chalk",[(x,y-.097,t) for x,t in fan],.151,.117)
    panel("cap",0,2*rise+.198,y-.246,y+.14,base-.105,base+.015)
    for s in (-.5,0,.5):
        panel("alloy",s*rise,.053,y-.155,y-.08,base,base+rise*sqrt(1-s*s))


def garden_stack(h,floor,pink):
    width = 7.182 if pink else 10.22
    centre = 3.45 if pink else 2.93
    wall = "limestone" if pink else "terracotta"
    house_crest(h-.042,pink)
    if pink:
        # Tall pale bays with paired openings above a blue-grey ground level.
        apron = mat("Ruogu arcade","818c97")
        for sign in (-1,1):
            panel(apron,sign*(width/2-.32),.641,-1.245,.48,0,floor+.261)
        arch(apron,width-1.26,floor-.704,.651,floor+.374,-1.247,.306)
        panel("chalk",0,width+.112,-1.424,.12,floor+.17,floor+.365)
    for j in range(1 if pink else 0,6):
        z = .222+j*floor
        panel(wall,0,width,-1.168,-.713,z,z+.812)
        panel(wall,0,width,-1.168,-.713,z+floor-.613,z+floor+.011)
        for sign in (-1,1):
            if pink:
                x=sign*width*.242
                panel(wall,sign*(width/2-.32),.643,-1.179,-.118,z,z+floor)
                if sign==1:
                    panel(wall,0,.705,-1.166,-.22,z,z+floor)
                curtain(x,width*.342,z+.751,z+floor-.442,-.861,3,"navy","metal",True)
                panel("limestone",x,width*.362,-1.233,-.57,z+.678,z+.82)
                railing(x,width*.338,-1.108,z+.611,.413,.56,"metal")
            else:
                span=(width-centre)/2
                x=sign*(centre+span)/2
                panel(wall,x,span,-1.17,.099,z,z+floor)
                curtain(x,span*.713,z+1.352,z+2.128,-1.395,5,"navy","chalk")
                if j:
                    panel("limestone",sign*centre*.487,.129,-1.875,-1.055,z,z+.949)
        if not pink:
            curtain(0,centre*.894,z+.174,z+floor-.243,-.688,3,"navy","metal",True)
            if j:
                panel("chalk",0,centre+.145,-1.948,-.117,z-.083,z+.088)
                panel("limestone",0,centre+.084,-1.88,-1.763,z+.059,z+.942)
                panel("cap",0,centre+.144,-1.937,-1.722,z+.926,z+1.011)
