"""Interior finish. The detachable seats and all paths share one bank schedule."""

from math import cos, pi, sin

from jiannan_hall import BALCONY, DOORS, STAGE, UPPER, grade
from joinery import LIP, Face
from massing import Mesh, Site

PLASTER = "f5efe2"
BATTEN = "514339"
PANEL = "fff8e7"
LAMP = "fff1b6"
VELOUR = "5f1422"


def ceiling(m):
    w = Face(m)
    m.section = "Acoustic panels"
    # The light troughs divide the ceiling lengthwise. Raise the side soffits
    # well clear of the seated eye line. The structural floor above the lobby
    # leaves less headroom at the rear of the house.
    for i in range(7):
        x = (i - 3) * 4.2
        for j in range(12):
            d = 17.32 + j * 3
            w.block(
                x, d, 11.351, 4.027, 2.963, 0.123, "f4ecdd" if (i + j) % 3 else "f0e9db"
            )
    for x in [-14.7, -10.5, -6.3, -2.1, 2.1, 6.3, 10.5, 14.7]:
        w.block(x, 33.77, 11.325, 0.201, 36.006, 0.133, "383938")
    for s in [-1, 1]:
        w.block(17.465 * s, 33.33, 11.277, 4.658, 35.067, 0.206, PLASTER)
        for i in range(7):
            d = 16.09 + i * 5.77
            w.block(17.421 * s, d, 10.974, 5.423, 0.227, 0.442, PANEL)
            w.block(15 * s, d, 11.068, 0.754, 0.748, 0.354, PANEL)
        w.block(15 * s, 33.287, 10.861, 0.649, 35.08, 0.887, PLASTER)
    w.block(0, 15.471, 8.387, 28.5, 0.73, 0.141, PANEL)
    w.block(0, 10.864, 8.373, 28.5, 0.29, 0.166, PANEL)
    w.block(0, 15.439, 9.794, 40.19, 0.634, 2.775, PLASTER)
    m.section = "House lights"
    for x in [-14.7, -10.5, -6.3, -2.1, 2.1, 6.3, 10.5, 14.7]:
        for j in range(20):
            for k in [-1, 1]:
                w.block(
                    x,
                    16.47 + j * 1.779 + k * 0.129,
                    11.241,
                    0.122,
                    0.122,
                    0.065,
                    LAMP,
                    sides=8,
                )
    for x in [-11, -6, -2, 2, 6, 11]:
        for d in (4.91, 8.56, 12.49):
            w.block(x, d, 3.924, 0.255, 0.255, 0.123, LAMP, sides=10)
    for sign in (-1, 1):
        for i in range(9):
            w.block(
                sign * 17.34,
                17.66 + 3.84 * i,
                3.916,
                0.205,
                0.205,
                0.136,
                LAMP,
                sides=10,
            )


