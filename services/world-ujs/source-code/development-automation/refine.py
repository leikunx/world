"""Bind GLB parts to original Blender groups. Shared by the collision bake and
the offline verifier. Never modifies the original extraction or test pictures.
"""
import gzip
import hashlib
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2] / "models/refinements"
VERTEX = np.dtype([("p", "<3f4"), ("c", "4u1")])


def read(p):
    return json.loads(p.read_bytes())


def load(directory, records=None):
    original = read(directory / "campus.json")
    vertices = np.memmap(directory / "campus.bin", dtype=VERTEX, mode="r")
    mask = np.zeros(len(vertices)//3, dtype=bool)
    add, actual = {}, {}
    source = {}
    for pid in read(ROOT/"active.json"):
        stem = ROOT / pid / pid
        data = read(stem.with_suffix(".json"))
        blob = stem.with_suffix(".bin.gz").read_bytes()
        actual[pid] = hashlib.sha256(blob).hexdigest()
        if data["id"] != pid or actual[pid] != data["stream"]:
            raise ValueError(pid)
        for c in data["cut"]:
            o = original[c["slot"]]
            if o["name"] != c["name"] or not 0 <= c["start"] < c["start"]+c["count"] <= o["count"]//3:
                raise ValueError(c)
            start = o["start"]//3+c["start"]
            if mask[start:start+c["count"]].any():
                raise ValueError("Overlapping replacements")
            mask[start:start+c["count"]] = True
        raw = gzip.decompress(blob)
        pos = 0
        for part in data["parts"]:
            n = part["count"]
            if pos != 39*part["start"] or pos+39*n > len(raw):
                raise ValueError(part)
            extra = np.empty(3*n, dtype=VERTEX)
            extra["p"] = np.frombuffer(raw, "<f4", 9*n, pos).reshape(-1,3)
            rgb = np.frombuffer(raw, "u1", 3*n, pos+36*n).reshape(-1,3)
            extra["c"][:, :3] = np.repeat(rgb, 3, axis=0)
            extra["c"][:, 3] = 255
            add.setdefault(part["slot"], []).append((part,extra))
            pos += 39*n
        if pos != len(raw):
            raise ValueError("Incomplete replacement "+pid)
    if records is not None and records != actual:
        raise ValueError("Use the source revision matching the atlas refinements")
    total = len(vertices)-3*int(mask.sum())+sum(len(a) for bunch in add.values() for _,a in bunch)
    output = np.empty(total,dtype=VERTEX)
    collision, start = [], 0
    for slot, obj in enumerate(original):
        first = start
        chunk = vertices[obj["start"]:obj["start"]+obj["count"]]
        removed = mask[obj["start"]//3:(obj["start"]+obj["count"])//3]
        if np.any(removed):
            chunk = chunk.reshape(-1,3)[~removed].ravel()
        if len(chunk):
            output[start:start+len(chunk)] = chunk
            collision.append(dict(obj,start=start,count=len(chunk)))
            start += len(chunk)
        for part,extra in add.get(slot, []):
            output[start:start+len(extra)] = extra
            collision.append(dict(name=part["name"],start=start,count=len(extra),role=part["collision"]))
            start += len(extra)
        source[obj["name"]] = dict(start=first,count=start-first)
    if start != total or len(source) != len(original):
        raise ValueError("Unbound source object")
    return output,collision,source
