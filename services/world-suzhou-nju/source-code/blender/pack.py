"""Spatial, additive LODs from SpatiaOS scene 07. Run after extract.py.

The shell and street layers partition the original face list. Each detail
tile adds real smaller faces without moving or replacing shell vertices.
Use the original mesh order for delta coding. The loader in geometry.ts
inverts the byte transpose and the first differences.
"""
import collections
import csv
import gzip
import hashlib
import json
import re
import struct

import meshoptimizer as opt
import numpy as np
from source import COLOR, NAMES, OBJECTS, OUT, ROOT, SOURCE, TILE, read


def attributes():
    # Material flags passed to the surface shader. Keep the author's sRGB
    # swatches for both architectural details and the rain-scene variants.
    palette = np.zeros((len(COLOR), 4), "u1")
    palette[:, :3] = COLOR
    for i, name in enumerate(NAMES):
        for flag, keys in [
            (1, "湖心 · 深水|太湖 · 远水|水面|镜池水|池水|water|pond"),
            (2, "glass|glaz|玻璃|幕窗|内窗|window|curtain|glight|glassblue"),
            (3, "校内 · 绿地|郊野 · 草甸|丘陵 · 腐殖土|杂木林|草坪|草面|sedum|lawn|草皮"),
            (4, "道 ·|铺地|石板|paving|路面|金山石|暖灰石|铺装|石英|granite|砂浆|混凝土"),
            (5, "tile|黛瓦|筒瓦|屋面|瓦脊|roof"),
            (6, "窑砖|砖墙|brick"),
            (7, "园艺|flora|黄杨|花境|花穗|冬青|hedge|苔岩|杉树"),
        ]:
            if re.search(keys, name, re.I):
                palette[i, 3] = flag
                break
    return palette.view("<u4").ravel()


def simplify(p, t, error):
    indices = np.ascontiguousarray(t.ravel(), np.uint32)
    result = np.empty_like(indices)
    n = opt.simplify(result, indices, p, target_index_count=300,
                     target_error=error, options=opt.SIMPLIFY_LOCK_BORDER | opt.SIMPLIFY_ERROR_ABSOLUTE)
    return result[:n].reshape(-1, 3)


def shuffle(values):
    v = np.asarray(values, dtype="<u4").ravel()
    delta = v.copy()
    delta[1:] -= v[:-1]
    return delta.view("u1").reshape(-1, 4).T.tobytes()


def buffer(records):
    # Streams share a single vertex table within each part. Preserve source
    # order after removing unused vertices, including material seams.
    points, faces, colors = [], [], []
    count = 0
    for p, tri, color in records:
        used, indices = np.unique(tri.ravel(), return_inverse=True)
        points.append(p[used])
        faces.append(indices.ravel().astype("u4") + count)
        colors.append(np.full(len(used), color, dtype="<u4"))
        count += len(used)
    xyz = np.rint(np.concatenate(points)[:, [0, 2, 1]] * [250, 500, -250]).astype("<i4")
    index = np.concatenate(faces)
    data = struct.pack("<4sIII", b"NJU1", len(xyz), len(index), 0)
    data += b"".join(shuffle(v) for v in (*xyz.T, np.concatenate(colors), index))
    return data

def encode(name, data):
    vertices = triangles = 0
    at = 0
    while at < len(data):
        magic, count, size, _ = struct.unpack_from("<4sIII", data, at)
        assert magic == b"NJU1"
        vertices += count
        triangles += size // 3
        at += 16 + count * 16 + size * 4
    assert at == len(data)
    packed = gzip.compress(data, compresslevel=8, mtime=0)
    (OUT / (name + ".bin")).write_bytes(packed)
    return dict(name=name, vertices=vertices, triangles=triangles,
                bytes=len(packed), sha256=hashlib.sha256(packed).hexdigest())


def building_codes():
    # The author records Blender collection names in the landmark CSV.
    # Shared facilities, railway lines and continuous landscape collections
    # need position-based selection rather than a single campus-wide code.
    codes = collections.defaultdict(set)
    with (ROOT / "data/地标索引.csv").open(encoding="utf-8-sig", newline="") as f:
        entries = csv.DictReader(f)
        for row in entries:
            for path in row["子集合"].split(" ／ "):
                codes[path].add(row["校图号或景点号"])
    # 31 also includes water-street arcades. 45 spans the Tianshu forecourt.
    skip = {"31", "32", "42", "43", "44", "45", "47"}
    return {path: key for path, keys in codes.items() for key in keys
            if len(keys) == 1 and key.isdigit() and key not in skip}


