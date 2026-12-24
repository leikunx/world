"""Evaluate an immutable set of observations against the Siming test cases.

The archive of map.xmu.edu.cn is deliberately local. The three measured visual
bits are explicit, shot-bound human or assisted observations. Do not infer
them from the presence of an object in the source code.
"""

import argparse
import hashlib
import json
import math
import re
import subprocess
from collections import Counter, defaultdict
from fractions import Fraction
from pathlib import Path

from projection import position_error

SERVICE = Path(__file__).resolve().parents[4]
DATA = SERVICE / "test/dataset"
SCORE = SERVICE.parents[1] / ".agents/skills/world-verify-and-refine/scripts/score.mjs"
DIMENSIONS = ("结构", "材质", "环境", "交互", "空间")
LEVELS = (600, 700, 800, 850, 870, *range(900, 1000, 10), *range(991, 1000))
LIVE = "https://world-xmu.leikunx.com"


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(data, stream, ensure_ascii=False, indent=2, allow_nan=False)
        stream.write("\n")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def passed(ok):
    if ok is None:
        return "未验证"
    return "通过" if ok else "失败"


def mean(values):
    return sum(values) / len(values) if values else None


def summarize(rows, levels):
    for row in rows:
        require(row["状态"] in ("通过", "失败", "未验证", "不适用"), "Unknown outcome")
        require(
            row["维度"] in DIMENSIONS and row["等级"] in ("S", "A", "B", "C", "D", "E"),
            "Unknown criterion",
        )
    applicable = [
        row for row in rows if row["等级"] in levels and row["状态"] != "不适用"
    ]
    tested = [row for row in applicable if row["状态"] != "未验证"]
    scores = {}
    sites = {}
    for dim in DIMENSIONS:
        groups = defaultdict(list)
        for row in tested:
            if row["维度"] == dim:
                groups[row["地点"]].append(row["状态"] == "通过")
        values = [Fraction(100 * sum(v), len(v)) for v in groups.values()]
        if values:
            scores[dim] = mean(values)
            sites[dim] = len(values)
    full = len(tested) == len(applicable)
    exact = mean(list(scores.values())) if full else None
    return {
        "得分": float(exact) if exact is not None else None,
        "精确值": str(exact) if exact is not None else None,
        "适用": len(applicable),
        "已测": len(tested),
        "通过": sum(v["状态"] == "通过" for v in tested),
        "覆盖地点": len({row["地点"] for row in applicable}),
        "维度": {key: float(value) for key, value in scores.items()},
        "分母": sites,
    }


def levels_reached(result, previous=None):
    if not result["精确值"]:
        return []
    current = 10 * Fraction(result["精确值"])
    if previous is not None and not previous["精确值"]:
        return []
    prior = 10 * Fraction(previous["精确值"]) if previous else 0
    return [level for level in LEVELS if prior < level <= current]


def capture(path, revision):
    run = read(path / "run.json")
    done = read(path / "complete.json")
    require(
        run["revision"] == done["revision"] == revision, "Capture revision mismatch"
    )
    require(
        not any(done.get(k) for k in ("issues", "failed", "errors")),
        "Browser reported errors",
    )
    require(run.get("seed", 377507) == 377507, "Seed drift")
    return run, done


def inspect_frame(frame, target, sources, folder):
    key = frame["key"]
    camera = frame["camera"]
    require(frame["name"] == key + ".jpg", key)
    require(frame["reference"] == sources["摘要"], key + " photo mismatch")
    require(digest(folder / frame["name"]) == frame["sha256"], key + " pixels changed")
    ready = (
        frame["angle"] == target["角度"]
        and frame["scene"] == target["入口"]
        and frame["light"] == target["光照预设"]
        and frame["buffer"] == target["分辨率"] == list(frame["viewport"].values())
        and frame["state"]["quality"] == "high"
        and frame["state"]["buildings"] == frame["state"]["materials"] == "ready"
        and abs(camera["fov"] - target["垂直视野度"]) < 0.001
        and abs(camera["near"] - target["裁面米"][0]) < 0.001
        and abs(camera["far"] - target["裁面米"][1]) < 0.005
        and all(
            math.dist(camera[a], target[b]) < 0.001
            for a, b in (("position", "位置"), ("target", "目标"), ("up", "上方向"))
        )
    )
    return ready


