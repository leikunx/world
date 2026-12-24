"""Clip the OSM API /map.json response to the walking model, using Python 3.

Run on the workstation only. Retain the source way ID and version and the
vertices in their original order. Omit personal information and unused tags.
"""
from itertools import groupby
import json
import math
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parents[2] / "data" / "survey"
X0, Z0, X1, Z1 = -960, -1060, 990, 1020
C, S = math.cos(.122), math.sin(.122)
CROP = [(0, X0, 1), (0, X1, -1), (1, Z0, 1), (1, Z1, -1)]


def local(node):
    x = (node["lon"] - 112.9649) * 98240
    z = (28.12185 - node["lat"]) * 110820
    return (x * C + z * S, z * C - x * S)


def edge(a, b, axis, line):
    t = (line - a[axis]) / (b[axis] - a[axis])
    return tuple(x + t * (y - x) for x, y in zip(a, b))


def clip_polygon(points):
    pts = points[:-1]
    for axis, line, sign in CROP:
        clipped = []
        for i, q in enumerate(pts):
            p = pts[i - 1]
            outside = lambda pt: (pt[axis] - line) * sign < 0
            if outside(p) != outside(q):
                clipped.append(edge(p, q, axis, line))
            if not outside(q):
                clipped.append(q)
        pts = clipped
    return pts


def clip_line(points):
    segments = []
    for a, b in zip(points, points[1:]):
        for axis, line, sign in CROP:
            left = (a[axis] - line) * sign < 0
            right = (b[axis] - line) * sign < 0
            if left and right:
                break
            if left:
                a = edge(a, b, axis, line)
            if right:
                b = edge(a, b, axis, line)
        else:
            if not segments or segments[-1][-1] != a:
                segments.append([a])
            segments[-1].append(b)
    return segments


def flat(points):
    pairs = [(round(10 * x), round(10 * z)) for x, z in points]
    return [value for point, _ in groupby(pairs) for value in point]


def lot(t):
    if "building" in t:
        return "building"
    if t.get("natural") == "water":
        return "water"
    if t.get("leisure") or t.get("natural") in ("scrub", "wood"):
        return "park"
    if t.get("landuse") in ("residential", "industrial", "commercial", "retail"):
        return t["landuse"]
    if t.get("landuse") in ("forest", "recreation_ground"):
        return "park"
    if t.get("amenity") in ("school", "kindergarten", "parking", "library"):
        return t["amenity"]


def extract(data):
    nodes = {o["id"]: local(o) for o in data if o["type"] == "node"}
    old = set(json.loads((HERE / "grounds.json").read_text())["ways"])
    roads, areas = [], []
    for way in data:
        if way["type"] != "way" or str(way["id"]) in old:
            continue
        # The campus has a separate higher precision survey.
        if 470178199 <= way["id"] <= 470178268 or way["id"] == 471129169:
            continue
        tags = way.get("tags", {})
        pts = [nodes[i] for i in way["nodes"]]
        name = tags.get("name", "")
        info = [way["id"], way["version"], name]
        kind = lot(tags)
        if kind and pts[0] == pts[-1]:
            ring = flat(clip_polygon(pts))
            if len(ring) >= 6:
                areas.append(info + [kind, ring])
        road = tags.get("highway")
        if tags.get("railway") == "rail":
            road = "rail"
        if not road or tags.get("tunnel") or road in ("steps", "construction"):
            continue
        for line in clip_line(pts):
            path = flat(line)
            if len(path) < 4:
                continue
            width = {"primary": 11, "secondary": 9, "trunk": 11, "tertiary": 7,
                     "residential": 6, "service": 4, "rail": 4, "footway": 2.5,
                     "cycleway": 3}.get(road, 5)
            if road == "tertiary" and tags.get("oneway") != "yes":
                width = 11
            if tags.get("lanes", "").isnumeric():
                width = max(width, int(tags["lanes"]) * 3.5 + .7)
            raised = int(bool(tags.get("bridge")) and road != "rail")
            roads.append(info + [road, width, raised, path])
    return {
        "attribution": "© OpenStreetMap contributors",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "retrieved": sys.argv[2],
        "bbox": [112.9440, 28.1030, 112.9858, 28.1407],
        "boundsMetres": [X0, Z0, X1, Z1],
        "grid": "Local x,z in decimetres. x = east*cos(.122)+south*sin(.122), z = south*cos(.122)-east*sin(.122), east = (lon-112.9649)*98240, south = (28.12185-lat)*110820",
        "roadsSchema": ["OSM way", "version", "name", "kind", "estimated width m", "raised", "vertices"],
        "areasSchema": ["OSM way", "version", "name", "kind", "vertices (open ring)"],
        "roads": roads, "areas": areas,
    }


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("extract-district.py response.json YYYY-MM-DD")
    out = extract(json.loads(Path(sys.argv[1]).read_bytes())["elements"])
    (HERE / "district.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("Paths", len(out["roads"]), "polygons", len(out["areas"]))
