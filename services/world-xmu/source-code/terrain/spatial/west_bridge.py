"""Verify the original West Village bridge, stair directions and grade separation."""

import json
import math

from parcel_contacts import strict_parameter
from survey_osm import SURVEY, UNIT, Snapshot, check, integer_point, read

BRIDGE = 300926349
FIELD = {"surveyed": False, "horizontalErrorM": None, "verticalErrorM": None,
         "deckElevationM": None, "clearanceM": None, "stairDimensions": None}


def intersection(a, b, line):
    rows = []
    for i, (p, q) in enumerate(zip(line, line[1:])):
        t = strict_parameter(a, b, p, q)
        if t is not None:
            point = [float((x + (y - x) * t) / UNIT) for x, y in zip(a, b)]
            rows.append((i, point))
    return rows


def rounded(pair):
    return [round(x, 4) for x in pair]


def inventory(source):
    # Retain raw order. The six points do not encode four separate straight arms.
    ids = source.ways[BRIDGE]
    tags = source.tags["way"]
    check("main span", tags[BRIDGE], {"bridge": "yes", "layer": "1", "highway": "footway"})
    check("six distinct vertices", (len(ids), len(set(ids))), (6, 6))
    width, layer, points = source.roads[BRIDGE]
    check("bridge layer", layer, 1)
    check("bridge vertices", len(points), len(ids))
    refs = {}

    def record(way):
        nodes = source.ways[way]
        line = source.roads[way][2]
        check(f"w{way} vertex count", len(line), len(nodes))
        for n, p in zip(nodes, line):
            check(f"n{n} game XZ", p, [round(x, 1) for x in source.xz[n]])
            refs[n] = {"node": n, "lonLat": source.lonlat[n], "gameXZ": p,
                       "offsetM": round(math.dist(source.xz[n], p), 5)}

    record(BRIDGE)
    stairs = []
    for way, nodes in source.ways.items():
        if tags[way].get("highway") != "steps" or set(ids).isdisjoint(nodes):
            continue
        direction = tags[way].get("incline")
        if direction not in ("up", "down") or len(nodes) != 2:
            raise ValueError(f"w{way}: check stair direction and endpoints")
        low, high = nodes if direction == "up" else reversed(nodes)
        check(f"w{way} upper endpoint", (low in ids, high in ids), (False, True))
        record(way)
        connected = sorted(w for w, ns in source.ways.items()
                           if w != way and low in ns and "highway" in tags[w])
        if not connected:
            raise ValueError(f"w{way}: no street connection")
        stairs.append({"way": way, "rawNodes": nodes, "rawTags": tags[way],
                       "low": low, "high": high, "streetWays": connected,
                       "gameLayer": source.roads[way][1],
                       "rawPlanM": round(math.dist(source.xz[low], source.xz[high]), 4)})
    stairs.sort(key=lambda row: row["way"])
    check("four tips", sorted(row["high"] for row in stairs), sorted(ids[:2] + ids[4:]))

    # Search every tagged highway, including segments without a nearby vertex.
    raw = {n: integer_point(pair) for n, pair in source.lonlat.items()}
    a, b = (raw[n] for n in ids[2:4])
    def game(way):
        return [tuple(round(x * UNIT) for x in p) for p in source.roads[way][2]]

    u, v = game(BRIDGE)[2:4]
    below = []
    for way, nodes in source.ways.items():
        if "highway" not in tags[way] or way == BRIDGE:
            continue
        crosses = intersection(a, b, [raw[n] for n in nodes])
        if not crosses:
            continue
        check(f"w{way} shared node", set(ids).isdisjoint(nodes), True)
        check(f"w{way} raw crossings", len(crosses), 1)
        check(f"w{way} game layer", source.roads[way][1], 0)
        hits = intersection(u, v, game(way))
        check(f"w{way} game crossings", len(hits), 1)
        i, p = crosses[0]
        j, q = hits[0]
        below.append({"way": way, "rawSegment": nodes[i:i+2], "rawLayer": tags[way].get("layer"),
                      "projectedXZ": rounded(p), "gameSegmentIndex": j, "gameLayer": 0,
                      "gameXZ": rounded(q), "offsetM": round(math.dist(p, q), 5)})
    below.sort(key=lambda row: row["projectedXZ"][0])
    check("two street crossings", [r["way"] for r in below], [551716657, 436816941])
    return {
        "bridge": {"way": BRIDGE, "rawNodes": ids, "rawTags": tags[BRIDGE],
                   "gameWidthM": width, "gameLayer": layer,
                   "rawPlanM": round(sum(math.dist(source.xz[m], source.xz[n])
                                         for m, n in zip(ids, ids[1:])), 4)},
        "vertices": list(refs.values()), "stairs": stairs, "below": below,
    }


def verify(data):
    streets = read(SURVEY / "streets.json")
    check("version", data["version"], "1.0.0")
    check("source", data["source"], streets["source"])
    check("frame", data["frame"], streets["projection"]["id"])
    check("survey status", data["field"]["surveyed"] is False, True)
    check("unknown field measurements", data["field"], FIELD)
    source = Snapshot(data["source"])
    result = inventory(source)
    check("fields", set(data), {"version", "frame", "source", "field", *result})
    for key, value in result.items():
        check(key, data[key], value)
    anchors = {r["node"]: r for r in streets["anchors"]}
    for row in result["stairs"]:
        check("neighboring streets", sorted(row["streetWays"] + [row["way"]]),
              anchors[row["low"]]["roads"])
    return {"bridge": BRIDGE, "vertices": len(result["vertices"]), "stairs": len(result["stairs"]),
            "separateCrossings": len(result["below"]),
            "maxVertexOffsetM": max(row["offsetM"] for row in result["vertices"])}


if __name__ == "__main__":
    print(json.dumps(verify(read(SURVEY / "west-bridge.json"))))
