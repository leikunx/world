"""Lakeside halls whose envelopes are curved or carried on open trusses."""


def curved_edge(xy, w=1):
    a, b = xy
    u, v = b[0] - a[0], b[1] - a[1]
    return at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, rot=atan2(v, u)), hypot(u, v)


def grid_truss(a, b, thickness=0.15, height=1.093, step=2.023):
    n = max(1, round(math.dist(a, b) / step))
    for z in (0, height):
        beam(
            "chalk" if z else "alloy",
            (a[0], a[1], a[2] + z),
            (b[0], b[1], b[2] + z),
            thickness * 1.14,
            thickness * 1.22,
        )

    def loc(i, high):
        t = i / n
        return (mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t) + high * height)

    for i in range(n):
        beam("aluminium", loc(i, i % 2), loc(i + 1, 1 - i % 2), thickness * 0.761)
    for i in range(n + 1):
        beam("nickel", loc(i, 0), loc(i, 1), thickness * 0.67)


def activity_hall(p):
    # Match the game's surveyed circular lobby, fan of offices and bearings
    # at (633.7,-427) and (642.8,-469). The oblique envelope is an anchor.
    group("Fan of offices • terracotta cladding and deep top rail")
    with at(rot=-p["yaw"]), at(620 - p["x"], 447 + p["z"]):
        for i, (a, b) in enumerate(pairs(seq(-2.94, -0.2, 28))):
            path = lambda r: [(r * sin(t), -r * cos(t)) for t in (a, b)]
            prism("brick", path(25.477) + path(14.75)[::-1], 0.174, 14.49)
            prism("skirt", path(25.622) + path(14.57)[::-1], 0, 0.73)
            prism("chalk", path(25.881) + path(14.36)[::-1], 14.424, 14.973)
            for s, r in ((1, 25.56), (-1, 14.64)):
                frame, span = curved_edge(path(r))
                with frame, at(my=s):
                    panel("cap", 0, span + 0.032, -0.18, 0.16, 14.964, 15.536)
                    for k in range(4):
                        z = k * 3.545 + 0.41
                        panel("stone", 0, span + 0.141, -0.272, 0.436, z - 0.208, z + 0.168)
                        curtain(
                            0,
                            span - 0.173,
                            z + 0.495,
                            z + 2.998,
                            -0.072,
                            2 if s == 1 else 1,
                            "slate",
                            "iron",
                            True,
                        )
                        if i % 2 == 0:
                            panel("chalk", span * 0.414, 0.222, -0.286, 0.384, z + 0.16, z + 3.414)
                    if s == 1 and i in (2, 10, 18, 26):
                        panel("chalk", 0, 0.213, -1.01, 0.186, 0.269, 16.497)
                        panel("brick", 0, 0.327, -1.029, -0.496, 1.137, 4.799)
                        beam("chalk", (0, -1.81, 0), (0, -0.671, 16.453), 0.284, 0.236)
        group("Rotunda • blue glass, auditorium and entry canopy")
        with at(1.7, 1.04, rot=pi / 2):
            curtain_drum(12.918, 11.58, 56, "slate")
            for z in (3.644, 7.266, 10.904):
                spindle("metal", 0, 0, [(z - 0.247, 13.098), (z + 0.047, 13.084)], 56)
                spindle("alloy", 0, 0, [(z + 0.014, 13.239), (z + 0.17, 13.249)], 56)
            spindle("graphite", 0, 0, [(11.472, 13.39), (11.922, 13.28), (13.998, 3.304)], 56)
            for a in seq(0, tau, 28)[:-1]:
                beam(
                    "metal",
                    (13.329 * cos(a), 13.329 * sin(a), 11.861),
                    (3.081 * cos(a), 3.081 * sin(a), 14.083),
                    0.112,
                )
            spindle("alloy", 0, 0, [(13.947, 3.449), (14.119, 3.449)], 44)
            spindle("ice", 0, 0, [(14.076, 3.121), (14.342, 2.429)], 44)
            # Slender entrance stanchions support a crescent eyebrow.
            angles = seq(-0.724, 0.724, 32)

            def arc(t, r, z):
                return (r * sin(t), -r * cos(t), z)

            canopy = [[arc(t, r, 4.037 + 0.262 * cos(t * 2)) for t in angles] for r in (16.166, 12.82)]
            sheet("alloy", canopy, (0, 0, -0.273))
            for r in (13.172, 14.648, 16.156):
                bar("chalk", [arc(t, r, 3.91 + 0.262 * cos(t * 2)) for t in angles], 0.137, 0.413)
            for t in (-0.68, -0.395, 0.395, 0.68):
                x, y, z = arc(t, 14.614, 4.029)
                col("alloy", x, y, 0, z, 0.154)
                col("graphite", x, y, 0, 0.521, 0.211)
                for s in (-1, 1):
                    beam("alloy", (x, y, 2.926), arc(t + 0.061 * s, 14.65, 4.066), 0.096)
            with at(y=-12.928):
                doors(7.76, 3.227, -0.112, 0.383, "navy")
                panel("marble", 0, 10.711, -1.512, 1.065, 0, 0.379)
                steps_front(0, 10.7, 0.379, -1.514, n=3)
        group("Twin forked pylons and spires")
        for x, y in ((13.7, -20), (22.8, 22)):
            with at(x, y, rot=pi / 2):
                block("slate", 0, 0, 10.838, 5.504, 4.188, 21.676)
                for s in (-1, 1):
                    with at(my=s):
                        curtain(0, 5.026, 0.255, 20.558, -2.341, 5, "navy", "iron", levels=11)
                        for z in seq(0.352, 21.188, 6):
                            panel("stone", 0, 5.014, -2.584, -1.903, z - 0.257, z + 0.144)
                    panel("chalk", s * 2.564, 1.137, -2.907, 2.883, 0.015, 23.899)
                    beam("chalk", (s * 2.581, -1.633, 12.418), (s * 3.56, -1.643, 23.641), 0.452, 0.554)
                for z in (21.109, 21.998, 22.845):
                    block("cap", 0, 0, z, 5.091, 1.261, 0.279)
                col("alloy", 0, 0, 20.822, 28.647, 0.153, 12)
                col("chalk", 0, 0, 20.763, 26.168, 0.25, 12)
        group("Lantern grid • diagonal chords and open oculus")
        # A real hole in both sets of trusses. The opening is bounded by
        # two steel compression rings with interleaved diagonal webbing.
        X, Y, R = 6.051, 1.0, 5.33

        def height(x, y):
            return 16.369 + 0.059 * x + 0.041 * y

        def strip(x0, y0, x1, y1):
            dx, dy = x1 - x0, y1 - y0
            r2 = dx * dx + dy * dy
            t = ((X - x0) * dx + (Y - y0) * dy) / r2
            q = R * R - (x0 + t * dx - X) ** 2 - (y0 + t * dy - Y) ** 2
            runs = [(0, 1)]
            if q > 0:
                s = sqrt(q / r2)
                runs = [(0, min(1, t - s)), (max(0, t + s), 1)]
            for a, b in runs:
                if b - a < 0.009:
                    continue
                u, v = x0 + a * dx, y0 + a * dy
                w, k = x0 + b * dx, y0 + b * dy
                grid_truss((u, v, height(u, v)), (w, k, height(w, k)), 0.131, 1.096, 2.051)

        for u in seq(0, 1, 13):
            y = -20 + 42 * u
            strip(mix(1.471, -16.13, u), y, mix(16.005, 24.894, u), y)
        for u in seq(0, 1, 12):
            strip(mix(1.471, 16.005, u), -20, mix(-16.13, 24.894, u), 22)
        pts = [(X + R * cos(t), Y + R * sin(t)) for t in seq(0, tau, 64)[:-1]]
        for dz in (0, 1.096):
            bar("chalk", [(x, y, height(x, y) + dz) for x, y in pts], 0.301, 0.282, closed=True)
        for i, ((x, y), (u, v)) in enumerate(cyclepairs(pts)):
            beam(
                "alloy",
                (x, y, height(x, y) + (i % 2) * 1.096),
                (u, v, height(u, v) + (1 - i % 2) * 1.096),
                0.098,
            )
        for a, b in [((1.471, -20), (4.04, -20)), ((-16.13, 22), (-16.13, 24.8))]:
            x, y = a
            beam("chalk", (x, y, height(x, y) + 0.01), (b[0], b[1], 13.47), 0.382)


