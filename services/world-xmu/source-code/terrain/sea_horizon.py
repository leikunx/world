"""Build a bearing profile of the far shore viewed from Baicheng.

Use Mapzen Skadi N24E117 and N24E118. See not-code/terrain.md for datum,
license and attribution. Angles run from east toward south in SIM-1.
The skyline is a distant optical reference, not a change to playable heights.
"""
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

HERE = Path(__file__).resolve().parents[1] / "frontend-web-ux/src/pages/home"
TILES = {
    "N24E117": "bc0dbe4058e485036db20879019d5e5dc1705d234dc88168858e0800345a3ae3",
    "N24E118": "da8b9d3715046b5158a47075a7212cce45c4b7c788262d78a535519d8b522daa",
}


def read(directory, tile):
    raw = (directory / (tile + ".hgt.gz")).read_bytes()
    if sha256(raw).hexdigest() != TILES[tile]:
        raise ValueError("Unexpected tile " + tile)
    return np.frombuffer(gzip.decompress(raw), dtype=">i2").reshape(3601, 3601)


def simplify(samples, limit):
    # Bound vertical error after converting to angular slope, not distance.
    keep = {0, len(samples) - 1}
    stack = [(0, len(samples) - 1)]
    while stack:
        start, end = stack.pop()
        line = np.linspace(samples[start], samples[end], end - start + 1)
        delta = np.abs(samples[start : end + 1] - line)
        k = int(delta.argmax())
        if delta[k] > limit:
            i = start + k
            keep.add(i)
            stack.extend([(start, i), (i, end)])
    return sorted(keep)


def horizon(directory):
    grid = np.hstack((read(directory, "N24E117")[:, :-1], read(directory, "N24E118")))
    data = json.loads((HERE / "siming.json").read_bytes())
    lon, lat = data["origin"]
    sx, sz = data["scale"]
    origin = [-266, 291]
    bearings = np.arange(-10 * 8, 210 * 8 + 1)
    angle = np.radians(bearings[:, np.newaxis] / 8)
    profiles = []
    for near, far, band in [(2650, 8500, 5600), (8500, 20000, 14000), (20000, 43500, 31500)]:
        distance = np.arange(near, far, 25)
        x = origin[0] + distance * np.cos(angle)
        z = origin[1] + distance * np.sin(angle)
        col = np.rint((lon - 117 + x / sx) * 3600).astype(int)
        row = np.rint((25 - lat - z / sz) * 3600).astype(int)
        assert col.min() >= 0 and row.min() >= 0
        assert col.max() < grid.shape[1] and row.max() < grid.shape[0]
        samples = grid[row, col] + 0.54 - distance**2 / (2 * 6371000)
        slope = np.maximum(0, (samples / distance).max(axis=1))
        # Reduce one-pixel spikes in the 30 m survey.
        smooth = np.convolve(slope, [1, 2, 3, 2, 1], mode="same") / 9
        smooth[:80] *= np.linspace(0, 1, 80)
        smooth[-80:] *= np.linspace(1, 0, 80)
        keep = simplify(smooth, 0.00037)
        pairs = [[int(bearings[i]), round(float(smooth[i] * band))] for i in keep]
        profiles.append(dict(radius=band, pairs=pairs))
        print(band, len(pairs), np.round(smooth[80::160] * 1000, 1))
    return dict(origin=origin, profiles=profiles)


if __name__ == "__main__":
    report = horizon(Path(sys.argv[1]))
    Path(sys.argv[2]).write_text(json.dumps(report, separators=(",", ":")) + "\n")
