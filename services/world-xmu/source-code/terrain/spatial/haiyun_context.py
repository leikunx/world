"""Audit the Haiyun map context. Do not infer any walkable surface from it."""

import json
import math

from survey_osm import ROOT, SURVEY, Snapshot, check, line_distance, read

SITE, HOUSING = 1587334089, 1587334090
TRACK, SOCCER, BASKETBALL, NEIGHBOUR = 20294581, 1486219855, 1486219856, 1486219857
APPROACH, EDGE, JOIN = 479151598, 479151597, 4723005357


def cross(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def locate(point, ring):
    """Closed ring. +1 inside, 0 on edge, -1 outside. Use integer input for raw nodes."""
    if len(ring) < 4 or ring[0] != ring[-1]:
        raise ValueError("expected a closed ring")
    x, y = point
    winding = 0
    for a, b in zip(ring, ring[1:]):
        side = cross(a, b, point)
        if (side == 0 and min(a[0], b[0]) <= x <= max(a[0], b[0])
                and min(a[1], b[1]) <= y <= max(a[1], b[1])):
            return 0
        if a[1] <= y < b[1] and side > 0:
            winding += 1
        elif b[1] <= y < a[1] and side < 0:
            winding -= 1
    return 1 if winding else -1


def track_rings(snapshot):
    # This inventory contains one outer and one inner way per track.
    rings = {}
    for rel, labels in sorted(snapshot.tags["relation"].items()):
        if labels.get("leisure") != "track":
            continue
        members = snapshot.relations[rel]
        check(f"r{rel} roles", sorted((k, role) for k, _, role in members),
              [("way", "inner"), ("way", "outer")])
        pair = {role: way for _, way, role in members}
        for w in pair.values():
            ids = snapshot.ways[w]
            check(f"w{w} closure", ids[-1], ids[0])
        rings[rel] = pair
    return rings


def site_inventory(snapshot):
    rings = track_rings(snapshot)
    check("other track ways", [w for w, t in snapshot.tags["way"].items()
                               if t.get("leisure") == "track"], [])
    check("site", snapshot.tags["way"][SITE]["leisure"], "sports_centre")
    check("housing", snapshot.tags["way"][HOUSING]["landuse"], "residential")
    check("football", snapshot.tags["way"][SOCCER]["sport"], "soccer")
    check("basketball", snapshot.tags["way"][BASKETBALL]["sport"], "basketball")
    check("other pitch", snapshot.tags["way"][NEIGHBOUR].get("sport"), None)

    def e7(n):
        return tuple(round(v * 10**7) for v in snapshot.lonlat[n])

    def coordinates(way):
        return [snapshot.xz[n] for n in snapshot.ways[way]]

    boundary = [e7(n) for n in snapshot.ways[SITE]]
    summary = []
    for rel, pair in rings.items():
        ids = snapshot.ways[pair["outer"]][:-1]
        sides = [locate(e7(n), boundary) for n in ids]
        summary.append({
            "relation": rel, **pair, "outerNodes": len(ids),
            "inside": sides.count(1), "onBoundary": sides.count(0),
        })
    check("matching tracks", [t["relation"] for t in summary if t["inside"]], [TRACK])
    outer, inner = rings[TRACK]["outer"], rings[TRACK]["inner"]
    outside = [
        {"node": n, "offsetM": round(line_distance(snapshot.xz[n], coordinates(SITE)), 4)}
        for n in snapshot.ways[outer][:-1] if locate(e7(n), boundary) == -1
    ]
    check("ring membership", all(locate(e7(n), boundary) == 1
                                 for n in snapshot.ways[inner][:-1]), True)

    def common(a, b):
        left, right = set(snapshot.ways[a]), set(snapshot.ways[b])
        return {
            "ways": [a, b], "sharedNodeIds": len(left & right),
            "equalCoordinates": len({e7(n) for n in left} & {e7(n) for n in right}),
        }

    rec = read(ROOT / "data/osm/recreation.json")["track"][f"r{TRACK}"]
    for role, w in rings[TRACK].items():
        projected = [[round(x, 1), round(z, 1)] for x, z in coordinates(w)[:-1]]
        check(f"w{w} game ring", rec[role], [projected])

    return {
        "sportsCentre": SITE, "housing": HOUSING, "tracks": summary,
        "selectedRelation": TRACK, "outerOutside": outside,
        "innerInside": len(snapshot.ways[inner]) - 1,
        "coincidences": [common(SOCCER, inner), common(BASKETBALL, NEIGHBOUR)],
    }


def roads(snapshot):
    full = {i: line for i, _, _, line in read(ROOT / "data/osm/siming.json")["roads"]}
    check("shared node", set(snapshot.ways[APPROACH]) & set(snapshot.ways[EDGE]), {JOIN})
    position = snapshot.xz[JOIN]
    projected = [round(x, 1) for x in position]
    items = []
    for w in (APPROACH, EDGE):
        ids = snapshot.ways[w]
        raw = [snapshot.xz[n] for n in ids]
        check(f"w{w} full projection", full[w], [[round(x, 1), round(z, 1)] for x, z in raw])
        check(f"w{w} full join", full[w][ids.index(JOIN)], projected)
        line = snapshot.roads[w][2]
        cuts = [p for p in line if p[0] == 1310]
        check(f"w{w} east cut", len(cuts), 1)
        z_cross = [a[1] + (1310 - a[0]) * (b[1] - a[1]) / (b[0] - a[0])
                   for a, b in zip(raw, raw[1:]) if (a[0] - 1310) * (b[0] - 1310) < 0]
        check(f"w{w} cut Z", [round(z, 1) for z in z_cross], [cuts[0][1]])
        items.append({
            "way": w, "rawNodes": ids, "gameCutXZ": cuts[0],
            "projectedCutZ": round(z_cross[0], 3),
            "joinToCutM": round(math.dist(position, cuts[0]), 2),
        })
    # Equal cut X, disjoint Z intervals. The nearest pair is the pair of cut endpoints.
    lo = min(p[1] for p in snapshot.roads[APPROACH][2])
    hi = max(p[1] for p in snapshot.roads[EDGE][2])
    check("ordered extents", [lo, hi], [item["gameCutXZ"][1] for item in items])
    if lo <= hi:
        raise ValueError("overlapping Z ranges")
    return {
        "node": JOIN, "lonLat": snapshot.lonlat[JOIN],
        "projectedXZ": [round(v, 3) for v in position], "fullXZ": projected,
        "ways": items, "gameGapM": lo - hi,
    }


def place(code):
    path, = (ROOT / "test/dataset").glob(f"{code}-*/地点.json")
    return read(path)


def signed_distance(point, line):
    """Only sign the finite-segment distance when every segment agrees on the side."""
    sides = [cross(a, b, point) for a, b in zip(line, line[1:])]
    if not sides or not (all(s > 0 for s in sides) or all(s < 0 for s in sides)):
        raise ValueError("ambiguous side of approach")
    return math.copysign(line_distance(point, line), sides[0])


def compare_approaches(snapshot, rejected_south_walk):
    edge = set(snapshot.ways[EDGE])
    incident = {
        w: sorted(edge.intersection(ids)) for w, ids in snapshot.ways.items()
        if w != EDGE and "highway" in snapshot.tags["way"][w] and not edge.isdisjoint(ids)
    }
    other, second = 1499069542, 4723005352
    check("roads at edge", incident, {APPROACH: [JOIN], other: [second]})
    folder, = (ROOT / "test/dataset").glob("306-*")
    context = read(folder / "04-周边环境/相邻地点.json")
    wings, = [r["值"] for r in context["可见环境"] if r["属性"] == "关联住宅及围墙"]
    check("wing IDs", [w["id"] for w in wings], ["S09A", "S09B"])
    dorm, hall = place("306"), place("099")
    marks = {w["id"]: [w["x"], w["z"]] for w in wings}
    marks.update(dormWalk=dorm["目录入口"][0]["步行入口"], hallLabel=hall["位置"][::2],
                 hallWalk=hall["目录入口"][0]["步行入口"], rejectedSouthWalk=rejected_south_walk)
    approaches = []
    for way, end in ((APPROACH, JOIN), (other, second)):
        ids = snapshot.ways[way]
        # Stop at the junction. The second way continues beyond the road by the track.
        toward = ids[:ids.index(end) + 1]
        line = [snapshot.xz[n] for n in toward]
        distances = [signed_distance(p, line) for p in marks.values()]
        approaches.append({
            "way": way, "join": end, "towardEdge": toward,
            "signedDistanceM": [round(d, 2) for d in distances],
        })
    return {
        "rejectedSouthWalkXZ": rejected_south_walk, "marks": list(marks), "approaches": approaches,
        "joinGapM": round(math.dist(snapshot.xz[JOIN], snapshot.xz[second]), 2),
    }


def transverse_range(a, b, points):
    """Signed offset from the infinite oriented line. Positive is right in SIM-1."""
    length = math.dist(a, b)
    if not length or not points:
        raise ValueError("missing comparison axis or shape")
    values = [cross(a, b, p) / length for p in points]
    return min(values), max(values)


def aerial_comparison(snapshot):
    # Axis directions are the reversed segments of an existing map way.
    # No aerial camera pose, horizon or position is estimated.
    index = read(ROOT / "not-code/思明坡梯实景/海韵来源.json")
    film, = [item for item in index["来源"] if item["编号"] == "A1"]
    check("aerial sites", film["地点"], ["321", "319"])
    frames = [3.246, 11.513, 21.813, 22.946]
    excluded = 23.513
    available = {r["画面秒"] for r in film["时点"]}
    check("aerial frame times", set(frames + [excluded]).issubset(available), True)
    outer = track_rings(snapshot)[TRACK]["outer"]
    toward = snapshot.ways[APPROACH][::-1]
    check("reverse origin", toward[0], JOIN)
    rows = []
    for first, last in zip(toward, toward[1:]):
        def extent(way):
            return transverse_range(snapshot.xz[first], snapshot.xz[last],
                                    [snapshot.xz[n] for n in snapshot.ways[way]])

        left = extent(BASKETBALL)[0]
        rows.append({
            "towardHousing": [first, last],
            "courtMinusInfieldM": round(left - extent(SOCCER)[1], 3),
            "courtMinusOuterM": round(left - extent(outer)[1], 3),
        })
    return {
        "sourceId": film["编号"], "page": film["原页"], "published": film["发布日期"],
        "frameSeconds": frames, "excludedPlazaSeconds": excluded,
        "cameraPose": None, "grade": "D", "axisWay": APPROACH,
        "basketball": BASKETBALL, "infield": SOCCER, "outer": outer, "directions": rows,
    }


def check_places(snapshot, inventory):
    match, = [item for item in inventory["tracks"] if item["relation"] == TRACK]
    areas = [HOUSING, SITE, match["outer"], match["inner"], SOCCER, BASKETBALL, NEIGHBOUR]
    polygons = {w: [snapshot.xz[n] for n in snapshot.ways[w]] for w in areas}
    expected = {
        "099": ([HOUSING], [HOUSING]),
        "306": ([HOUSING], [HOUSING]),
        "319": ([SITE, BASKETBALL], [SITE, BASKETBALL]),
        "320": ([SITE, NEIGHBOUR], [SITE, NEIGHBOUR]),
        "321": ([SITE, match["outer"], match["inner"], SOCCER], [SITE, match["outer"]]),
    }
    for code, (label, walk) in expected.items():
        record = place(code)
        check("place", record["编号"], code)
        points = [(record["位置"][::2], label)]
        points += [(p["步行入口"], walk) for p in record["目录入口"]]
        if len(points) < 2:
            raise ValueError(f"{code}: missing walk target")
        for point, wanted in points:
            check(f"{code} containment", [w for w, ring in polygons.items()
                                         if locate(point, ring) == 1], wanted)


def verify(data):
    snapshot = Snapshot(data["source"])
    check("map reference", (data["version"], data["frame"], data["role"]),
          ("1.2.0", "SIM-1", "mapReference"))
    check("unmeasured", data["field"], {
        "surveyed": False, "footOfRamp": None, "footOfStairs": None,
        "platformElevationM": None, "totalRisers": None,
        "horizontalErrorM": None, "verticalErrorM": None,
    })
    inventory = site_inventory(snapshot)
    check("sports inventory", data["inventory"], inventory)
    check("road layers", data["junction"], roads(snapshot))
    check("approach sides", data["sideCheck"], compare_approaches(snapshot, [1271, -435.09]))
    check("aerial comparison", data["aerialCheck"], aerial_comparison(snapshot))
    check_places(snapshot, inventory)
    return {
        "relation": TRACK, "tracks": len(inventory["tracks"]),
        "comparedOuterNodes": sum(r["outerNodes"] for r in inventory["tracks"]),
        "gameGapM": data["junction"]["gameGapM"],
    }


if __name__ == "__main__":
    print(json.dumps(verify(read(SURVEY / "haiyun-context.json"))))