def gallery(m):
    m.section = "Ivory gallery"
    w = Face(m)
    for s in [-1, 1]:
        # Plain pale surfaces and spokes behind the rounded corner of
        # the gallery, as seen from the stage in the XMU photo.
        for d in [15.79, 21.91, 27.37, 33.25, 37.15, 43.39, 48.85]:
            w.block(s * 17.35, d, 9.182, 5.16, 0.157, 0.247, "ece4d6", tilt=0)
        # Wrap the two rear curves without narrowing the upper circulation.
        for i in range(12):
            a = (i + 0.5) * pi / 24
            w.block(
                s * (12.65 + 1.51 * sin(a)),
                17.23 - 1.51 * cos(a),
                4.674,
                0.216,
                0.164,
                1.421,
                PLASTER,
                s * pi / 2 + a * s,
            )
        for d, run in [(16.87, 2.39), (34.51, 32.898)]:
            w.block(14.037 * s, d, 4.674, 0.115, run, 1.421, PLASTER)
            w.block(14.101 * s, d, 5.373, 0.33, run, 0.085, LIP)
            w.block(14.051 * s, d, 4.008, 0.21, run, 0.075, "b3ac9f")
        w.block(17.081 * s, 30.626, 3.927, 5.935, 40.62, 0.079, PLASTER)
        # Side wall returns and recessed bays, keeping all real door gaps.
        face = Face(m, 19.98 * s, 0, -s * pi / 2)
        for i in range(13):
            d = 17.81 + i * 2.81
            face.window(
                -s * d, 6.458, 1.282, 2.41, trim=False, wood="a99f93", glass="444441"
            )
        for d in DOORS:
            face.block(-s * d, -0.119, grade(d) + 3.536, 0.618, 0.169, 0.222, "225b43")
            face.block(-s * d, -0.224, grade(d) + 3.535, 0.413, 0.063, 0.051, "bce2a7")
        for d, y in [(16.92, 7.433), (19.093, 7.364), (19.121, 3.336)]:
            w.block(s * d, 33.29, y, 0.209, 34.8, 0.32, "d2c6b1")
    # Bottom side of the return, complete with tongue-and-groove panels.
    w.block(0, 12.29, 3.924, 28.04, 7.02, 0.046, PLASTER)
    for s in [-1, 1]:
        for d0, d1 in zip((16.14, 22.67, 34.37, 46.07), (20.43, 32.13, 43.83, 50.96)):
            for i in range(4):
                d = d0 + (d1 - d0) * (i + 0.5) / 4
                w.block(
                    s * 19.954, d, 1.83, 0.077, (d1 - d0) / 4 - 0.016, 3.94, "cac1ac"
                )
                w.block(
                    s * 19.931, d, 0.109, 0.124, (d1 - d0) / 4 - 0.016, 0.527, "a89a84"
                )
                w.block(s * 19.941, d, 3.491, 0.126, (d1 - d0) / 4, 0.11, "dad5c8")
        for d in DOORS:
            w.block(s * 19.846, d, grade(d) + 3.551, 0.133, 0.724, 0.32, "16412d")
            for delta in (-0.139, 0, 0.139):
                w.block(
                    s * 19.774,
                    d + delta,
                    grade(d) + 3.551,
                    0.04,
                    0.097,
                    0.147,
                    "bde5ba",
                )
    w.block(0, 15.826, 4.672, 28.36, 0.148, 1.449, PLASTER)
    w.block(0, 15.741, 5.416, 28.415, 0.313, 0.078, LIP)
    w.block(0, 15.794, 3.975, 28.362, 0.196, 0.073, "beb7a7")
    # Round plaster column jackets, distinct from the rough exterior stone.
    for d in [33.25 + (20 - i) * 0.78 for i in (7, 15, 22, 30, 37, 44, 50)]:
        for sign in (-1, 1):
            low = grade(d)
            w.block(
                sign * 15,
                d,
                (low + 3.935) * 0.5,
                0.647,
                0.647,
                3.935 - low,
                PLASTER,
                sides=20,
            )
            w.block(sign * 15, d, low + 0.129, 0.689, 0.689, 0.259, "af9f92", sides=20)
            if d > 16:
                w.block(sign * 14.94, d, 7.675, 0.553, 0.553, 6.659, PLASTER, sides=20)
    rear_loft(m)
    # Projection booth. The historic sheet marks this as non-seating space.
    booth = Face(m, 0, 7.722, pi)
    for x in (-2.784, -0.934, 0.934, 2.784):
        booth.window(
            x,
            6.995,
            1.724,
            1.216,
            cols=1,
            rows=1,
            wood="655a50",
            glass="1e201f",
            trim=False,
        )


