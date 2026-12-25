"""Recover the original Blender XY precision for the UJS viewer mesh.

Run after the isolated Blender extract.py. No source file is modified.
The odd scale factor is intentional. Reducing the corrected positions
to the old grid always recovers the original quantized triangle, including
at the lower and upper cell edges.
"""
from pathlib import Path
import argparse
import base64
import gzip
import hashlib
import json

import numpy as np

ROOT = Path(__file__).resolve().parents[3]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def key(array):
    return np.ascontiguousarray(array).reshape(-1, 9).view("V18").reshape(-1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("extracted", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    src, out = args.extracted, args.out
    resources = ROOT/"not-code/resources"
    file = (resources/"viewer-data/校园.js").read_bytes()
    levels, encoded = json.loads(file.decode("utf8").split("=", 1)[1].strip().removesuffix(";"))
    raw = gzip.decompress(base64.b64decode(encoded))
    lanes = np.frombuffer(raw, dtype="u1").reshape(21, sum(levels))
    view = (lanes[:18:2].astype("<i2")+256*lanes[1:18:2].astype("<i2")).T.reshape(-1,3,3)
    view[:,1:] += view[:,:1]
    original = np.memmap(src/"campus.bin", dtype="<f4", mode="r").reshape(-1,3,4)[:,:,:3]
    old = np.rint(original * np.array([30,30,252])).astype("<i2")
    src_keys,view_keys = key(old),key(view)
    a,b = (np.argsort(k, kind="stable") for k in (src_keys,view_keys))
    if not np.array_equal(src_keys[a],view_keys[b]):
        raise ValueError("Blender and viewer triangle multisets differ")
    order = np.empty(len(a),dtype=np.int32)
    order[a] = b
    groups, signs = [], []
    for obj in json.loads((src/"campus.json").read_bytes()):
        offset, size = obj["start"]//3, obj["count"]//3
        ids = order[offset:offset+size]
        if not np.all(np.diff(ids)==1):
            raise ValueError("Object split in source "+obj["name"])
        group = dict(name=obj["name"], start=int(ids[0]), count=size)
        if obj["name"].startswith(("标识", "字标")) or "景观字" in obj["name"]:
            group["floatStart"] = sum(part.size for part in signs)
            signs.append(original[offset:offset+size])
        groups.append(group)
    if sum(g["count"] for g in groups)!=len(view):
        raise ValueError("Object map incomplete")
    # Round within each old cell. At exact half-cell coordinates, choose
    # the closest fine coordinate on the same side as the old grid value.
    delta = np.rint((original[:,:,:2].astype("f8")*30-old[:,:,:2])*7)
    delta = np.clip(delta,-3,3).astype("i4")
    reconstructed = (old[:,:,:2].astype("i4")*7 + delta)/210
    if np.max(np.abs(reconstructed-original[:,:,:2]))>0.5/210+1e-9:
        raise ValueError("Invalid residual")
    values = np.empty((len(order),3),"u1")
    values[order] = (delta[:,:,0]+3)*7+delta[:,:,1]+3
    # Preserve the colors derived from the actual Blender material slots.
    # Close-ups of the narrow strokes on signs require original float positions.
    colors = np.empty((len(order), 3), "u1")
    colors[order] = np.memmap(src/"campus.bin", dtype="u1", mode="r").reshape(-1,3,16)[:,0,12:15]
    payload = values.tobytes() + colors.T.tobytes() + np.concatenate(signs).tobytes()
    packed = gzip.compress(payload, compresslevel=9, mtime=0)
    meta = dict(version=2, xyScale=210, zScale=252, triangles=len(order),
                blend=digest((resources/"江苏大学_轻量浏览.blend").read_bytes()),
                viewer=digest(raw), residuals=digest(payload), groups=groups)
    out.mkdir(exist_ok=True,parents=True)
    (out/"campus-details.bin.gz").write_bytes(packed)
    (out/"campus-geometry.json").write_text(json.dumps(meta,ensure_ascii=False,indent=2)+"\n",
                                           encoding="utf8",newline="\n")
    print(len(order), "faces", len(groups), "objects", len(packed), "bytes")


if __name__=="__main__":
    main()
