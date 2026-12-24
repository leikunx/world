"""Cut the upstream exterior walk surfaces and navigation by view and location.
All geographic data under data/ and its encoded derivatives are ODbL 1.0.
"""

from collections import defaultdict
import math
import sys
from pathlib import Path
import json
from PIL import Image, ImageDraw
from catalogue import SERVICE, world, catalogue, load
from pack import compact, CELL, ORIGIN, ROW


def districts(points):
    # Share a margin across seams so a moving player can sample both sides.
    xs, ys = zip(*points)

    def cells(v):
        return range(
            math.floor((min(v) - 16 - ORIGIN) / (3 * CELL)),
            math.floor((max(v) + 16 - ORIGIN) / (3 * CELL)) + 1,
        )

    for x in cells(xs):
        for y in cells(ys):
            yield x + y * ROW


def spatial(d, blocks, dest):
    north = next(a["points"] for a in d["areas"] if a["id"] == "w160630448")[-49:-37]
    tiles = defaultdict(
        lambda: dict(
            north=north,
            buildings=[],
            areas=[],
            roads=[],
            site9Solids=[],
            site10Solids=[],
            site10Floors=[],
            underpassFloors=[],
            posts=[],
        )
    )

    def add(key, row, points):
        for l in districts(points):
            tiles[l][key].append(row)

    for key in ("site9Solids", "site10Solids", "site10Floors", "underpassFloors"):
        for r in d[key]:
            add(
                key,
                r,
                r[1]
                if key == "site10Floors"
                else r[0]
                if key == "underpassFloors"
                else r,
            )
    for f in d["buildings"]:
        fields = (
            "id",
            "points",
            "kind",
            "holes",
            "collision",
            "exteriorV4",
            "exteriorV5",
            "courtFootprints",
            "entry",
        )
        row = {k: f[k] for k in fields if k in f}
        if f.get("module10") or any(
            f["id"] in d[v] for v in ("views8", "views9", "views10")
        ):
            row["module10"] = True
        pts = f["points"] + f.get("exteriorV5", []) + f.get("exteriorV4", [])
        for ring in f.get("courtFootprints", []):
            pts = pts + ring
        add("buildings", row, pts)
    for f in d["areas"]:
        if f["kind"] == "water":
            add(
                "areas",
                {k: f[k] for k in ("kind", "points", "holes") if k in f},
                f["points"],
            )
    for f in d["roads"]:
        if not f["walk"] and not f["bike"]:
            continue
        row = dict(points=f["points"], id=f["id"], width=f["width"], walk=True, tags={})
        if f["tags"].get("bridge") == "yes":
            row["tags"]["bridge"] = "yes"
        add("roads", row, row["points"])
    for k, block in blocks.items():
        # Avoid tree trunks, lamps, bollards and parked cars. Preserve the
        # spaces between parked vehicles and the hollow core of shelters.
        car = k.startswith("park12")
        if not (
            car
            or k.startswith("tree_")
            or k in ("course_bollard", "lamp", "course_camphor")
        ):
            continue
        for x, y, z, r, s in block["instances"]:
            if car:
                w, h = block["box"][1][:2]
                row = [
                    [
                        round(x + s * (a * math.cos(r) - b * math.sin(r)), 3),
                        round(y + s * (a * math.sin(r) + b * math.cos(r)), 3),
                    ]
                    for a, b in ((-w, -h), (w, -h), (w, h), (-w, h))
                ]
                add("site10Solids", row, row)
            else:
                add(
                    "posts",
                    [
                        round(x, 2),
                        round(y, 2),
                        0.31 if k == "lamp" else round(0.24 + 0.14 * s, 2),
                    ],
                    [(x, y)],
                )
    for key, tile in tiles.items():
        compact(dest / f"floor-{key}.bin", tile)
    network = d["navigation"]
    compact(
        dest / "paths.bin",
        dict(nodes=network["nodes"], links=[l[:4] for l in network["links"]]),
    )
    print(
        "navigation", len(network["nodes"]), len(network["links"]), "areas", len(tiles)
    )


def radar(d, dest):
    n = 1536

    def xy(p):
        return ((p[0] + 1280) * n / 2880, (1520 - p[1]) * n / 2880)

    img = Image.new("RGB", (n, n), "#b2c5a7")
    draw = ImageDraw.Draw(img)
    draw.polygon(
        list(map(xy, d["boundary"])), fill="#d9dfc5", outline="#9bad87", width=3
    )
    for f in d["areas"]:
        draw.polygon(
            list(map(xy, f["points"])),
            fill="#79b4ba" if f["kind"] == "water" else "#b9d4a0",
        )
    for r in d["roads"]:
        draw.line(
            list(map(xy, r["points"])),
            fill="#fffaf2",
            width=max(1, round(r["width"] * n / 2880)),
        )
    for f in d["buildings"]:
        draw.polygon(list(map(xy, f["points"])), fill="#a78f7f", outline="#806d5f")
        for h in f.get("holes", []):
            draw.polygon(list(map(xy, h)), fill="#dadebf")
    for w in (1536, 1280, 1152, 1024):
        img.resize((w, w), Image.Resampling.LANCZOS).save(
            dest / "radar.webp", quality=75, method=6
        )
        if (dest / "radar.webp").stat().st_size < 95000:
            break


def export(raw, ref):
    d = world(ref)
    blocks = load(raw / "meshes.json")
    places = catalogue(blocks, d)
    dest = SERVICE / "models"
    spatial(d, blocks, dest)
    radar(d, dest)
    saved = []
    details = []
    for p in places:
        x, y, z = p["center"]
        a, b = p["bounds"]
        size = max(b[0] - a[0], b[1] - a[1])
        pose = p["pose"]
        if pose is None:
            # Exterior fallbacks are subsequently checked against the source
            # floor model. Do not treat a centroid as a place to stand.
            extra = {
                233: [-101.27, 388.06, -1.824, 0.197],
                234: [-123.13, 447.48, -1.56, 0.13],
                347: [895.546, 316.918, -0.55, 0.045],
                348: [950, 196, -0.45, 0.03],
                349: d["views10"]["sjtuSign"]["pose"][:4],
                350: [973, 381, -0.45, 0.015],
                351: [55, 272, -0.18, 0.04],
                377: [-329.894, -364.763, 0, 0.07],
                378: [-59, -83, -1.92, 0.05],
            }
            pose = extra.get(p["number"], [x, a[1] - 10, 0, 0.07])
        # Two inherited viewpoints coincide with tree trunks in the v11 release.
        if p["number"] == 223:
            pose = [-561.547, 602.806, *pose[2:]]
        if p["number"] == 254:
            pose = [-757.839, 421.132, *pose[2:]]
        saved.append(
            [
                p["slug"],
                p["id"],
                p["name"],
                round(x, 2),
                round(y, 2),
                round(z, 2),
                round(size, 2),
                *[round(v, 5) for v in pose],
                round(b[2] - a[2], 2),
                p["group"],
                p["alias"],
            ]
        )
        details.append(
            [p["note"], p.get("ref", []), p.get("levels"), p.get("confidence")]
        )
    compact(dest / "guides.bin", details)
    compact(dest / "places.bin", saved)
    # The readable derivative database is offered under ODbL via the public source link.
    (SERVICE / "data" / "places.json").write_text(
        json.dumps(saved, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    (SERVICE / "data" / "boundary.json").write_text(
        json.dumps(d["boundary"], separators=(",", ":")) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    export(*map(Path, sys.argv[1:]))