def rear_loft(m):
    # Plaster behind the upper seats and timber risers in jn10-0/001.
    w = Face(m)
    w.block(0, 7.669, 6.522, 8.749, 0.092, 3.47, "f3ebdc")
    for s in (-1, 1):
        w.block(s * 4.37, 4.934, 6.69, 0.058, 5.435, 3.23, PLASTER)
        w.block(s * 10.91, 3.68, 6.71, 12.797, 0.184, 3.278, PANEL)
        w.block(s * 12.29, 3.827, 6.962, 1.651, 0.115, 2.104, "7e3527")
        w.block(s * 12.29, 3.905, 7.119, 1.377, 0.074, 1.604, "8b473a")
        # Recesses and overhead lights.
        for d in (5.14, 7.51, 9.88, 12.25):
            w.block(s * 10.935, d, 8.36, 12.96, 2.353, 0.085, "ede9dd")
        for x in (6.148, 9.912, 13.668):
            w.block(s * x, 10.2, 8.369, 0.201, 11.092, 0.221, "e9e0cf")
    w.block(0, 11.679, 8.371, 8.935, 8.106, 0.073, "f3f2e7")
    # The 2016 completion photo shows a yellow panel below the rail,
    # two round columns framing the windows and a white beam above them.
    # Keep the column feet behind the last seats of the central bank.
    for s in (-1, 1):
        w.block(4.24 * s, 7.57, 6.85, 0.54, 0.54, 2.95, "fcf9f2", sides=24)
        w.block(4.24 * s, 7.57, 8.08, 0.61, 0.61, 0.19, "f3efe9", sides=24)
        w.block(11.02 * s, 3.851, 7.027, 0.901, 0.116, 1.898, "9b4330")
    w.block(0, 7.703, 7.97, 8.836, 0.442, 0.49, "f9f4ee")
    w.block(0, 7.826, 5.914, 8.462, 0.038, 0.994, "f8df69")
    # Painted rail to the side of the glass as seen from the bank.
    for i in range(25):
        w.block(-4.14 + i * 0.345, 7.86, 5.896, 0.037, 0.039, 1.108, "7d6531")
    w.block(0, 7.864, 6.449, 8.58, 0.09, 0.056, "522819")
    m.section = "House lights"
    for x in (-14, -10, -6, 0, 6, 10, 14):
        for d in [5.911, 8.81, 11.642, 14.026]:
            if x or d > 7.8:
                w.block(x, d, 8.292, 0.188, 0.188, 0.091, "fffbdd", sides=8)
    m.section = "Maple boards"
    front, pitch, rise, count = UPPER
    for j in range(count):
        d = front - pitch * j
        y = BALCONY + j * rise
        for k in range(4):
            w.block(
                0,
                d + (k - 1.5) * pitch / 4,
                y + 0.004,
                33.557,
                pitch / 4 - 0.003,
                0.006,
                ("ad8667", "b99172", "a47c5e", "b68d70")[(k + j) % 4],
            )
        if j:
            w.block(
                0, d + pitch / 2 + 0.009, y - rise / 2, 33.574, 0.021, rise, "5f3326"
            )
            w.block(0, d + pitch / 2 + 0.014, y - 0.002, 33.58, 0.044, 0.028, "bf8757")
            for s in (-1, 1):
                for x in (5.15, 12.8):
                    w.block(
                        x * s,
                        d + pitch / 2 + 0.025,
                        y - rise / 2,
                        0.264,
                        0.011,
                        0.064,
                        "e2c275",
                    )
    m.section = "Ivory gallery"