def office(p, faces):
    group("Studios • brick wrapping and paired sunbreaks")
    shell(p)
    elevation(p, faces, dict(kind="pier", solid="brick", glass="slate", pitch=4.28, pier=0.46))
    # The two oblique office wings overlap in plan. Give the second wing
    # a higher waterproof course instead of coplanar exposed roof plates.
    roof_slab(p["w"], p["d"], p["h"] + (0.09 if p["id"] == "activity-2" else 0), 0)
    for edge in faces:
        with at(edge["x"], edge["y"], rot=edge["rot"]):
            for a, b in edge["spans"]:
                panel("stone", (a + b) / 2, b - a, -0.154, 0.122, p["h"], p["h"] + 0.602)
                panel("chalk", (a + b) / 2, b - a + 0.04, -0.21, 0.156, p["h"] + 0.572, p["h"] + 0.672)
    for s in (-1, 1):
        with at(my=s, y=-s * p["d"] / 2):
            for x in [-p["w"] * 0.408, p["w"] * 0.408]:
                panel("brick", x, 5.171, -0.598, 1.91, 3.468, p["h"] - 0.287)
                curtain(x, 0.781, 4.237, p["h"] - 0.553, -0.738, 1, "navy", levels=6)
                for z in seq(3.489, p["h"] - 0.397, 3):
                    panel("stone", x, 5.456, -0.742, 1.527, z - 0.126, z + 0.183)