def shot_observations(folder, review, revision, view_index):
    run, done = capture(folder, revision)
    require(
        run["mode"] == "high&still=4k" and run["profile"]["dpr"] == 1,
        "Rendering profile drift",
    )
    require(
        done["count"] == len(run["keys"]) == len(view_index), "Incomplete photo set"
    )
    require(set(run["keys"]) == set(view_index), "Photograph IDs differ")
    judged = read(review)
    require(judged["revision"] == revision, "Review belongs to a different revision")
    require(judged["criteria"] == digest(DATA / "断言清单.json"), "Criteria changed")
    require(set(judged["shots"]) == set(view_index), "Missing photo reviews")
    result = {}
    for key, (target, source) in view_index.items():
        shot = read(folder / (key + ".json"))
        require(shot["key"] == key, key)
        ready = inspect_frame(shot, target, source, folder)
        row = judged["shots"][key]
        require(shot["sha256"] == row["sha256"], key + " stale review")
        require(
            re.fullmatch("[01?]{3}", row["verdict"]) and row["note"].strip(),
            "Review " + key,
        )
        result[key] = {
            "image": shot["name"],
            "digest": shot["sha256"],
            "source": source["路径"],
            "sourcePage": source["来源"],
            "date": source.get("日期原文"),
            "name": source["场景"],
            "verdict": row["verdict"] if ready else "???",
            "note": row["note"] if ready else "相机或画面就绪条件不符，需重新采集",
            "pose": target["位置"],
            "size": target["分辨率"],
            "light": target["光照预设"],
        }
    return run, done, result


def dataset():
    index = read(DATA / "索引.json")
    contract = read(DATA / "评分约定.json")
    require(tuple(contract["档位十分制整数"]) == LEVELS, "Release ladder changed")
    require(contract["版本"] == index["版本"], "Registry version mismatch")
    require(tuple(contract["维度"]) == DIMENSIONS, "Dimension drift")
    ids = {p["编号"]: p for p in index["地点"]}
    require(len(ids) == len(index["地点"]) > 0, "Duplicate site")
    files = {}
    for item in index["资料清单"]:
        p = (SERVICE / item["路径"]).resolve()
        require(
            p.is_relative_to(SERVICE) and item["路径"] not in files,
            "Invalid source path",
        )
        require(digest(p) == item["摘要"], "Source changed " + str(p))
        files[item["路径"]] = item
    views, model, rules, anchors = {}, {}, {}, {}
    linked = defaultdict(set)
    for i, place in ids.items():
        folder = DATA / place["目录"]
        info = read(folder / "地点.json")
        require(
            info["编号"] == i and info["分区"] == place["分区"], "Index mismatch " + i
        )
        place["位置"] = info["位置"]
        for anchor in info["目录入口"]:
            require(anchor["键"] not in anchors, "Duplicate marker")
            anchors[anchor["键"]] = i
        items = read(folder / "01-真实资料/资料来源.json")
        sources = {v["编号"]: v for v in items}
        require(len(sources) == len(items), "Duplicate source " + i)
        for item in items:
            if item["等级"] != "E":
                require(
                    files[item["路径"]]["摘要"] == item["摘要"],
                    item["编号"] + " source",
                )
                linked[item["路径"]].add(i)
        tests = read(folder / "06-验收标准/公共判据.json")["判据"]
        for view in sorted((folder / "02-标准视图").iterdir()):
            if not view.is_dir():
                continue
            camera = read(view / "相机参数.json")
            ref = read(view / "特征描述.json")["参考图"][0]
            require(digest(SERVICE / ref["路径"]) == ref["摘要"], str(view))
            key = camera["机位键"]
            source = sources[ref["来源"]]
            if source["等级"] == "A":
                require(key not in views and ref["路径"] == source["路径"], key)
                views[key] = (camera, source)
            else:
                require(source["等级"] == "C" and key not in model, key)
                model[key] = ref
            tests += read(view / "验收标准.json")
        cases = read(folder / "07-测试用例/回归测试.json")
        case_ids = {v for c in cases for v in c["断言"]}
        require(len(tests) == place["断言"], i + " wrong number of tests")
        for test in tests:
            key = (i, test["编号"])
            require(
                key not in rules and test["等级"] == sources[test["来源"]]["等级"],
                str(key),
            )
            require(
                test["等级"] in "DE" or test["编号"] in case_ids,
                "Unreferenced " + str(key),
            )
            rules[key] = test
    for name, item in files.items():
        require(set(item["地点"]) == linked[name], "Reverse link " + name)
    rows = read(DATA / "断言清单.json")
    require(
        len(rules) == len(rows) == len({(v["地点"], v["编号"]) for v in rows}),
        "Incomplete register",
    )
    for row in rows:
        test = rules[row["地点"], row["编号"]]
        require(
            all(row[k] == test[k] for k in ("等级", "来源", "维度", "预期")),
            row["编号"] + " drift",
        )
        row["状态"] = "未验证"
    return index, contract, ids, views, model, rows, anchors, rules


