"""Compare mapped parcel boundaries with raw and simplified roads, without snapping."""

import json
import math
from fractions import Fraction

from survey_osm import ORIGIN, SCALE, SURVEY, Snapshot, check, read

UNIT = 10**7
# Read the service lane and southeast arm outwards from their junction.
CASES = [
    (183695166, 1351096084, 1941112403),
    (911412181, 566037205, 8462689491),
    (1585404114, 1585404118, 14423213579),
    (308027980, 1080160243, 1408154339),
    (127162237, 1080160243, 1408154339),
]


def integer_point(lonlat):
    # The checked-in WGS84 snapshot has at most seven decimal places.
    return tuple((round(v * UNIT) - round(o * UNIT)) * k
                 for v, o, k in zip(lonlat, ORIGIN, SCALE))


def orientation(a, b, p):
    return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])


def strict_parameter(a, b, p, q):
    """Parameter on AB. Exclude touches, shared endpoints and overlap."""
    first, last = orientation(p, q, a), orientation(p, q, b)
    if first * last >= 0 or orientation(a, b, p) * orientation(a, b, q) >= 0:
        return None
    return Fraction(first, first - last)


def hits(line, ring, ids):
    check("parcel closure", ring[0], ring[-1])
    check("parcel IDs", len(ring), len(ids))
    rows = []
    at = 0.0
    for a, b in zip(line, line[1:]):
        length = math.dist(a, b) / UNIT
        for i, (p, q) in enumerate(zip(ring, ring[1:])):
            t = strict_parameter(a, b, p, q)
            if t is None:
                continue
            point = [(x + (y - x) * t) / UNIT for x, y in zip(a, b)]
            rows.append((at + length * float(t), {
                "edge": [ids[i], ids[i + 1]],
                "xz": [round(float(v), 2) for v in point],
            }))
        at += length
    rows.sort(key=lambda r: r[0])
    return [{"alongM": round(d, 3), **row} for d, row in rows]


def compare(snapshot, way, parcel, start):
    road, ids = snapshot.ways[way], snapshot.ways[parcel]
    if start not in (road[0], road[-1]):
        raise ValueError(f"w{way}: expected an end node for stationing")
    direction = 1 if road[0] == start else -1
    road = road[::direction]
    pts = snapshot.roads[way][2][::direction]
    def project(n):
        return integer_point(snapshot.lonlat[n])

    raw = [project(n) for n in road]
    front = [tuple(round(v * UNIT) for v in point) for point in pts]
    ring = [project(n) for n in ids]
    # Counterfactual control: apply the road table's 0.1 m rounding to the parcel too.
    def tenth(point):
        return tuple(round(value, -6) for value in point)

    check(f"w{way} start", front[0], tenth(raw[0]))
    parcel_edges = {frozenset((a, b)) for a, b in zip(ids, ids[1:])}
    shared = [(a, b) for a, b in zip(road, road[1:]) if frozenset((a, b)) in parcel_edges]
    return {
        "way": way, "parcel": parcel, "fromNode": start,
        "sharedIds": [n for n in road if n in ids],
        "sharedSegments": len(shared),
        "sharedLengthM": round(sum(math.dist(project(a), project(b)) for a, b in shared) / UNIT, 2),
        "rawHits": hits(raw, ring, ids),
        "frontHits": hits(front, ring, ids),
        "roundedHits": hits(front, [tenth(p) for p in ring], ids),
    }


def inspect(data):
    check("version", data["version"], "1.1.0")
    source = Snapshot(data["source"])
    actual = [compare(source, *case) for case in CASES]
    check("parcel contacts", data["parcelContacts"], actual)
    return [{
        "way": item["way"], "parcel": item["parcel"],
        "raw": len(item["rawHits"]), "front": len(item["frontHits"]),
        "rounded": len(item["roundedHits"]), "shared": item["sharedSegments"],
    } for item in actual]


if __name__ == "__main__":
    print(json.dumps(inspect(read(SURVEY / "streets.json"))))
