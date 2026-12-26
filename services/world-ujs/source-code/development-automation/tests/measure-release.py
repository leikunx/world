"""Measure all frozen C checks. Use decoded output rendered with dataset-tools/render.mjs."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re

import numpy as np
from PIL import Image, ImageChops

SERVICE = Path(__file__).resolve().parents[3]
DATA = SERVICE / "test/dataset"


def read(path):
    return json.loads(path.read_bytes())


def bounds(path):
    with Image.open(path) as im:
        if im.size != (1920, 1080) or im.format != "WEBP":
            raise ValueError(path)
        delta = ImageChops.difference(im.convert("RGB"), Image.new("RGB", im.size, (224, 235, 242)))
        return delta.convert("L").point(lambda x: 255 if x > 18 else 0).getbbox()


def outside_frame(vertices, shot, index):
    """A missing silhouette alone does not distinguish a scene change from a render error.
    Only accept a miss if every decoded vertex lies beyond one common frustum plane.
    The renderer uses the archived centre/axes and a symmetric orthographic projection.
    """
    v = shot["views"][index]
    h = v["height"]
    scale = np.array([h*8/9, h/2, shot["span"]])
    axes = np.array([v["right"], v["up"], v["dir"]])
    local = (vertices - shot["center"]) @ axes.T / scale
    for axis, name in enumerate(("横向", "纵向", "深度")):
        low, high = float(local[:, axis].min()), float(local[:, axis].max())
        if low > 1.00001 or high < -1.00001:
            return dict(轴=name, 裁剪范围=[-1, 1], 实际范围=[round(low, 6), round(high, 6)],
                        顶点数=len(vertices))
    return None


def measure(directory, sizes, p, shots, mesh):
    pid = p["编号"]
    root = DATA / p["目录"]
    cameras = sorted((root / "02-标准视图").iterdir())
    results = []

    def record(test, expected, actual, location):
        row = dict(地点=pid, 编号=test["编号"], 维度=test["维度"], 等级="C", 状态="未验证",
                   机位=location, 单位=test["单位"], 容差=test["容差"], 基准=expected)
        if not actual:
            row["理由"] = "尚未定位到校园，未进入客户端" if pid not in sizes else "未提取有效轮廓"
        else:
            error = max(abs(a - b) for a, b in zip(actual, expected, strict=True))
            row.update(状态="通过" if error <= test["容差"] else "失败",
                       实测=actual, 最大误差=round(error, 7))
        results.append(row)

    for i, camera in enumerate(cameras):
        test, = read(camera / "验收标准.json")
        expected = list(map(int, re.search(r"\((\d+), (\d+), (\d+), (\d+)\)", test["预期"]).groups()))
        value = bounds(directory / str(int(pid)) / f"{i}.webp") if pid in sizes else None
        record(test, expected, value, camera.name)
        if value is None and pid in sizes:
            shot = shots[pid]
            vertices = np.concatenate([mesh[o["start"]:o["start"]+o["count"], :3]
                                       for o in shot["objects"]])
            proof = outside_frame(vertices, shot, i)
            if proof:
                results[-1].update(状态="失败", 实测=proof,
                                   理由="未提取有效轮廓。解码几何整体越过同一裁剪平面，不能匹配基准框。")
    for test in read(root / "06-验收标准/空间精度.json"):
        record(test, test["基准"], sizes.get(pid), "三轴包围尺寸")
    if len(cameras) != p["视角"]:
        raise ValueError(pid)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    folder = args.directory.resolve()
    sizes = read(folder / "decoded.json")["sizes"]
    shots = {str(s["id"]).zfill(3): s for s in read(folder / "plan.json")}
    mesh = np.memmap(folder / "campus.bin", dtype="<f4", mode="r").reshape(-1, 4)
    with ThreadPoolExecutor(max_workers=4) as workers:
        chunks = workers.map(lambda p: measure(folder, sizes, p, shots, mesh), read(DATA / "索引.json")["地点"])
        rows = [row for chunk in chunks for row in chunk]
    for dimension in ["结构", "空间"]:
        active = [r for r in rows if r["维度"] == dimension]
        print(dimension, {s: sum(r["状态"] == s for r in active) for s in ("通过", "失败", "未验证")})
    (folder / "model.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
