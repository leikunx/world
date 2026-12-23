"""Geometry shared by the offline mesh, planting and navigation passes."""
import json
import os
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "models"
CACHE = Path(os.environ["NJU_SCRATCH"])
SOURCE = json.loads((CACHE / "source.json").read_text())
MESHES = np.memmap(CACHE / "meshes.raw", "u1", "r")
NAMES = [name.removeprefix("霁 · ") for name, _ in SOURCE["palette"]]
COLOR = (np.clip([c for _, c in SOURCE["palette"]], 0, 1)**(1/2.2) * 255 + .5).astype("u1")
OBJECTS = SOURCE["objects"]
TILE = 192
WIDTH, HEIGHT = 1536, 1344


def read(o):
    """Positions in east, north, up metres. Index triplets and material IDs."""
    _, _, _, v, t, k = o
    p = np.ndarray((v, 3), "<f4", MESHES, k)
    if not np.isfinite(p).all():
        raise ValueError("Non-finite vertex in " + o[2])
    return (p, np.ndarray((t, 3), "<i4", MESHES, k + 12*v),
            np.ndarray(t, "<u2", MESHES, k + 12*(v+t)))


def flora():
    data = np.fromfile(CACHE / "trees.raw", "<f4").reshape(-1, 9)
    i = 0
    for name, proxy, size in SOURCE["plants"]:
        yield name.removeprefix("补植 · "), proxy, data[i:i + size]
        i += size
    assert i == len(data)
