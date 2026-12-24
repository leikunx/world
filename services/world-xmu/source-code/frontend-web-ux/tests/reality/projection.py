"""Recover the archived official map's selector regions, never physical footprints."""

from math import cos, dist, hypot, pi, sin, sqrt


def displacement(lon, lat):
    # The 2026-12-21 map calibration uses an iterative GCJ-02 inverse.
    x, y = lon - 105, lat - 35
    wave = 20 * sin(6 * x * pi) + 20 * sin(2 * x * pi)
    north = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * sqrt(abs(x))
    east = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * sqrt(abs(x))
    north += (
        (
            wave
            + 20 * sin(y * pi)
            + 40 * sin(y * pi / 3)
            + 160 * sin(y * pi / 12)
            + 320 * sin(y * pi / 30)
        )
        * 2
        / 3
    )
    east += (
        (
            wave
            + 20 * sin(x * pi)
            + 40 * sin(x * pi / 3)
            + 150 * sin(x * pi / 12)
            + 300 * sin(x * pi / 30)
        )
        * 2
        / 3
    )
    a, e = 6378245, 0.006693421622965943
    rad = lat * pi / 180
    t = 1 - e * sin(rad) ** 2
    return east * 180 / (a / sqrt(t) * cos(rad) * pi), north * 180 / (
        a * (1 - e) / (t * sqrt(t)) * pi
    )


def project(point, offset):
    lon, lat = x, y = point
    for _ in range(4):
        dx, dy = displacement(x, y)
        x, y = lon - dx, lat - dy
    return (x - 118.100) * 101390 + offset[0], (24.437 - y) * 110760 + offset[1]


def distance_to_area(position, ring):
    x, y = position
    best = float("inf")
    inside = False
    for (a, b), (u, v) in zip(ring, ring[1:] + ring[:1]):
        dx, dy = u - a, v - b
        if dx == dy == 0:
            continue
        t = max(0, min(1, ((x - a) * dx + (y - b) * dy) / (dx**2 + dy**2)))
        best = min(best, hypot(x - a - t * dx, y - b - t * dy))
        if (b > y) != (v > y) and x < a + (y - b) * dx / dy:
            inside = not inside
    return 0.0 if inside else best


def position_error(test, pin, boundaries, offset):
    x, _, z = pin["position"]
    if test["区域"] == "点位":
        return dist([x, z], test["中心"])
    area = boundaries[test["记录"]]
    if "b" + str(area["id"]) != test["键"].split("-")[0]:
        raise ValueError("Wrong region for " + test["键"])
    ring = [project(p, offset) for p in area["points"]]
    center = [(max(d) + min(d)) / 2 for d in zip(*ring)]
    if dist(center, test["中心"]) > 0.01:
        raise ValueError("Map registration drift at " + test["键"])
    return distance_to_area((x, z), ring)