def hall_emblem(y, base, w, h):
    """Oval grille at the closed end of the hall, from EW49-15."""
    outline = [(w * cos(a), y, base + h * sin(a)) for a in seq(0, tau, 52)[:-1]]
    elev("shade", [(x, z) for x, _, z in outline], y - 0.015, y + 0.015)
    pipe("limestone", outline, 0.119, 8, True, (0, 1, 0))
    beam("cream", (0, y - 0.07, base - h), (0, y - 0.07, base + h), 0.115)
    for side in (-1, 1):
        # Clip each rib to the oval in the wall plane.
        for i in range(-5, 5):
            t = i / 5
            x = w * sqrt(max(0, 1 - t * t))
            if x < 0.01:
                continue
            beam(
                "cream",
                (0, y - 0.07, base + h * (t - 0.17)),
                (side * x, y - 0.07, base + h * t),
                0.135,
            )


def gym(p):
    # 027. The silhouette runs across the short axis. Both renderers
    # use the stations and section of the retained Blender white model.
    hall = json.loads((ROOT / "data/survey/sports-hall.json").read_text())
    W, D = p["w"], p["d"]
    assert abs(W - hall["length"]) < 0.001 and D == hall["width"]
    A, B = W / 2, D / 2
    L = hall["span"]
    deck = hall["profile"]

    def ceiling(z):
        for (a, h), (b, k) in pairs(deck):
            if z <= b + 0.0001:
                return mix(h, k, (z - a) / (b - a))
        raise ValueError(z)

    group("027 • court walls, aluminium glazing and continuous sunshades")
    block("skirt", 0, 0, 0.25, W, D, 0.5)
    block("graphite", 0, 0, 6.94, W - 3.8, D - 5.1, 13.88)
    for s in (-1, 1):
        with at(my=s, y=-B * s):
            for a, b in pairs(hall["stations"]):
                u = (a + b) / 2
                width = b - a
                curtain(
                    u,
                    width - 0.29,
                    0.18,
                    5.41,
                    -0.035,
                    8,
                    "slate",
                    "aluminium",
                    levels=3,
                )
                curtain(
                    u, width - 0.26, 5.53, 12.06, 0.49, 6, "navy", "alloy", levels=2
                )
                curtain(
                    u,
                    width - 0.3,
                    12.08,
                    ceiling(s * B) - 0.83,
                    0.58,
                    6,
                    "smoke",
                    "metal",
                    levels=2,
                )
                # EW74: high aluminium windows were fitted to the open sides.
                fins(u, width - 0.41, 5.92, 11.73, -1.13, 0.66, 0.66, "limestone")
                for x in [u - width * 0.29, u, u + width * 0.29]:
                    panel("chalk", x, 0.119, -1.14, -0.66, 5.41, 12.18)
                if abs(u) < 0.01:
                    doors(7.42, 3.73, -0.157, 0.19, "slate")
                elif abs(u) > 30:
                    panel("terracotta", u, width - 0.43, -0.18, 0.07, 0.05, 0.88)
                for j in range(6):
                    x = mix(a, b, j / 6)
                    beam(
                        "alloy", (x, -1.85, 12.48), (x + width / 6, -1.85, 13.56), 0.074
                    )
            for z in (5.54, 8.71, 12.01):
                panel("chalk", 0, W + 0.17, -1.653, -0.107, z - 0.198, z + 0.198)
            for x in hall["stations"]:
                panel("limestone", x, 0.59, -1.205, 0.24, 0.02, 12.31)
                h = ceiling(s * (B + 0.9)) - 0.54
                block("chalk", x, -0.9, (h + 12.18) / 2, 0.57, 0.61, h - 12.18)
                for side in [-1, 1]:
                    beam(
                        "chalk",
                        (x, -0.9, h - 1.38),
                        (x + side * 0.93, -0.9, h),
                        0.425,
                        0.32,
                    )
            panel("cap", 0, W + 0.08, -1.918, -1.781, 12.36, 12.49)
            panel("aluminium", 0, W + 0.08, -1.918, -1.781, 13.48, 13.61)
            for u in [-A + 1, A - 1]:
                curtain(u, 2.1, 0.2, 12.1, 0.12, 2, "aqua", "chalk", levels=6)
    group("027 • entrance walls, landings and returned stair")
    for s in (-1, 1):
        with at(s * A, 0, rot=s * pi / 2):
            panel("brick", 0, D, -0.012, 2.12, 0.01, 6.202)
            doors(13.39, 4.19, -0.19, 0.19, "aqua")
            for sign in (-1, 1):
                u = sign * 16.32
                for level in (1.314, 2.444, 3.574):
                    panel(
                        "limestone",
                        u,
                        18.43,
                        -0.081,
                        -0.003,
                        level - 0.22,
                        level + 0.22,
                    )
                curtain(
                    sign * 16.09,
                    19.32,
                    6.25,
                    12.01,
                    0.26,
                    7,
                    "navy",
                    "limestone",
                    levels=2,
                )
                for level in (6.07, 8.71, 12.01):
                    panel("chalk", u, 19.21, -1.628, 0.08, level - 0.194, level + 0.194)
                fins(u, 18.92, 6.57, 11.73, -1.13, 0.73, 0.66, "limestone")
                for x in [8.12, 12.8, 17.55, 22.3, 25.62]:
                    panel("chalk", sign * x, 0.43, -1.204, 0.39, 6.23, 12.15)
                height = ceiling(-s * sign * 25.62) - 0.51
                panel("chalk", sign * 25.62, 0.64, -1.24, -0.58, 12.08, height)
                for k in [-1, 1]:
                    beam(
                        "chalk",
                        (sign * 25.62, -0.9, height - 1.26),
                        (sign * 25.62 + k * 0.98, -0.9, height),
                        0.55,
                        0.41,
                    )
            panel("stone", 0, 22.58, -4.78, 0.93, 5.71, 6.21)
            for u in [-8.39, 7.85]:
                panel("terracotta", u, 0.69, -4.15, -3.27, 0, 5.84)
                panel("stone", u, 0.75, -4.18, -3.24, 4.77, 5.71)
            if s < 0:
                panel("chalk", 0, 13.61, -0.82, 1.32, 6.19, 16.96)
                hall_emblem(-0.86, 11.35, 2.9, 4.23)
                for side in (-1, 1):
                    # From the entrance canopy outwards into the end screens.
                    path = [
                        (0, -4.68),
                        (side * 8, -4.68),
                        (side * 10.2, -4.43),
                        (side * 14.47, -2.26),
                        (side * 16.24, -1.91),
                        (side * 25.5, -1.91),
                    ]
                    for level, height, tone in [
                        (6.24, 1.57, "terracotta"),
                        (7.065, 0.10, "limestone"),
                    ]:
                        bar(tone, [(x, y, level) for x, y in path], 0.43, height)
                    for u in seq(11.59, 25.09, 8):
                        depth = min(4.78, 2.14 + max(0, (16.24 - u) * 0.51))
                        panel("terracotta", u * side, 1.777, -depth, 0.112, 0.01, 5.71)
                        panel(
                            "limestone",
                            u * side,
                            1.779,
                            -depth - 0.019,
                            -depth + 0.025,
                            3.89,
                            4.66,
                        )
                panel("rust", 0, 15.43, -4.83, -0.1, 4.91, 5.12)
                for u in seq(-7.4, 7.4, 8):
                    beam("metal", (u, -1.05, 5.87), (u, -4.46, 5.12), 0.067)
            else:
                panel("terracotta", 0.81, 22.67, -4.895, -4.465, 5.46, 7.031)
                panel("stone", 0.81, 22.79, -4.93, -4.43, 7.03, 7.126)
                curtain(0.81, 19.8, 6.26, 12.62, 0.44, 12, "slate", "chalk", levels=2)
                for u in [-8.5, -1.5, 3.55, 10.56]:
                    panel("chalk", u, 0.426, -3.58, 1.08, 6.24, 12.6)
                for z in [6.26, 9.46, 12.53]:
                    panel("chalk", 1.02, 19.51, -3.64, 1.14, z - 0.16, z + 0.16)
                    if z > 12:
                        continue
                    for x in (-5.01, 7.02):
                        for level in (0.61, 1.04):
                            panel(
                                "alloy",
                                x,
                                6.84,
                                -3.65,
                                -3.54,
                                z + level,
                                z + level + 0.083,
                            )
                        for u in seq(x - 3.17, x + 3.17, 10):
                            panel("alloy", u, 0.046, -3.65, -3.54, z + 0.116, z + 1.08)
                panel("chalk", 1.02, 5.08, -3.65, 0.18, 6.17, 13.21)
                hall_emblem(-3.704, 10.04, 1.63, 2.72)
                for i in range(2):
                    x = 12.12 + i * 6.97
                    z = 6.21 - i * 3.105
                    for j in range(18):
                        a = x + j * 5.44 / 18
                        h = z - j * 0.1725
                        box("stone", a, a + 5.44 / 18, -4.7, -1.06, max(0, h - 0.32), h)
                    # Clip the masonry at the pavement. A square-ended beam
                    # under the lower stringer would project into the ground.
                    def ramp(tone,low,high,near,far):
                        outline=[(x,z+low)]
                        if z-3.105+low<0:
                            outline.append((x+5.44*(z+low)/3.105,0.0))
                        outline.extend([(x+5.44,max(0,z-3.105+low)),(x+5.44,max(.01,z-3.105+high)),(x,z+high)])
                        elev(tone,outline,near,far)
                    for y in [-1.11, -4.63]:
                        ramp("terracotta",-.72,1.054,y-.198,y+.198)
                        ramp("stone",1.052,1.175,y-.23,y+.23)
                    ramp("stone",-.607,.013,-4.68,-1.10)
                panel("stone", 18.325, 1.66, -4.7, -1.08, 2.71, 3.11)
                for y in [-1.11, -4.63]:
                    block("terracotta", 18.325, y, 3.275, 1.74, 0.393, 1.86)
                    block("stone", 18.325, y, 4.235, 1.74, 0.433, 0.117)
    group("027 • light transverse wave and sloping supports")
    # Reverse the profile to build a positively wound deck in Blender space.
    rows = [(-z, h) for z, h in reversed(deck)]

    def grid(dz):
        return [[(x, y, h + dz) for x in [-L, L]] for y, h in rows]

    sheet("alloy", grid(0.25), (0, 0, -0.51), smooth=True)
    sheet("oyster", grid(-0.23), (0, 0, -0.16), smooth=True)
    for x in seq(-L, L, 67):
        bar("aluminium", [(x, y, h + 0.266) for y, h in rows], 0.061, 0.067)
    for i, s in enumerate([-1, 1]):
        path = [(s * L, y, h - 0.34) for y, h in rows]
        bar("limestone", path, 0.381, 1.37)
        z = s * 31.51
        block("limestone", 0, -z, ceiling(z) - 0.34, L * 2 + 0.13, 0.382, 1.37)
        block("aluminium", 0, -z, ceiling(z) + 0.371, L * 2 + 0.13, 0.449, 0.13)
        for x in hall["stations"]:
            shoe = -s * hall["shoe"]
            crown = -s * hall["crown"]
            z = hall["tops"][i]
            spindle("stone", x, shoe, [(0, 0.427), (0.39, 0.427), (0.466, 0.341)], 24)
            pipe("nickel", [(x, shoe, 0.37), (x, crown, z)], 0.315, 20)
            for t in [0.12, 0.32, 0.52, 0.72, 0.92]:
                u, v = mix(shoe, crown, t), mix(0.37, z, t)
                rod("metal", (x, u, v), (x, u, v + 0.06), 0.331, 20)
            beam(
                "alloy",
                (x, -s * (B + 0.91), 12.381),
                (x, -s * (hall["shoe"] + 0.82), 12.381),
                0.221,
                0.121,
            )
            bar("cap", [(x, y, h - 0.65) for y, h in rows if y * s < 0], 0.29, 0.57)

