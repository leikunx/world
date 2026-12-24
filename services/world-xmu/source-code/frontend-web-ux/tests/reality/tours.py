"""Verify supplemental tour records and actual WebGL cameras. No visual grading."""

import argparse
import math
from pathlib import Path

from evaluate import DATA, DIMENSIONS, digest, read, require
from PIL import Image


def register():
    tours = read(DATA / "专项索引.json")
    require(tours["首测断言摘要"] == digest(DATA / "断言清单.json"), "Baseline drift")
    places = {r["编号"]: DATA / r["目录"] for r in read(DATA / "索引.json")["地点"]}
    index = {}
    for slug, item in tours["场景"].items():
        base = places[item["地点"]]
        camera = read(base / item["机位"])
        sources = read(base / "01-真实资料/资料来源.json") + read(base / item["来源"])
        ids = {s["编号"] for s in sources}
        for s in sources:
            for image in s.get("图像", []):
                require(
                    len(image["摘要"]) == 64 and image["来源"], "Unknown photograph"
                )
                ids.add(image["编号"])
        rules = read(base / item["标准"])["逐项"]
        case = read(base / item["用例"])
        views = camera["机位"]
        require(slug == camera["入口"] and case["入口"] == "/?scene=" + slug, slug)
        require(len(rules) == len(case["断言"]) == len(set(case["断言"])), slug)
        require([r["编号"] for r in rules] == case["断言"], "Missing assertions")
        keys = {v["机位键"] for v in views}
        require(len(keys) == len(views) and {r["机位键"] for r in rules} == keys, slug)
        require(len({tuple(v["位置"] + v["目标"]) for v in views}) == len(views), slug)
        for r in rules:
            require(r["来源"] in ids and r["等级"] in tuple("SABCDE"), r["编号"])
            require(r["维度"] in DIMENSIONS and r["预期"] and r["限制"], r["编号"])
        for i, lens in enumerate(views, 1):
            require(lens["角度"] == i and 0 < lens["垂直视野度"] < 180, slug)
            require(
                math.isclose(math.dist(lens["目标"], lens["位置"]), 1, abs_tol=1e-4),
                slug,
            )
        index[slug] = camera, case
    return index


def check_tour(index, folder, revision):
    run = read(folder / "run.json")
    slug = run["slug"]
    camera, case = index[slug]
    require(
        run["revision"] == revision and not run["errors"], "Wrong build or page errors"
    )
    width, height = camera["分辨率"]
    require(
        run["profile"] == "desktop"
        and run["viewport"] == {"width": width, "height": height},
        "Use the reference viewport",
    )
    require(run["seed"] == camera["种子"], "Seed changed")
    require(len(camera["机位"]) == len(run["visits"]), "Partial tour " + slug)
    seen = set()
    for view, frame in zip(camera["机位"], run["visits"], strict=True):
        key = view["机位键"]
        file = folder / f"{view['角度']:03d}.jpg"
        require(frame == read(file.with_suffix(".json")), "Changed capture " + key)
        require(frame["title"] == view["名称"] and frame["angle"] == view["角度"], key)
        require(
            frame["exposure"] == view["光照预设"]
            and frame["state"]["quality"] == camera["质量"],
            key,
        )
        require(
            all(frame["state"].get(k) == "ready" for k in case["就绪"]),
            "Missing resources " + key,
        )
        require(frame["sha256"] == digest(file) and frame["sha256"] not in seen, key)
        seen.add(frame["sha256"])
        with Image.open(file) as image:
            require(image.size == (width, height), key)
            image.verify()
        pose = frame["camera"]
        for k, v in (("position", "位置"), ("target", "目标"), ("up", "上方向")):
            require(math.dist(pose[k], view[v]) < 0.001, key + " " + k)
        require(abs(pose["fov"] - view["垂直视野度"]) < 0.001, key + " fov")
        require(
            math.dist((pose["near"], pose["far"]), view["裁面米"]) < 0.005,
            key + " clip",
        )
    return slug


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision")
    parser.add_argument("folders", type=Path, nargs="+")
    args = parser.parse_args()
    index = register()
    checked = {check_tour(index, f, args.revision) for f in args.folders}
    require(len(checked) == len(args.folders), "Duplicate tour")
    for name in sorted(checked):
        print(name, len(index[name][0]["机位"]), "个实测机位一致，视觉另验")