def collect():
    palette = attributes()
    by_tile = collections.defaultdict(list)
    counts = collections.Counter()
    landmark_ids = building_codes()
    offsets = collections.Counter()
    ranges = collections.defaultdict(list)

    def add(tile, vertices, faces, color, code):
        # buffer() remaps vertices but preserves per-triangle order.
        by_tile[tile].append((vertices, faces, color))
        first = offsets[tile]
        offsets[tile] += len(faces)
        if code is None:
            return
        runs = ranges[tile]
        if runs and runs[-1]["end"] == first and runs[-1]["code"] == code:
            runs[-1]["end"] = offsets[tile]
        else:
            runs.append(dict(first=first, end=offsets[tile], code=code))

    near_groups = {3, 7, 8, 9, 21, 22, 23, 24, 25, 26}
    for obj in OBJECTS:
        group, path, name = obj[:3]
        if group in (98, 99, 16):  # nursery and individual fallen leaves
            continue
        p, t, material = read(obj)
        # All static meshes in the scene outside the nursery have one slot.
        assert (material == material[0]).all(), name
        color = int(palette[material[0]])
        tag = NAMES[material[0]]
        if group == 1:
            if '太湖 · 远' in tag:
                continue
            if len(t) > 500:
                t = simplify(p, t, .084 if '校内' in tag or '腐殖土' in tag else 1.35)
                # The peripheral hills give context without the full 22 km horizon.
                tc = p[t].mean(1)
                t = t[(abs(tc[:, 0]) < 1890) & (abs(tc[:, 1]) < 1520)]
            if len(t):
                # Partition first, then simplify with locked boundaries.
                # At runtime an exact district replaces the corresponding
                # overview mesh without opening cracks in adjacent cells.
                if len(t) < 600:
                    by_tile["horizon"].append((p, t, color))
                else:
                    cell = p[t].mean(1)[:, :2] * [1, -1]
                    codes = np.clip(np.floor(cell / 384).astype(int)+2,0,3) @ [4,1]
                    for key in np.unique(codes):
                        part = t[codes == key]
                        by_tile[f"ground-{key//4}{key%4}"].append((p,part,color))
                        coarse = simplify(p, part, .94) if len(part)>240 else part
                        by_tile[f"base-{key:02}"].append((p,coarse,color))
                counts[group] += len(t)
            continue
        if (p[:, 0].min() > 970 or p[:, 0].max() < -970 or
                p[:, 1].min() > 805 or p[:, 1].max() < -805):
            continue
        a, b, c = p[t].transpose(1, 0, 2)
        area = np.linalg.norm(np.cross(b-a, c-a), axis=1) * .5
        x, y, z = (a+b+c).T / 3.
        local = (abs(x) < 800) & (abs(y) < 670)
        wanted = (abs(x) < 970) & (abs(y) < 805) & (z > -3)
        # Keep the defining planes even at a distance. The close view also
        # includes signage, mullions, stair treads, court markings and joints.
        background = group in (13, 14, 28)
        threshold = 3.2 if group in near_groups else 4.0
        if group in (3, 26):
            threshold = 1.4
        cutoff = .012 if group in near_groups else .036
        if group == 11:
            cutoff = .02
        if group in (4, 15) and re.search('毛石|砂岩|太湖石|层石', tag):
            cutoff = .13
        if group in (3, 7, 8) and re.search("字|铭|牌|名石|校训|题|书法|金箔|标识|inscription", name):
            cutoff = .00002
        if background:
            threshold = 17.
        shell = wanted & (area >= threshold)
        # Blender appends .001, .002, ... for scene-local duplicates.
        building = landmark_ids.get(re.sub(r"\.\d{3}$", "", path.lstrip("/")))
        # Major facades and roof planes are common to both the flyover
        # and street. The remaining faces stream by district.
        large = shell & (area >= 32)
        if large.any():
            add("silhouette", p, t[large], color, building)
            counts[group] += large.sum()
        medium = shell & ~large
        if medium.any():
            # Overview needs all districts. A walking player only requests
            # the visible districts and the terrain behind them.
            xx = np.clip(np.floor(x[medium]/384).astype(int)+2,0,3)
            zz = np.clip(np.floor(-y[medium]/384).astype(int)+2,0,3)
            code = xx * 4 + zz
            subset = t[medium]
            for cell in np.unique(code):
                add(f"block-{cell//4}{cell%4}", p, subset[code == cell], color, building)
            counts[group] += medium.sum()
        if background:
            continue
        detail = wanted & local & ~shell & (area >= cutoff)
        if not detail.any():
            continue
        key = np.floor(x[detail]/TILE).astype(int) + 8 + 16 * (np.floor(-y[detail]/TILE).astype(int)+8)
        subset = t[detail]
        counts[group] += len(subset)
        for code in np.unique(key):
            tx, tz = np.clip([code % 16 - 8, code // 16 - 8], -4, 3)
            add(f"detail-{tx+4}{tz+4}", p, subset[key == code], color, building)
    return by_tile, counts, ranges


if __name__ == "__main__":
    records, counts, ranges = collect()

    overview = [buffer(records.pop(f"base-{i:02}")) for i in range(16)]
    overview.append(buffer(records.pop("horizon")))
    results = [encode("campus", b"".join(overview))]
    results += [encode(n, buffer(parts)) for n, parts in sorted(records.items())]
    # One mesh per line to make changes to the spatial index reviewable.
    entries = [f'  "{name}.bin": {json.dumps(runs)}' for name, runs in sorted(ranges.items())]
    (ROOT / "data/building-faces.json").write_text(
        "{\n" + ",\n".join(entries) + "\n}\n", encoding="utf-8")
    report = dict(source=SOURCE["source"], scene=SOURCE["scene"], metres=TILE,
                  faces={str(k): int(v) for k,v in sorted(counts.items())}, resources=results)
    (OUT / "geometry.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print("Base", next(r for r in results if r["name"] == "campus"))
    print("Largest", sorted([(r["bytes"],r["name"]) for r in results],reverse=True)[:6])
    print("Total", len(results), sum(r["bytes"] for r in results), sum(counts.values()))
