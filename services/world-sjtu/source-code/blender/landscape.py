"""Derive the far tree layer and a light/height atlas from the original models.
No external imagery. At street level load the corresponding unmodified shape.
"""

import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from catalogue import world, load
from pack import scene, record, compressed


def crown(xyz, faces, color):
    # Sample leaf surface in height bands. Retain the original variation in
    # the crown radius, the foliage colour range, and the bare trunk below it.
    tri = xyz[faces]
    leaf = color[:, 3] == 2
    if not leaf.any():
        return
    xy = tri[leaf].reshape(-1, 3)
    lo, hi = np.percentile(xy[:, 2], [0.75, 99.5])
    vertices = []
    idx = []
    rgb = []
    count = 7
    clrs = color[leaf]
    light = clrs[:, :3].astype(float).mean(1)
    tone = clrs[np.argsort(light)]
    for i, r in enumerate([0.0, 0.21, 0.56, 0.85, 1.0]):
        z = lo + (hi - lo) * r
        sample = xy[np.abs(xy[:, 2] - z) < (hi - lo) * 0.14]
        centre = np.median(sample[:, :2], axis=0)
        angle = np.arctan2(sample[:, 1] - centre[1], sample[:, 0] - centre[0])
        rad = np.linalg.norm(sample[:, :2] - centre, axis=1)
        for j in range(count):
            yaw = 2 * np.pi * (j + 0.37 * (i % 2)) / count
            sector = rad[np.cos(angle - yaw) > 0.78]
            size = np.percentile(sector if len(sector) else rad, 88)
            if i in (0, 4):
                size *= 0.22
            vertices.append(
                [*(centre + np.array([np.cos(yaw), np.sin(yaw)]) * size), z]
            )
            if i:
                a = i * count + j
                b = i * count + (j + 1) % count
                idx.extend([[a - count, b - count, b], [a - count, b, a]])
                for k in range(2):
                    u = 0.13 + 0.092 * i + ((j * 3 + i + k * 7) % 9) * 0.046
                    rgb.append(tone[int(u * len(tone))])
    for j in range(1, count - 1):
        idx.extend([[0, j + 1, j], [4 * count, j + 4 * count, j + 1 + 4 * count]])
        rgb.extend([tone[len(tone) // 4], tone[3 * len(tone) // 4]])
    if lo > 0.2:
        start = len(vertices)
        for z in [xyz[:, 2].min(), lo + 0.38 * (hi - lo)]:
            for x, y in [(-0.11, -0.11), (0.11, -0.11), (0, 0.145)]:
                vertices.append([x, y, z])
        for j in range(3):
            a = start + j
            b = start + (j + 1) % 3
            idx.extend([[a, b, b + 3], [a, b + 3, a + 3]])
            rgb.extend([[91, 76, 55, 0]] * 2)
    return record(
        np.array(vertices), np.array(idx), np.array(rgb, dtype=np.uint8), 0, 100
    )


def generate(raw, ref, dest):
    blocks = load(raw / "meshes.json")
    data = world(ref)
    low = {}
    n = 768

    def xy(x, y):
        return ((x + 1344) * n / 3072, (y + 864) * n / 2304)

    ground, building, trees, lighting = [Image.new("L", (n, n)) for _ in range(4)]
    g, w, t, d = [ImageDraw.Draw(im) for im in (ground, building, trees, lighting)]
    for b in data["buildings"]:
        pts = [xy(*p) for p in b["points"]]
        g.polygon(pts, 255)
        w.polygon(pts, min(255, round(b.get("meshHeight10", b["height"]) * 255 / 70)))
        for hole in b.get("holes", []):
            pts = [xy(*p) for p in hole]
            g.polygon(pts, 0)
            w.polygon(pts, 0)
    for i, (key, b) in enumerate((k, v) for k, v in blocks.items() if v["instances"]):
        tree = key.startswith("tree_") or key in ("course_camphor", "shrub")
        if tree:
            with np.load(raw / b["file"]) as mesh:
                lod = crown(
                    mesh["vertices"], mesh["faces"], mesh["materials"][mesh["indices"]]
                )
                assert lod, key
                low[i] = [lod]
        for x, y, z, angle, s in b["instances"]:
            if tree:
                r = s * max(b["box"][1][:2]) * 0.68
                h = min(255, round(s * b["box"][1][2] * 255 / 24))
                t.ellipse([xy(x - r, y - r), xy(x + r, y + r)], h)
                g.ellipse([xy(x - r, y - r), xy(x + r, y + r)], 132)
            elif key == "lamp":
                d.ellipse([xy(x - 5, y - 5), xy(x + 5, y + 5)], 238)
    compressed(dest / "canopy.bin", scene(low))
    pixels = Image.merge(
        "RGBA",
        (
            ground.filter(ImageFilter.GaussianBlur(1.22)),
            building,
            trees,
            lighting.filter(ImageFilter.GaussianBlur(1.48)),
        ),
    )
    # A 4-bit channel suffices for broad occlusion and approximate
    # facade reflections. Pack adjacent pixels to keep downloads small.
    vals = np.array(pixels, dtype="u1").reshape(-1, 2)
    bits = (vals[:, 0] >> 4) | (vals[:, 1] & 240)
    compressed(dest / "light.bin", bits.tobytes())
    print(
        len(low),
        "species",
        (dest / "canopy.bin").stat().st_size,
        "light",
        (dest / "light.bin").stat().st_size,
    )


if __name__ == "__main__":
    generate(*map(Path, sys.argv[1:]))
