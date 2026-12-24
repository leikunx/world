"""Compare isolated Three.js passes to unquantized Blender triangles.

Read-only reference inputs. Requires the pinned extract.py output and the
reference rasterizer from project.cpp. PNG differences and numeric results go
only to SJTU_TEST_OUTPUT, never to test/dataset.
"""

import ctypes
import hashlib
import json
import os
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageFilter

service = Path(__file__).resolve().parents[4]
out = Path(os.environ["SJTU_TEST_OUTPUT"]).resolve()
assert not out.is_relative_to(service)
raw = Path(sys.argv[1])
base = service / "test" / "dataset"


def data(path):
    return json.loads(path.read_text(encoding="utf-8"))


blocks = data(raw / "meshes.json")
plan = data(out / "plan.json")
draw = ctypes.CDLL(str((raw / "project.so").resolve())).project
draw.argtypes = [ctypes.c_void_p] * 3 + [ctypes.c_int] * 3 + [ctypes.c_void_p] * 2
draw.restype = None


def faces(parts):
    xyz, idx, rgba, offset = [], [], [], 0
    for tag in parts:
        with np.load(raw / blocks[tag]["file"], allow_pickle=False) as f:
            xyz.append(f["vertices"])
            idx.append(f["faces"] + offset)
            rgba.append(f["materials"][f["indices"]])
            offset += len(xyz[-1])
    return np.concatenate(xyz), np.concatenate(idx).astype("<i4"), np.concatenate(rgba)


def ordered(points, colors):
    # Preserve corner order and material identifiers. Sorting the records
    # only removes the change in triangle order caused by district streaming.
    q = np.rint(points.astype("f8") * [1000, 1000, 4000]).astype("<i4")
    records = np.hstack([q.reshape(-1, 9), colors.view("<i4").reshape(-1, 1)])
    return np.sort(np.ascontiguousarray(records).view("V40").reshape(-1))


def enu(v):
    x, y, z = v
    return np.array([x, -z, y])


def expanded(mask):
    return (
        np.asarray(
            Image.fromarray(mask.astype("uint8")).filter(ImageFilter.MaxFilter(3))
        )
        > 0
    )


def compare(site):
    uid = site["id"]
    folder = base / site["dir"]
    dest = out / uid
    original = data(folder / "地点.json")
    verts, triangles, palette = faces(original["网格键"])
    packed = np.concatenate(
        [
            np.fromfile(
                out / (str(i) + ".mesh"),
                dtype=[("position", "<f4", (3, 3)), ("rgba", "u1", (4,))],
            )
            for i in site["parts"]
        ]
    )
    actual = packed["position"][:, :, [0, 2, 1]].copy()
    actual[:, :, 1] *= -1
    # Exact multiset equality proves triangle count, coordinates at the
    # specified precision and per-face sRGB/class, including invisible faces.
    expected = ordered(verts[triangles], palette)
    decoded = ordered(actual, packed["rgba"])
    identical = np.array_equal(expected, decoded)
    matrices = data(dest / "matrices.json")
    assert len(matrices) == len(site["views"])
    results = []
    for view, matrix in zip(site["views"], matrices):
        key = view["key"]
        assert matrix["key"] == key
        c = view["camera"]
        ref = folder / "02-标准视图" / view["name"]
        assert c == data(ref / "相机参数.json")
        w, h = c["分辨率"]
        v = np.array(c["位置"]) - c["目标"]
        v /= np.linalg.norm(v)
        up = np.array(c["上方向"])
        right = np.cross(up, v)
        axes = np.stack([right, up, v])
        mw = np.array(matrix["camera"]).reshape(4, 4).T
        mx = np.array(matrix["projection"]).reshape(4, 4).T
        factor = h / c["正交高度"]
        camera_error = max(
            abs(enu(mw[:3, 3]) - c["位置"]).max(),
            abs(axes - np.stack([enu(row) for row in mw[:3, :3].T])).max(),
            abs(mx[0, 0] * w / 2 - factor),
            abs(mx[1, 1] * h / 2 - factor),
        )
        # Recreate the source mask before lossy WebP compression, with the
        # original camera conventions. The stored WebP is also hash audited.
        pp = np.ascontiguousarray(
            (verts - c["目标"]) @ np.stack([right, -up, v]).T * factor
            + [(w - 1) / 2, (h - 1) / 2, 0],
            dtype=np.float32,
        )
        depth = np.full((h, w), -1e8, np.float32)
        original_rgb = np.empty((h, w, 3), np.uint8)
        original_rgb[:] = [237, 241, 242]
        draw(
            pp.ctypes.data,
            triangles.ctypes.data,
            palette.ctypes.data,
            len(triangles),
            w,
            h,
            depth.ctypes.data,
            original_rgb.ctypes.data,
        )
        mask = depth > -1e7
        pic = np.asarray(Image.open(dest / (key + ".png")).convert("RGBA"))
        live = pic[:, :, 3] > 127
        assert mask.shape == live.shape and live.any()
        diff = mask ^ live
        missed = (live & ~expanded(mask)) | (mask & ~expanded(live))
        outside = int(missed.sum())
        delta = np.abs(original_rgb.astype(np.int16) - pic[:, :, :3])
        # A rasterizer can miss a subpixel sliver such as a thin railing.
        # Keep every anomaly for review. No global pixel fraction cutoff.
        approved = identical and camera_error < 0.000001 and outside == 0
        measurements = dict(
            机位=key,
            三角形=int(len(triangles)),
            机位误差=float(camera_error),
            模型像素=int(mask.sum()),
            实测像素=int(live.sum()),
            原图像素=data(ref / "特征描述.json")["前景像素"],
            轮廓像素差=int(diff.sum()),
            超出邻域=outside,
            交集色差均值=round(float(delta[mask & live].mean()), 4),
            投影上界像素=round(0.0008 * factor, 6),
            通过=bool(approved),
        )
        results.append(measurements)
        if outside or int(uid) in (8, 10, 339, 369):
            # Retain all discrepant samples, including possible edge flicker.
            Image.fromarray(mask).save(dest / (key + "-ref.png"))
            marks = np.zeros((h, w, 3), np.uint8)
            marks[diff] = [240, 194, 47]
            marks[missed] = [236, 22, 24]
            Image.fromarray(marks).save(dest / (key + "-diff.png"))
    return dict(
        地点=uid,
        名称=original["名称"],
        面材质一致=bool(identical),
        三角形摘要=hashlib.sha256(decoded.tobytes()).hexdigest(),
        投影=results,
    )


rows = []
for site in plan:
    if len(sys.argv) > 2 and site["id"] not in sys.argv[2:]:
        continue
    row = compare(site)
    rows.append(row)
    if len(rows) % 30 == 0 or not row["面材质一致"] or len(sys.argv) > 2:
        print(
            row["地点"],
            row["面材质一致"],
            [r["超出邻域"] for r in row["投影"]],
            flush=True,
        )
summary = out / ("comparison.json" if len(rows) == len(plan) else "sample.json")
summary.write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
views = [v for p in rows for v in p["投影"]]
print(
    "地点",
    len(rows),
    "网格与色板一致",
    sum(r["面材质一致"] for r in rows),
    "投影",
    len(views),
    "无异常",
    sum(v["通过"] for v in views),
    "一像素邻域外差异",
    sum(v["超出邻域"] for v in views),
)