def stage(m):
    w = Face(m)
    m.section = "Stage blackout"
    w.block(0, 60.457, 4.71, 27.745, 0.135, 9.93, "110e16")
    # XMU, March 2016. The movable LED panel is 9 m wide and 5 m high.
    # The lateral boards are an estimate. No event slides in the empty hall.
    w.block(0, 60.279, 3.23, 9.26, 0.127, 5.26, "090b0e")
    w.block(0, 60.178, 3.23, 9, 0.09, 5, "343b45")
    for side in (-1, 1):
        w.block(8.08 * side, 59.93, 4.26, 3.73, 0.18, 1.96, "0b0b0f", side * 0.19)
        w.block(8.056 * side, 59.809, 4.26, 3.54, 0.082, 1.77, "313945", side * 0.19)
    for i in range(3):
        w.block(
            0,
            58.422 + i * 0.657,
            STAGE + (i + 1) * 0.171 - 0.021,
            20.321,
            0.041,
            0.044,
            "855f4c",
        )
    w.block(0, 57.093, 9.813, 27.715, 7.604, 0.167, "241d21")
    m.section = "Proscenium finish"
    w.block(0, 53.469, 9.657, 28.648, 0.412, 3.944, PLASTER)
    w.block(0, 53.493, 7.681, 22.693, 0.255, 0.213, "c3b59f")
    for s in (-1, 1):
        w.block(s * 13.398, 53.315, 3.647, 1.185, 0.551, 8.425, PLASTER)
        w.block(s * 10.979, 58.944, 4.291, 0.167, 3.124, 9.274, "221d1b")
        w.block(s * 13.969, 56.912, 4.712, 0.118, 7.864, 9.939, "31252b")
        for i in range(7):
            w.block(
                s * 10,
                51.086 + i * 0.28,
                -1.4 + (i + 1) * 1.15 / 7 - 0.017,
                2.236,
                0.052,
                0.032,
                "d0ae78",
            )
    m.section = "Maple boards"
    for i in range(24):
        for j in range(-7, 8):
            w.block(
                j * 1.844,
                53.21 + 0.31 * i,
                STAGE + 0.012,
                1.843,
                0.305,
                0.021,
                ("b98251", "bd8355", "b7784d", "b27448")[(i + 3 * j) % 4],
            )
    w.block(0, 52.971, STAGE - 0.52, 17.702, 0.159, 1.049, "77402a")
    w.block(0, 52.896, STAGE - 0.064, 17.751, 0.071, 0.134, "b47f46")
    m.section = "Velvet"
    for s in (-1, 1):
        for i in range(13):
            w.block(
                s * (10.975 + i * 0.148),
                53.124 + 0.055 * sin(i * pi / 2),
                3.718,
                0.224,
                0.258,
                7.934,
                ["861f2c", "63212a", "521522", "77202b"][i % 4],
                sides=8,
            )
        for dy in (55.48, 57.205, 59.095):
            w.block(s * 11.712, dy, 3.642, 2.209, 0.259, 7.81, VELOUR)
    for i in range(-40, 41):
        w.block(
            i * 0.267,
            53.179 + 0.055 * cos(i * 0.7),
            7.317,
            0.315,
            0.285,
            0.693 + 0.137 * cos(i * 0.49),
            ["67232d", "771f31", "6a1927"][i % 3],
            sides=8,
        )
    m.section = "Spot housings"
    w.block(0, 53.836, 6.975, 21.262, 0.104, 0.169, "262323")
    for i in range(-6, 7):
        w.block(
            i * 1.606,
            53.814,
            6.813,
            0.364,
            0.381,
            0.518,
            "262224",
            sides=10,
            tilt=0.485,
        )
    # Paired lamp bars return behind the valance, over the stage deck.
    for d in (55.913, 58.246):
        w.block(0, d, 7.981, 21.082, 0.254, 0.213, "201d20")
        for i in range(-5, 6):
            w.block(
                i * 1.822,
                d,
                7.632,
                0.436,
                0.415,
                0.539,
                "231f25",
                sides=12,
                tilt=-0.389,
            )
    m.section = "House lights"
    for i in range(-6, 7):
        w.block(
            i * 1.606,
            53.694,
            6.577,
            0.262,
            0.274,
            0.036,
            "fff2d7",
            sides=10,
            tilt=0.485,
        )