def load_routes(folder, revision):
    run, done = capture(folder, revision)
    paths = {r["编号"]: r for r in read(DATA / "路线.json")}
    require(set(run["routes"]) == paths.keys(), "Route list changed")
    results = {r["name"]: r for r in done["results"]}
    expected = {id + "-" + mode for id in paths for mode in ("out", "back")}
    require(
        set(results) == expected and len(done["results"]) == len(expected),
        "Incomplete routes",
    )
    for key, result in results.items():
        id, direction = key.split("-")
        route = paths[id]
        leg = read(folder / (key + ".json"))
        require(
            leg["revision"] == revision
            and all(leg[k] == v for k, v in result.items() if k != "separateReturn"),
            key,
        )
        stops = route["路段"][0]
        a, b = stops["起点"], stops["终点"]
        if direction == "back":
            a, b = b, a
        require([leg["from"], leg["to"]] == [a["编号"], b["编号"]], key + " endpoints")
        require(
            len(leg["frames"]) >= 2
            and all((folder / f).is_file() for f in leg["frames"]),
            key + " route photos",
        )
        samples = leg["trace"]
        reached = (
            leg["result"] == "抵达"
            and all(t["travel"] == "walk" for t in samples)
            and samples[-1]["hint"] == "已抵达 · " + leg["label"]
            and not samples[-1]["mode"]
            and math.dist(samples[0]["position"], a["入口米"]) <= 3
            and math.dist(leg["after"]["position"], b["入口米"]) <= 3
            and (samples[-1]["clock"] - samples[0]["clock"]) <= route["超时秒"] * 1000
        )
        require(reached == result["pass"], "Inconsistent walk outcome " + key)
        result["nameCN"] = route["名称"]
        result["guide"] = samples[0]["guide"]
        result["evidence"] = bool(route["证据"]) and direction == "out"
        result["endPosition"] = leg["after"]["position"]
        result["continuous"] = not result.get("separateReturn", False)
        result["traceDigest"] = digest(folder / (key + ".json"))
    return run, results


def load_model(directory, revision, views):
    if not directory:
        return {}
    data = read(directory / "summary.json")
    require(data["revision"] == revision, "Wrong model observation revision")
    items = {r["code"]: r for r in data["results"]}
    require(
        len(items) == len(data["results"]) and items.keys() == views.keys(),
        "Incomplete model comparison",
    )
    for k, item in items.items():
        require(item["source"] == views[k]["摘要"] and 0 <= item["f1"] <= 1, k)
        require((directory / (k + ".webp")).is_file(), "Missing difference " + k)
    return items