def dining(p, faces):
    if p["kind"] != "hall":
        group("Refectory services • kitchen and deliveries")
        shell(p)
        elevation(p, faces, dict(kind="stack", solid="terracotta", glass="slate", pier=0.428, pitch=4.237))
        # The two kitchen wings meet at a right angle.
        roof_slab(p["w"], p["d"], p["h"] + (0.071 if p["id"] == "north-dining-rear-2" else 0))
        for x in seq(-p["w"] * 0.281, p["w"] * 0.281, 4):
            block("nickel", x, 0, p["h"] + 0.533, 2.438, 3.071, 1.079)
            spindle("graphite", x, 0, [(p["h"] + 1.066, 0.994), (p["h"] + 1.207, 0.996)], 20)
            for t in seq(0, tau, 8)[:-1]:
                beam(
                    "metal",
                    (x, 0, p["h"] + 1.196),
                    (x + 0.93 * cos(t), 0.93 * sin(t), p["h"] + 1.196),
                    0.047,
                )
        return
    group("Refectory • brick spine and return galleries")
    block("brick", -20, 2.491, 8.36, 36, 31.78, 16.72)
    block("stone", -20, 2.487, 16.843, 36.47, 32.247, 0.397)
    block("rust", 12.586, 1.241, 7.746, 32.118, 20.848, 15.492)
    for side in (-1, 1):
        with at(-20, 2.491 - side * 15.89, my=side):
            for j in range(4):
                z = 0.251 + j * 4.108
                curtain(0, 34.756, z + 0.626, z + 3.589, -0.146, 23, "slate", "metal", True)
                panel("chalk", 0, 36.331, -0.556, 0.161, z - 0.159, z + 0.177)
            for x in seq(-17.85, 17.85, 10):
                panel("terracotta", x, 0.478, -0.394, 0.049, 0.156, 16.642)
    with at(-38, 2.49, rot=-pi / 2):
        for j in range(4):
            z = 0.224 + j * 4.116
            curtain(0, 24.318, z + 0.734, z + 3.311, -0.148, 14, "navy", "bronze", True)
            panel("stone", 0, 31.864, -0.208, 0.32, z - 0.134, z + 0.326)
        doors(5.234, 3.262, -0.329, 0.219)
        for x in seq(-12.253, 12.253, 8):
            panel("terracotta", x, 0.435, -0.386, 0.211, 0.187, 16.746)
    with at(13.392, 11.665, rot=pi):
        for j in range(4):
            z = 0.309 + j * 3.816
            curtain(0, 29.621, z + 0.582, z + 3.288, -0.155, 19, "slate", "metal", True)
            panel("stone", 0, 30.813, -0.496, 0.318, z - 0.204, z + 0.295)
        for x in seq(-14.27, 14.27, 8):
            panel("stone", x, 0.447, -0.383, 0.673, 0.171, 15.51)
    # 034. Reuse the orthogonal return exported by north_return.py.
    # The finish IDs are local to this assembly. Sills, drip edges
    # and an inset lower window rail are added in the fine model.
    group("Residence court • offset return")
    return_wing = json.loads((ROOT / "data/survey/north-return.json").read_text())
    swatches = {"oxide":"terracotta", "aggregate":"skirt", "stone":"stone",
                "stucco":"chalk", "darkpane":"slate", "trim":"alloy", "steel":"metal"}
    for name, parts in return_wing["parts"].items():
        for u, h, v, w, dz, d, yaw, pitch in parts:
            assert not yaw and not pitch
            block(swatches[name[:-1]], u, -v, h, w, d, dz)
            if name[:-1] == "darkpane":
                block("stone", u, -v+.1, h-dz*.5, w+.1, .29, .138)
                block("metal", u, -v+.073, h-.784, w, .13, .081)
    group("Crescent dining room • curved ribbons")
    # Each row follows the full-depth cambered façade instead of laying
    # a single flat sheet of windows across the dining hall.
    trace = [
        (-36, -12.901),
        (-16, -14.7),
        (-9, -16.89),
        (-1, -18.26),
        (6, -18.78),
        (14, -17.83),
        (20, -16.24),
        (26, -12.86),
        (30, -9.46),
        (34, -6.24),
        (36, -4.78),
    ]
    prism("shadow", trace + [(35, 3), (-35, 4.82)], 0.078, 15.476)
    for a, b in pairs(trace):
        fr, span = curved_edge((a, b))
        with fr:
            for j in range(4):
                z = 0.104 + j * 3.855
                panel("brick", 0, span + 0.072, -0.404, 0.436, z, z + 1.046)
                curtain(
                    0, span, z + 1.011, z + 3.758, -0.171, max(3, round(span / 1.417)), "warm", "iron", True
                )
                panel("chalk", 0, span + 0.218, -0.661, 0.157, z + 3.561, z + 3.879)
            for x in seq(-span / 2, span / 2, max(1, round(span / 4.169)))[:-1]:
                panel("stone", x, 0.461, -0.721, 0.537, 0.151, 15.593)
                panel("skirt", x, 0.623, -0.792, 0.612, 0, 0.639)
            panel("brick", 0, span + 0.124, -0.189, 0.611, 15.398, 16.878)
    group("Brick gate • portal medallion, colonnade and projecting rafters")
    with at(39.927, 1.65, rot=pi / 2):
        block("terracotta", 0, 5.441, 8.336, 14.821, 10.991, 16.672)
        curtain(0, 13.59, 0.179, 15.562, -0.244, 10, "navy", "bronze", levels=8)
        doors(5.383, 3.625, -0.481, 0.358, "warm")
        for side in (-1, 1):
            with at(mx=side):
                panel("terracotta", 5.209, 3.966, -0.903, 2.729, 0.264, 17.058)
                curtain(5.207, 1.805, 0.573, 7.621, -1.045, 2, "aqua", "metal", levels=3)
                curtain(5.207, 1.001, 9.137, 12.04, -1.041, 2, "navy")
                for z in (3.17, 7.259, 11.431, 15.615):
                    panel("limestone", 5.207, 4.163, -1.214, 0.024, z - 0.232, z + 0.207)
                col("chalk", 2.515, -1.742, 0.201, 6.417, 0.34)
                panel("chalk", 2.872, 0.511, -1.416, -0.128, 6.211, 19.692)
                block("stone", 2.831, 1.511, 17.869, 0.478, 6.584, 0.498)
                block("chalk", 2.831, 1.603, 19.936, 0.592, 9.835, 0.686)
                panel("stone", 2.762, 0.613, -1.632, -0.321, 8.915, 9.443)
        panel("brick", 0, 5.21, -1.026, 0.424, 9.302, 17.713)
        panel("stone", 0, 5.112, -1.251, -0.011, 9.17, 9.576)
        panel("limestone", 0, 5.692, -1.288, 0.145, 17.452, 17.795)
        disk("chalk", 0, -1.162, 14.082, 0.901, 0.292, 36)
        disk("brick", 0, -1.327, 14.082, 0.737, 0.09, 36)
        ring("chalk", 0, -1.364, 14.082, 0.53, 0.073, 28)
        for i in range(8):
            a = tau * i / 8
            beam("chalk", (0, -1.368, 14.082), (0.508 * cos(a), -1.368, 14.082 + 0.508 * sin(a)), 0.085)
        panel("chalk", 0, 8.125, -4.083, 0.077, 5.997, 6.373)
        panel("chalk", 0, 8.217, -4.307, -3.869, 6.114, 7.196)
        panel("stone", 0, 8.334, -4.411, -3.794, 7.134, 7.285)
        for x in seq(-3.526, 3.526, 8):
            panel("nickel", x, 0.083, -3.798, 0.036, 5.73, 6.171)
        panel("cap", 0, 8.889, -4.139, 0.319, 0, 0.347)
        steps_front(0, 8.877, 0.36, -4.143, n=2)
        for y in seq(-4.169, 7.935, 7):
            block("chalk", 0, y, 20.302, 8.521, 0.342, 0.499)
        for x in (-2.871, 2.871):
            block("chalk", x, 1.882, 20.214, 0.541, 12.433, 0.479)
    group("Arced roof and the glazed longitudinal monitor")
    # The rear roof stops short of the service corner.
    leading = [
        (-42, -13.496),
        (-34, -14.629),
        (-15, -16.283),
        (6, -20.366),
        (22, -17.072),
        (32, -11.067),
        (41, -3.871),
    ]
    for sign, run in [
        (-1, leading),
        (1, [(-1.95, 13.234), (18.912, 12.722), (29.318, 10.635), (39.222, 6.487)]),
    ]:
        folds = [
            (mix(x, u, t), mix(y, v, t))
            for (x, y), (u, v) in pairs(run)
            for t in seq(0, 1, max(2, round((u - x) / 0.349)))[:-1]
        ] + [run[-1]]
        arr = [(x, y, 16.912) for x, y in folds]
        spine = [(x, 1.648 + sign * 1.47, 19.902) for x, y in folds]
        sheet("tile", [arr, spine] if sign == -1 else [spine, arr], (0, 0, -0.324))
        bar("chalk", arr, 0.381, 0.451)
        bar("alloy", spine, 0.381, 0.311)
        for i, ((x, y, z), (_, v, u)) in enumerate(zip(arr, spine)):
            beam("roll" if i % 5 else "clinker", (x, y, z + 0.014), (x, v, u + 0.016), 0.094, 0.101)
    block("slate", -0.5, 1.648, 19.879, 83, 3.088, 0.247)
    for sign in (-1, 1):
        block("limestone", -0.5, 1.648 + sign * 1.506, 19.918, 83.411, 0.285, 0.571)
    for x in seq(-41.88, 40.87, 43):
        block("chalk", x, 1.648, 20.065, 0.197, 3.414, 0.202)
    for x in seq(-34.626, 29.718, 10):
        block("stone", x, 1.648, 17.379, 0.418, 2.839, 5.173)