def gallery_benches(m):
    # XMU photo jn10-0/001: continuous slats on frames shared by neighbours,
    # in contrast to the individually numbered chairs downstairs.
    w = Face(m)
    m.section = "Gallery benches"
    for x, d, h, count, pitch, upper in m.extra["banks"]:
        if not upper:
            continue
        width = count * pitch - 0.035
        for i in range(5):
            w.block(
                x,
                d - 0.142 + i * 0.084,
                h + 0.45,
                width,
                0.076,
                0.033,
                ("9d5b36", "713725", "8b482c")[i % 3],
            )
        for i in range(4):
            w.block(
                x,
                d - 0.194 - i * 0.013,
                h + 0.554 + 0.108 * i,
                width,
                0.031,
                0.074,
                ("6d2e19", "934831")[i % 2],
                tilt=0.117,
            )
        sections = max(1, (count + 2) // 3)
        for j in range(sections + 1):
            u = x + (width - 0.136) * (j / sections - 0.5)
            w.block(u, d + 0.164, h + 0.21, 0.049, 0.046, 0.424, "5f2e1e")
            w.block(u, d - 0.17, h + 0.226, 0.049, 0.05, 0.454, "532319")
            w.block(u, d - 0.232, h + 0.664, 0.049, 0.05, 0.515, "6a2c17", tilt=0.117)
            w.block(u, d + 0.012, h + 0.401, 0.051, 0.438, 0.066, "692f20")
            w.block(u, d + 0.005, h + 0.118, 0.04, 0.351, 0.043, "612818")


def chair():
    # Origin on the floor between the feet. +Y faces the stage.
    study = Site("seat", "Walnut", [])
    w = Face(study)
    for side in (-1, 1):
        w.block(0.193 * side, 0.016, 0.215, 0.034, 0.283, 0.434, "44241b")
        w.block(0.195 * side, -0.019, 0.517, 0.037, 0.067, 0.288, "633221")
        w.block(0.193 * side, -0.009, 0.646, 0.052, 0.387, 0.047, "87412a")
        w.block(0.192 * side, -0.196, 0.622, 0.037, 0.051, 0.534, "642e20", tilt=0.114)
    w.block(0, 0.027, 0.428, 0.354, 0.397, 0.049, "814532")
    w.block(0, -0.179, 0.49, 0.373, 0.049, 0.053, "532818")
    for i in range(-3, 4):
        w.block(
            0.047 * i,
            -0.2,
            0.671,
            0.024,
            0.025,
            0.347,
            "68311f" if i % 2 else "783d24",
            tilt=0.114,
        )
    w.block(0, -0.226, 0.867, 0.413, 0.055, 0.082, "70301e")
    w.block(0, -0.228, 0.911, 0.358, 0.055, 0.015, "8f5236")
    return study.layers[study.section]


def place_seats(m, collection, mats):
    import bpy

    # One linked mesh per bank length. Retain bank identifiers for the
    # projection review, and use one chair + transforms in the web asset.
    meshes = {}
    source = chair()
    for i, (x, d, h, n, pitch, upper) in enumerate(m.extra["banks"]):
        if upper:
            continue
        name = f"Stalls {i + 1:03}"
        key = (n, pitch)
        if key not in meshes:
            bank = Mesh()
            for k in range(n):
                offset = len(bank.points)
                dx = (k - (n - 1) / 2) * pitch
                bank.points.extend([(x0 + dx, d0, h0) for x0, d0, h0 in source.points])
                bank.colors.extend(source.colors)
                bank.faces.extend(
                    tuple(j + offset for j in face) for face in source.faces
                )
                bank.count += 1
            obj = bank.build(collection, name, mats, False)
            meshes[key] = obj.data
        else:
            obj = bpy.data.objects.new(name, meshes[key])
            collection.objects.link(obj)
        obj["seats"] = n
        obj.location = (x, d, h)
    return source


def finish(m):
    ceiling(m)
    gallery(m)
    gallery_benches(m)
    stage(m)