def evaluate(args):
    revision = args.revision
    require(re.fullmatch("[0-9a-f]{40}", revision), "Expected a full commit ID")
    index, contract, ids, views, models, rows, anchors, rules = dataset()
    photos, done, shots = shot_observations(args.photos, args.review, revision, views)
    walk, results = load_routes(args.walk, revision)
    pins, measured = capture(args.pins, revision)
    for field in ("site", "browser", "seed"):
        require(
            pins[field] == photos[field] == walk[field],
            "Inconsistent captures " + field,
        )
    points = {row["key"]: row for row in measured["results"]}
    require(
        len(points) == len(measured["results"]) and points.keys() == anchors.keys(),
        "Missing directory items",
    )
    edges = load_model(args.model, revision, models)
    archive = args.archive
    for src in read(DATA / "坐标系统.json")["校图核验文件"]:
        require(
            digest(archive / src["相对位置"]) == src["摘要"],
            "Local source changed " + src["相对位置"],
        )
    regions = read(archive / "archive/boundaries.json")
    offset = read(archive / "review/calibration.json")["offset"]
    for row in rows:
        key, kind = row["键"], row["入口"]
        rule = rules[row["地点"], row["编号"]]
        if kind == "导览":
            shot = shots[key]
            bit = shot["verdict"][DIMENSIONS.index(row["维度"])]
            row.update(
                状态=passed(None if bit == "?" else bit == "1"),
                说明=shot["note"],
                摘要=shot["digest"],
            )
        elif kind == "图签":
            pin = points[key]
            file = args.pins / (key + ".json")
            details = read(file)
            require(
                details["position"] == pin["position"] and len(details["pair"]) == 2,
                "Insufficient observations " + key,
            )
            delta = position_error(row, pin, regions, offset)
            ok = delta <= rule["容差"] if pin["error"] <= 0.25 else None
            row.update(
                状态=passed(ok),
                误差米=delta,
                残差米=pin["error"],
                图签=pin["name"],
                摘要=digest(file),
            )
        elif kind == "步行":
            leg = results[key]
            require(leg["evidence"] and leg["to"] == row["地点"], key)
            row.update(
                状态=passed(leg["pass"]), 说明=leg["result"], 摘要=leg["traceDigest"]
            )
        elif kind == "沙盘" and edges:
            edge = edges[key]
            row.update(
                状态=passed(edge["f1"] >= rule["下限"]),
                F1=edge["f1"],
                摘要=edge["image"],
            )
        else:
            require(kind in ("沙盘", "待核"), "Unknown case " + key)
    args.output.mkdir(exist_ok=False)
    path = args.output / "实测断言.json"
    write(path, rows)
    official = json.loads(subprocess.check_output(["bun", str(SCORE), str(path)]))
    write(args.output / "逐点评分.json", official)
    local = defaultdict(list)
    for row in rows:
        local[row["地点"]].append(row)
    require({p["地点"] for p in official} == ids.keys(), "Incomplete official results")
    for p in official:
        for name, levels in (("现实", "SAB"), ("模型", "C")):
            result = summarize(local[p["地点"]], levels)
            theirs = p[name]
            require(all(theirs[k] == result[k] for k in ("已测", "适用")), p["地点"])
            for key, value in {**result["维度"], "综合分": result["得分"]}.items():
                actual = theirs[key]
                require(
                    actual == value
                    or (
                        actual is not None
                        and value is not None
                        and math.isclose(actual, value, abs_tol=1e-10)
                    ),
                    p["地点"],
                )

    def aggregate(bucket):
        all_rows = [row for i in bucket for row in local[i]]
        return {
            "地点数": len(bucket),
            "现实": summarize(all_rows, "SAB"),
            "模型": summarize(all_rows, "C"),
            "实拍地点": sum(ids[i]["实拍机位"] > 0 for i in bucket),
        }

    zones = {
        zone: aggregate([i for i, p in ids.items() if p["分区"] == zone])
        for zone in contract["分区"]
    }
    require(sum(z["地点数"] for z in zones.values()) == len(ids), "Incomplete zones")
    overall = aggregate(ids)
    data = {
        "版本": revision,
        "来源": photos["site"],
        "开始": photos["start"],
        "浏览器": photos["browser"],
        "设备": photos["profile"]["gpu"],
        "种子": photos["seed"],
        "数据集": index["版本"],
        "标准摘要": digest(DATA / "断言清单.json"),
        "评审摘要": digest(args.review),
        "结果摘要": digest(path),
        "分区": zones,
        "全区": overall,
        "已达档位": levels_reached(overall["现实"]),
        "行程": list(results.values()),
        "实景": shots,
        "地点": list(ids.values()),
        "实景结束": done["end"],
        "路线结束": read(args.walk / "complete.json")["end"],
        "结果统计": Counter(row["状态"] for row in rows),
    }
    write(args.output / "报告.json", data)
    print(
        json.dumps(
            {k: data[k] for k in ("版本", "全区", "已达档位", "结果统计")},
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision")
    for key in ("photos", "walk", "pins", "review", "archive", "model", "output"):
        parser.add_argument("--" + key, required=key != "model", type=Path)
    evaluate(parser.parse_args())
