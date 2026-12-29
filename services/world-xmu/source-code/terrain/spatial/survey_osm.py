"""Read the checked-in OSM snapshot and compare the street survey, without network I/O."""

import hashlib
import json
import math
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SURVEY = ROOT / "data/survey/spatial"
HOME = ROOT / "source-code/frontend-web-ux/src/pages/home"
ORIGIN = [118.1, 24.437]
SCALE = [101390, -110760]


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def check(label, observed, expected):
    if observed != expected:
        raise ValueError(f"{label}: {observed!r} != {expected!r}")


def tags(element):
    return {t.attrib["k"]: t.attrib["v"] for t in element.findall("tag")}


def project(pair):
    return tuple((a - b) * k for a, b, k in zip(pair, ORIGIN, SCALE))


def segment_distance(point, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    denom = dx * dx + dz * dz
    if not denom:
        return math.dist(point, a)
    f = ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / denom
    t = min(1, max(f, 0))
    return math.dist(point, (a[0] + t * dx, a[1] + t * dz))


def line_distance(point, line):
    return min(segment_distance(point, a, b) for a, b in zip(line, line[1:]))


class Snapshot:
    def __init__(self, source):
        raw = ROOT / "data/osm/raw/siming.osm"
        info = read(raw.with_name("source.json"))
        check("raw path", source["raw"], raw.relative_to(ROOT).as_posix())
        data = raw.read_bytes()
        check("snapshot digest", hashlib.sha256(data).hexdigest(), info["sha256"])
        for field in ("sha256", "retrievedAtUTC", "license", "licenseURL"):
            check(field, source[field], info[field])
        xml = ET.fromstring(data)
        self.lonlat = {
            int(n.get("id")): [float(n.get("lon")), float(n.get("lat"))]
            for n in xml.findall("node")
        }
        self.xz = {i: project(ll) for i, ll in self.lonlat.items()}
        self.ways = {
            int(w.get("id")): [int(ref.get("ref")) for ref in w.findall("nd")]
            for w in xml.findall("way")
        }
        self.tags = {
            kind: {int(e.get("id")): tags(e) for e in xml.findall(kind)}
            for kind in ("node", "way", "relation")
        }
        self.relations = {
            int(r.get("id")): [
                (m.get("type"), int(m.get("ref")), m.get("role")) for m in r.findall("member")
            ]
            for r in xml.findall("relation")
        }
        front = read(HOME / "siming.json")
        check("origin", front["origin"], ORIGIN)
        check("scale", front["scale"], SCALE)
        self.roads = {i: (w, layer, line) for i, w, layer, line in front["roads"]}

    def in_window(self, node, bounds):
        x, z = self.xz[node]
        west, east, north, south = bounds
        return west <= x <= east and north <= z <= south

    def crossings(self, bounds):
        def marked(t):
            return any("crossing" in k or "crossing" in v for k, v in t.items())

        nodes = [
            i for i, t in self.tags["node"].items() if marked(t) and self.in_window(i, bounds)
        ]
        ways = [
            i for i, t in self.tags["way"].items()
            if marked(t) and any(self.in_window(n, bounds) for n in self.ways[i])
        ]
        return nodes, ways


def check_streets(data):
    source = Snapshot(data["source"])
    crs = data["projection"]
    check("SIM-1 origin", crs["lonLatOrigin"], ORIGIN)
    check("SIM-1 scale", crs["scale"], SCALE)
    check("offset filter", crs["offsetFilter"], {"maxX": 1310, "minZ": -982})
    check("windows", data["windows"], {
        "west": [-1610, -1100, -682, -178],
        "apartments": [780, 1420, -529, -65],
    })
    nodes = [a["node"] for a in data["anchors"]]
    check("distinct anchor IDs", (len(nodes), len(set(nodes))), (28, 28))
    for area, window in data["windows"].items():
        check(f"{area} crossing tags", source.crossings(window), ([], []))
    incident = defaultdict(set)
    for way, refs in source.ways.items():
        if "highway" in source.tags["way"][way]:
            for n in refs:
                incident[n].add(way)

    used = set()
    for anchor in data["anchors"]:
        n = anchor["node"]
        check(f"n{n} lon/lat", anchor["lonLat"], source.lonlat[n])
        check(f"n{n} XZ", anchor["xz"], [round(x, 2) for x in source.xz[n]])
        check(f"n{n} roads", anchor["roads"], sorted(incident[n]))
        check(f"n{n} window", source.in_window(n, data["windows"][anchor["area"]]), True)
        used.update(incident[n])
    check("road coverage", sorted(r["way"] for r in data["roads"]), sorted(used))

    compared = excluded = 0
    for road in data["roads"]:
        way = road["way"]
        ids = source.ways[way]
        width, layer, line = source.roads[way]
        points = [source.xz[n] for n in ids]
        # Count only raw vertices in the retained extent. Never snap clipped tails to the cut.
        kept = [(x, z) for x, z in points if x <= 1310 and z >= -982]
        if not kept:
            raise ValueError(f"w{way}: no retained vertices")
        compared += len(kept)
        excluded += len(ids) - len(kept)
        check(f"w{way}", road, {
            "way": way,
            "highway": source.tags["way"][way]["highway"],
            "nodeCount": len(ids),
            "gameWidthM": width,
            "gameLayer": layer,
            "gameVertexCount": len(line),
            "gameLengthM": round(sum(math.dist(a, b) for a, b in zip(line, line[1:])), 2),
            "excludedNodes": len(ids) - len(kept),
            "maxOffsetM": round(max(line_distance(p, line) for p in kept), 3),
        })
    return {"anchors": len(data["anchors"]), "roads": len(used),
            "comparedReferences": compared, "excludedReferences": excluded}


if __name__ == "__main__":
    print(json.dumps(check_streets(read(SURVEY / "streets.json"))))
