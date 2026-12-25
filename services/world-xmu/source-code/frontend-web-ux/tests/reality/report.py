"""Write an entirely local, single-file report and version index.

Only a completed production verification can append a released milestone.
Temporary candidates are never entered in the release history.
"""

import argparse
import base64
import io
import json
import re
from collections import defaultdict
from html import escape
from pathlib import Path

from evaluate import (
    DATA,
    DIMENSIONS,
    LEVELS,
    LIVE,
    SERVICE,
    dataset,
    digest,
    levels_reached,
    read,
    require,
    summarize,
)
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
STAGES = {"baseline": "线上基线", "candidate": "本地候选", "release": "已发布"}
PROOF = (
    "根构建",
    "浏览器",
    "性能",
    "路线复核",
    "回滚准备",
    "GitHub",
    "线上版本",
    "健康检查",
    "线上实玩",
    "延迟指标",
)


def e(text):
    return escape(str(text), quote=True)


def fmt(number, digits=2):
    return "—" if number is None else f"{number:.{digits}f}"


def tier(n):
    return f"{n / 10:g}"


def percent(a, b):
    return "—" if not b else fmt(100 * a / b, 1) + "%"


def image(path, size=(850, 545), quality=82):
    with Image.open(path) as im:
        obj = ImageOps.exif_transpose(im)
        obj.thumbnail(size, Image.Resampling.LANCZOS)
        buffer = io.BytesIO()
        obj.convert("RGB").save(buffer, format="WEBP", quality=quality, method=3)
        return "data:image/webp;base64," + base64.b64encode(buffer.getvalue()).decode()


def figure(url, text):
    return f'<figure><img class="plate" alt="{e(text)}" loading="lazy" src="{url}"><figcaption>{e(text)}</figcaption></figure>'


def page(title, contents):
    css = (HERE / "report.css").read_text(encoding="utf-8")
    return f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>{e(title)} · 厦大漫游</title><style>{css}</style></head><body>{contents}</body></html>"""


def heading(i, text):
    return f'<h2><span class="section-no">{i:02d}</span>{e(text)}</h2>'


def table(keys, rows):
    head = "".join(f"<th scope='col'>{e(k)}</th>" for k in keys)
    body = "".join(
        "<tr>" + "".join(f"<td>{item}</td>" for item in row) + "</tr>" for row in rows
    )
    return (
        '<div class="tablebox"><table><thead><tr>'
        + head
        + "</tr></thead><tbody>"
        + body
        + "</tbody></table></div>"
    )


def rail(reached):
    nxt = next((v for v in LEVELS if v not in reached), None)
    return (
        '<div class="rail">'
        + "".join(
            f'<span class="pill {"hit" if v in reached else "next" if v == nxt else ""}">{tier(v)}</span>'
            for v in LEVELS
        )
        + "</div>"
    )


def result(text, good):
    return f'<b class="{"good" if good else "bad"}">{e(text)}</b>'


def summary_stats(data):
    all = data["全区"]
    reality, model = all["现实"], all["模型"]
    walk = data["行程"]
    return (
        '<div class="stats">'
        + "".join(
            f"<div><small>{e(header)}</small><strong>{numerator}</strong> <span>/ {denominator}</span><small>{e(bottom)}</small></div>"
            for header, numerator, denominator, bottom in (
                (
                    "现实证据覆盖 · 地点",
                    reality["覆盖地点"],
                    all["地点数"],
                    "至少一个可核属性 · " + percent(reality["覆盖地点"], all["地点数"]),
                ),
                (
                    "实拍对照 · 地点",
                    all["实拍地点"],
                    all["地点数"],
                    f"{len(data['实景'])} 个导览机位 · "
                    + percent(all["实拍地点"], all["地点数"]),
                ),
                (
                    "实走通过 · 单程",
                    sum(p["pass"] for p in walk),
                    len(walk),
                    "含正反向和功能回归",
                ),
                (
                    "沙盘模型一致性",
                    fmt(model["得分"]),
                    "100",
                    f"轮廓测试 {model['已测']} / {model['适用']} · 单列",
                ),
            )
        )
        + "</div>"
    )


def by_area(data, prev):
    rows = []
    for zone, detail in data["分区"].items():
        score = detail["现实"]
        model = detail["模型"]
        metrics = [fmt(score["维度"].get(d), 1) for d in DIMENSIONS]
        changes = []
        if prev:
            old = prev["分区"][zone]["现实"]["得分"]
            changes = [
                fmt(old),
                fmt(score["得分"] - old)
                if old is not None and score["得分"] is not None
                else "—",
            ]
        rows.append(
            [
                e(zone),
                f"{score['覆盖地点']} / {detail['地点数']}",
                detail["实拍地点"],
                *metrics,
                *changes,
                "<b>" + fmt(score["得分"]) + "</b>",
                fmt(model["得分"]),
            ]
        )
    return table(
        [
            "区域",
            "有证据 / 登记",
            "实拍",
            *DIMENSIONS,
            *(["前版", "变化"] if prev else []),
            "现实",
            "模型",
        ],
        rows,
    )


def detail_table(rows, by_id):
    ordered = sorted(
        (r for r in rows if r["入口"] == "图签" and r["状态"] != "通过"),
        key=lambda r: -r["误差米"],
    )
    if not ordered:
        return "<p>所有有依据的图签均位于注册容差内。</p>"
    return table(
        ["图签", "所属分区", "参照", "距参照（米）", "图签键"],
        [
            [
                e(v["图签"]),
                e(by_id[v["地点"]]["分区"]),
                v["区域"],
                fmt(v["误差米"]),
                e(v["键"]),
            ]
            for v in ordered
        ],
    )


def selection(name, desc, zones):
    return (
        f'<select id="{name}" aria-label="{desc}"><option value="">全部分区</option>'
        + "".join(f"<option>{e(zone)}</option>" for zone in zones)
        + "</select>"
    )


def make_gallery(data, rows, by_id, photos):
    panels = {}
    by_key = defaultdict(list)
    for r in rows:
        if r["入口"] == "导览":
            by_key[r["键"]].append(r)
    for key, values in sorted(by_key.items(), key=lambda p: p[1][0]["照片序号"]):
        first = values[0]
        shot = data["实景"][key]
        src = photos / shot["image"]
        require(digest(src) == shot["digest"], key)
        panels[key] = {
            "key": key,
            "number": first["照片序号"],
            "zone": by_id[first["地点"]]["分区"],
            "criteria": [
                r["预期"]
                for r in sorted(values, key=lambda r: DIMENSIONS.index(r["维度"]))
            ],
            "origin": shot["sourcePage"],
            "photo": image(SERVICE / shot["source"]),
            "observed": image(src),
            **{
                k: shot[k]
                for k in ("name", "verdict", "note", "date", "pose", "size", "light")
            },
        }
    packed = json.dumps(panels, ensure_ascii=False, separators=(",", ":")).replace(
        "<", "\\u003c"
    )
    return f"""<section id="comparison">{heading(3, "实拍与游戏对照")}
<p>用原片观察可见特征，按相同的游戏导览机位复测。实拍光心、畸变和部分拍摄年份未知，构图只作近似配对。点击图片可放大。</p>
<div class="controls">{selection("gallery-area", "按分区选择照片", data["分区"])}
<select id="gallery-status" aria-label="对照状态"><option value="">全部机位</option><option value="gap">仅有差异</option></select>
<select id="shot-select" aria-label="选择机位"></select><small id="gallery-count"></small>
<button id="last">上一组</button><button id="next">下一组</button></div>
<div id="gallery" class="box"><h3 id="caption" aria-live="polite"></h3>
<div class="columns"><figure><img class="plate" id="source" alt="实景"><figcaption>实拍原片 · A 级</figcaption></figure>
<figure><img class="plate" id="observed" alt="游戏"><figcaption>游戏实测 · {e(data["版本"][:12])}</figcaption></figure></div>
<div id="checks"></div><small id="citation"></small><small id="pose"></small></div>
<script type="application/json" id="plates">{packed}</script></section>"""


def walks(data, notes, folder):
    legs = {r["name"]: r for r in data["行程"]}
    lines = []
    for route in read(DATA / "路线.json"):
        key = route["编号"]
        a, b = legs[key + "-out"], legs[key + "-back"]
        ok = a["pass"] and b["pass"] and b["continuous"]
        head = result("双向通过" if ok else "未通过", ok)
        detail = ""
        for text, t in [("去程", a), ("返程", b)]:
            require(
                digest(folder / (t["name"] + ".json")) == t["traceDigest"],
                "Walk trace changed",
            )
            start = t["guide"]
            if not t["continuous"]:
                text += "（另设起点）"
            detail += f"<p><b>{text}</b> · {result(t['result'], t['pass'])} · {e(start)} · {fmt(t['seconds'], 1)} 秒 · 终点偏差 {fmt(t['endError'])} 米</p>"
            frames = t["frames"]
            detail += (
                '<div class="trio">'
                + "".join(
                    figure(image(folder / frames[n], (480, 300), 76), label)
                    for n, label in [
                        (0, "出发"),
                        (len(frames) // 2, "途中"),
                        (-1, "停止"),
                    ]
                    if label != "途中" or len(frames) > 2
                )
                + "</div>"
            )
        warn = notes.get(key, "沿途设施仍需复核。")
        lines.append(
            f'<details {"" if ok else "open"}><summary><span class="badge">{head}</span>{key}　{e(route["名称"])}</summary><div class="detail"><p>{e(warn)}</p>{detail}</div></details>'
        )
    return "".join(lines)


def places(data, rows, per_place):
    grouped = defaultdict(list)
    for row in rows:
        grouped[row["地点"]].append(row)
    locations = []
    for p in data["地点"]:
        i = p["编号"]
        item = per_place[i]
        real, model = item["现实"], item["模型"]
        tests = []
        status = set()
        buttons = {}
        if not real["适用"]:
            status.add("unknown")
        if p["实拍机位"]:
            status.add("photo")
        for t in grouped[i]:
            text = t["预期"]
            if t["等级"] in "SAB" and t["状态"] == "失败":
                status.add("failed")
            if t["入口"] == "图签":
                text += f" · 距参照 {fmt(t['误差米'])} 米"
            if t["入口"] == "沙盘":
                text = "沙盘轮廓匹配 F1 · " + fmt(t.get("F1"), 4)
            if t["入口"] == "导览":
                buttons[t["键"]] = (
                    f'<button data-shot="{e(t["键"])}">对照 {t["照片序号"]:03d}</button>'
                )
            label = t["状态"]
            badge = result(label, label == "通过") if label != "未验证" else "待核"
            tests.append(f"<li>{badge}　{e(t['编号'])}　{e(text)}</li>")
        name = p["目录"]
        tags = " ".join([name, p["类型"], *p["别名"], *buttons.keys()])
        brief = "　".join(d + " " + fmt(real[d], 1) for d in DIMENSIONS)
        locations.append(f"""<details data-zone="{e(p["分区"])}" data-words="{e(tags)}" data-state="{",".join(sorted(status))}">
<summary><span class="badge">现实 {fmt(real["综合分"])}　模型 {fmt(model["综合分"])}</span>{e(name)}</summary>
<div class="detail"><b>{e(p["分区"])} · {e(p["类型"])} · {e(p["优先级"])}</b>
<p>{brief}</p><small>现实执行 {real["已测"]} / {real["适用"]}　模型执行 {model["已测"]} / {model["适用"]}</small>
<div class="controls">{"".join(buttons.values())}</div><p>{e(" ".join(p["待补"]))}</p>
<ul class="results">{"".join(tests)}</ul></div></details>""")
    return f"""<section id="sites">{heading(7, "逐地点验收")}
<p>按名称、编号、别名或导览机位键检索。展开查看五项得分、待补资料及全部断言。只有地图依据的地点仅有空间分。</p>
<div class="controls"><input type="search" id="query" placeholder="例如 颂恩楼、思源谷、001" aria-label="搜索地点">
{selection("area", "按分区筛选地点", data["分区"])}
<select id="result" aria-label="按依据或结果筛选"><option value="">全部地点</option><option value="failed">有现实差异</option><option value="photo">有实拍对照</option><option value="unknown">缺现实断言</option></select>
<button id="reset">重置</button><small id="counter" aria-live="polite"></small></div>
<div id="placedata">{"".join(locations)}</div></section>"""


def model_panel(data, rows, sky, edges):
    model = data["全区"]["模型"]
    text = f"""<section id="model">{heading(6, "沙盘与 Blender 母版")}
<p>模型一致性单列，独立地点等权。{model["适用"]} 个正交视角中，已测 {model["已测"]}，通过 {model["通过"]}。全图边缘在 3 像素内双向匹配，F1 至少为 0.70 即通过。灰度、光影和树列也会影响轮廓。</p>"""
    if not edges:
        return text + "<p>本次未完成全部模型对照，暂不计模型综合分。</p></section>"
    summary = read(edges / "summary.json")
    meta = read(sky / "complete.json")
    require(
        summary["revision"] == meta["revision"] == data["版本"]
        and len(summary["results"]) == meta["count"] == model["适用"]
        and not meta["issues"],
        "Model capture mismatch",
    )
    measured = {row["键"]: row for row in rows if row["入口"] == "沙盘"}
    refs = {
        read(path / "相机参数.json")["机位键"]: path / "Blender参考图.webp"
        for path in (f.parent for f in DATA.glob("*/02-标准视图/*/Blender参考图.webp"))
    }
    samples = set()
    for zone in data["分区"]:
        candidates = [p for p in data["地点"] if p["分区"] == zone]
        place = max(candidates, key=lambda v: v["实拍机位"])
        samples.add(place["编号"] + "-2")
    text += "<small>左为原始模型，中为游戏沙盘，右为轮廓差分。红色表示原模型独有的边缘，青色表示游戏画面独有的边缘。每区展示一个机位，所有分数可在逐地点验收中查阅。</small>"
    for key in sorted(samples):
        shot = sky / (key + ".png")
        require(digest(shot) == measured[key]["摘要"], "Model image changed")
        p = next(v for v in data["地点"] if v["编号"] == key.split("-")[0])
        plates = "".join(
            figure(image(file, (530, 380), 80), title)
            for file, title in [
                (refs[key], "Blender 4.5.18"),
                (shot, "游戏沙盘"),
                (edges / (key + ".webp"), "轮廓差分"),
            ]
        )
        text += f'<details><summary>{e(p["分区"])} · {e(p["目录"])} · {key}　F1 {fmt(measured[key]["F1"], 4)}</summary><div class="detail trio">{plates}</div></details>'
    return text + "</section>"


def metric_panel(ratings):
    parts = []
    for name in DIMENSIONS:
        score = ratings["维度"].get(name)
        count = ratings["分母"].get(name, 0)
        parts.append(
            f'<div class="metric"><span>{name}</span><div class="track">'
            f'<div class="{"low" if (score or 0) < 80 else ""}" style="width:{score or 0:.4f}%"></div></div>'
            f"<b>{fmt(score)}</b><small>{count} 处</small></div>"
        )
    return "".join(parts)


def listing(items):
    return "<ul>" + "".join(f"<li>{e(row)}</li>" for row in items) + "</ul>"


def differences(rows, earlier):
    older = {(r["地点"], r["编号"]): r for r in earlier}
    diff = []
    for r in rows:
        kind = r["等级"]
        if kind not in "SABC":
            continue
        last = older[(r["地点"], r["编号"])]
        require(
            all(last[k] == r[k] for k in ("等级", "维度", "预期", "入口", "键")),
            "Assertion identity changed",
        )
        if last["状态"] != r["状态"]:
            diff.append(
                [
                    e(r["地点"]),
                    e(r["编号"]),
                    kind,
                    e(r["维度"]),
                    e(last["状态"]),
                    result(r["状态"], r["状态"] == "通过"),
                    e(r["预期"]),
                ]
            )
    return (
        table(["地点", "断言", "证据", "维度", "上版", "本次", "判据"], diff)
        if diff
        else "<p>已登记断言的通过状态没有变化。</p>"
    )


def comparison(data, rows, previous, notes, stage):
    real = data["全区"]["现实"]
    before = previous["全区"]["现实"] if previous else None
    milestones = levels_reached(real, before)
    new = real["得分"]
    score_text = " / ".join(map(tier, milestones)) if milestones else "无"
    if previous:
        delta = new - before["得分"] if new is not None else None
        change = (
            f"相对 <code>{e(previous['版本'][:12])}</code>，现实得分从 {fmt(before['得分'], 4)} 变为 "
            f"{fmt(new, 4)}，变化 {fmt(delta, 4)} 分。"
        )
        change += (
            ("本次新增档位" if stage == "release" else "候选跨过的档位尚未发布，记录为")
            + " "
            + score_text
            + "。"
        )
    else:
        change = "首次实测，已达到 " + score_text + " 分，按基线登记，不重复发布。"
    number = "—" if new is None else fmt(new, 4)
    action = "本次主要变化" if previous else "首测发现"
    total = data["全区"]["地点数"]
    text = f"""<section id="scores">{heading(1, "得分与证据覆盖")}
<div class="cards"><div class="panel"><h3>现实证据得分　{number}</h3>
<small>横条为得分，右侧为每项有适用证据的地点数</small>
{metric_panel(real)}</div><div class="panel"><h3>{action}</h3>{listing(notes["变化"])}</div></div>
<div class="notice"><b>如何读这个分数</b>
<p>{real["已测"]:,} 项已测，{real["适用"]:,} 项适用，其中 {real["通过"]:,} 项通过。先在每个地点内对同一维度的断言等权计分，再平均该维度有依据的地点，最后对有依据的维度等权平均。地图定位只能说明图签的位置。交互项只有 {real["分母"].get("交互", 0)} 个地点有现实证据。</p>
<p>{total - real["覆盖地点"]} 处没有可计分的现实依据，{total - data["全区"]["实拍地点"]} 处缺少实拍对照。分数只代表已登记的可核属性，不能换算成整个校园的真实相似百分比。</p></div>
<div class="panel"><h3>版本档位</h3><p>{change}</p>{rail(data["已达档位"])}
<small>深绿表示本次实测达到，浅黄为下一档。以未舍入的分数判定。越过多档时只发布一次，每个档位登记同一版本。关键路线、资源或性能未通过时暂缓发布。</small></div></section>
<section id="regions">{heading(2, "分区结果")}
<p>按区内各项可核地点计算。各区证据覆盖不同，空白用「—」表示。总分直接按全校地点计算。</p>{by_area(data, previous)}
<small>实拍列按地点计数。右侧的模型一致性只与 Blender 母版比较。</small></section>"""
    return text


def validate_results(folder):
    info = read(folder / "报告.json")
    rows = read(folder / "实测断言.json")
    points = read(folder / "逐点评分.json")
    require(re.fullmatch("[0-9a-f]{40}", info["版本"]), "Invalid revision")
    require(
        info["结果摘要"] == digest(folder / "实测断言.json"), "Observations changed"
    )
    require(info["标准摘要"] == digest(DATA / "断言清单.json"), "Dataset changed")
    _, _, ids, _, _, checks, _, _ = dataset()
    require(info["地点"] == list(ids.values()), "Places or positions changed")
    require(
        len(rows) == len(checks)
        and all(
            all(r[k] == value for k, value in test.items() if k != "状态")
            for r, test in zip(rows, checks)
        ),
        "Wrong or incomplete observations",
    )
    require(len(points) == len(info["地点"]), "Incomplete detail")
    for levels, key in (("SAB", "现实"), ("C", "模型")):
        require(summarize(rows, levels) == info["全区"][key], "Score mismatch")
    require(info["已达档位"] == levels_reached(info["全区"]["现实"]), "Incorrect tiers")
    return info, rows, {row["地点"]: row for row in points}


def certify(stage, data, previous, notes):
    expected = data["版本"]
    require(notes["版本"] == expected, "Notes for another revision")
    require(
        re.fullmatch("[0-9a-f]{40}", notes["主分支"]), "Missing exact main revision"
    )
    require(
        notes["变化"] and notes["待办"] and notes["性能"], "Incomplete editorial record"
    )
    if stage != "candidate":
        require(
            data["来源"].rstrip("/") == LIVE, "Production record requires live capture"
        )
        require(notes["线上复核"] == expected, "Public identity mismatch")
        require(
            all(m["精确值"] for m in (data["全区"]["现实"], data["全区"]["模型"])),
            "Missing evidence",
        )
    if stage == "baseline":
        require(not previous, "A baseline has no prior release")
    if previous:
        require(
            data["标准摘要"] == previous["标准摘要"] and previous["版本"] != expected,
            "Invalid previous version",
        )
    if stage == "release":
        require(previous and notes["主分支"] == expected, "Missing release identity")
        require(notes["对照版本"] == previous["版本"], "Different previous release")
        require(
            levels_reached(data["全区"]["现实"], previous["全区"]["现实"]),
            "No new milestone",
        )
        require(
            all(leg["pass"] and leg["continuous"] for leg in data["行程"]),
            "Walking regression",
        )
        require(all(notes["验收"].get(k) for k in PROOF), "Missing release gate")
        require(
            all(isinstance(notes["验收"][k], str) for k in PROOF),
            "Missing gate details",
        )


def header(data, stage, photos):
    title = {
        "baseline": "首份线上基线",
        "candidate": "候选版本复测",
        "release": "线上版本复测",
    }[stage]
    cover = data["实景"]["core-1"]
    link = '<a href="index.html">版本记录</a>' if stage != "candidate" else ""
    return f"""<header id="top"><div class="wrap">
<div class="topline"><span class="brand"><b>厦大漫游</b> 思明校区</span><span>{e(data["数据集"])}　/　{e(data["版本"][:12])}</span></div>
<div class="hero"><div class="intro"><div class="kicker">{e(title)} · {e(data["开始"][:10])}</div><h1>思明实景复现报告</h1>
<div class="num">{fmt(data["全区"]["现实"]["得分"], 4)} <span>/ 100</span></div>
<p>按现实证据逐项验收　·　覆盖 {len(data["分区"])} 个分区</p>
<p>{e(STAGES[stage])}　/　{data["全区"]["地点数"]} 处地点　/　{len(data["行程"]) // 2} 条往返路线</p></div>
<figure><img class="plate" src="{image(photos / cover["image"], (1230, 850), 87)}" alt="芙蓉湖与嘉庚楼群游戏画面"><figcaption>游戏实测画面　/　芙蓉湖与嘉庚楼群 · core-1</figcaption></figure></div>
<nav>{link}<a href="#scores">得分依据</a><a href="#regions">分区</a><a href="#comparison">实景对照</a><a href="#walks">实走路线</a>
<a href="#map">图签</a><a href="#model">模型</a><a href="#sites">查地点</a><a href="#action">改进</a><a href="#proof">核验记录</a></nav>
</div></header>"""


def proof(data, notes, stage):
    gates = notes.get("验收", {})
    status = (
        table(["检查", "结果"], [[e(k), e(v)] for k, v in gates.items()])
        if gates
        else ""
    )
    lines = [
        ("阶段", STAGES[stage]),
        ("游戏版本", data["版本"]),
        ("访问来源", data["来源"]),
        ("比较用的 GitHub main", notes["主分支"]),
        ("运行浏览器", "Chrome " + data["浏览器"]),
        ("渲染设备", data["设备"]),
        ("实拍机位复测", "high · still=4k · DPR 1 · 随机种子 " + str(data["种子"])),
        ("实测开始（UTC）", data["开始"]),
        ("实拍机位完成（UTC）", data["实景结束"]),
        ("步行完成（UTC）", data["路线结束"]),
        ("数据集", data["数据集"]),
        ("断言 SHA-256", data["标准摘要"]),
        ("评审 SHA-256", data["评审摘要"]),
        ("结果 SHA-256", data["结果摘要"]),
    ]
    info = "".join(f"<li>{e(k)}　<code>{e(v)}</code></li>" for k, v in lines)
    return f"""<section id="proof">{heading(9, "核验记录")}
<div class="cards"><div class="panel"><h3>版本差异</h3>{listing(notes["分支差异"])}</div>
<div class="panel"><h3>运行条件与限制</h3>{listing(notes["性能"])}</div></div>
{status}<details><summary>版本、设备与校验和</summary><div class="detail"><ul class="results">{info}</ul></div></details>
<details><summary>如何复测</summary><div class="detail"><p>从仓库根目录检查数据。复测前核实游戏版本、浏览器、档案摘要和拍摄条件。线上版本变更后需在独立环境加载当时的构建，历史报告保留原运行记录。</p>
<pre><code>bun .agents/skills/world-build-test-dataset/scripts/check.mjs services/world-xmu/test/dataset
bun .agents/skills/world-verify-test-dataset/scripts/audit.mjs services/world-xmu
bun .agents/skills/world-verify-and-refine/scripts/score.mjs "$RUN/实测断言.json"</code></pre>
<p>RUN 指向独立评审目录。采集工具位于思明服务的 source-code/frontend-web-ux/tests/reality。依次用 capture、directory、walk、sandbox 获取同版本截图、图签、实走轨迹和沙盘，再用 contours.py、evaluate.py 和 report.py 比对。更换新截图后须重新核对实拍证据，不能直接沿用旧评审。</p></div></details></section>"""


def document(args, info, rows, per_place, prev, earlier, notes):
    keyed = {p["编号"]: p for p in info["地点"]}
    commands = (HERE / "report.js").read_text(encoding="utf-8")
    contents = header(info, args.stage, args.photos) + "<main>" + summary_stats(info)
    contents += comparison(info, rows, prev, notes, args.stage)
    contents += make_gallery(info, rows, keyed, args.photos)
    contents += f"""<section id="walks">{heading(4, "双向实走")}
<p>从起点用游戏寻路和键盘连续前进，去程结束后直接返程。去程失败时另设返程起点并标注。图片取自出发、途中与停止时刻。只有带现实证据的实走检查计入交互分，其余作为通行回归。</p>
{walks(info, notes.get("路线", {}), args.walk)}</section>
<section id="map">{heading(5, "图签位置偏差")}
<p>从两个方向读取沙盘中选中图签的投影，与校方地图选区或参考点比较。射线残差上限 0.25 米，校图对照容差 15.04 米。下表只列超出容差的项目，入口和建筑中心会有区别，需要结合实地资料甄别。</p>
{detail_table(rows, keyed)}</section>"""
    contents += model_panel(info, rows, args.sky, args.model)
    contents += places(info, rows, per_place)
    change = differences(rows, earlier) if prev else ""
    contents += f"""<section id="action">{heading(8, "差异与改进")}
<div class="cards"><div class="panel"><h3>下一步</h3>{listing(notes["待办"])}</div>
<div class="panel"><h3>待补证据</h3>{listing(notes["待补"])}</div></div>{change}</section>"""
    contents += proof(info, notes, args.stage)
    contents += f"""<footer>本地验收资料，图片与交互均已嵌入。实拍来源和日期见各组对照，请按原许可使用。　<a href="#top">返回顶部 ↑</a></footer>
</main><dialog id="zoom" aria-labelledby="zoom-name"><button id="dismiss" autofocus>关闭</button><b id="zoom-name"></b><img id="zoom-view" alt="放大图"></dialog><script>{commands}</script>"""
    return page(STAGES[args.stage] + " · " + info["版本"][:12], contents)


def write_text(path, text):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def ledger(directory):
    path = directory / "版本索引.json"
    return read(path) if path.is_file() else []


def supplements(directory):
    """Only show local inspection sheets that the author explicitly registered."""
    path = directory / "专项报告.json"
    if not path.is_file():
        return ""
    entries = read(path)
    if not entries:
        return ""
    cards = []
    for item in entries:
        name = item["文件"]
        dest = directory / name
        require(
            bool(re.fullmatch(r"[^/\\:?#%]+-[a-f0-9]{8,12}\.html", name))
            and dest.is_file()
            and not dest.is_symlink()
            and digest(dest) == item["摘要"],
            "Unverified inspection sheet",
        )
        cards.append(
            f'<a class="row" href="{e(name)}"><small>{e(item["范围"])}</small>'
            f"<h3>{e(item['标题'])}　↗</h3><p>{e(item['说明'])}</p></a>"
        )
    return (
        '<section id="inspections"><h2>专项实拍对照</h2>'
        "<p>逐张查看参考图、游戏画面和仍待确认的细节。专项采用各自标注的测试版本，单独验收，不计入上方档位。</p>"
        + "".join(cards)
        + "</section>"
    )


def refresh_index(directory, history):
    cards = []
    achieved = []
    for row in history:
        dest = directory / row["文件"]
        require(
            dest.parent == directory and digest(dest) == row["摘要"], "History changed"
        )
        achieved += row["档位"]
        credit = "、".join(map(tier, row["档位"])) or "独立功能更新"
        status = f"现实 {fmt(row['得分'], 4)}" if row["得分"] is not None else "未计分"
        cards.append(f"""<a class="history row" href="{e(dest.name)}"><div class="statline">
<span>{e(row["时间"][:10])}　{e(row["分类"])}　<code>{e(row["版本"][:12])}</code></span>
<strong>{status}</strong></div><h3>{e(row["标题"])}　↗</h3><p>{e(row["简述"])}</p>
<small>档位　{e(credit)}</small></a>""")
    require(list(LEVELS[: len(achieved)]) == achieved, "Non-contiguous release history")
    items = f"""<header><div class="wrap"><div class="kicker">厦门大学 · 校园漫游</div><h1>版本记录</h1>
<p class="intro">思明实景复测与四校区功能更新</p></div></header>
<main><section><h2>思明评分进度</h2>{rail(achieved)}<p>深绿为线上基线或已发布的分数档位。单独的功能更新不影响评分进度。</p></section>
<section><h2>按时间查看</h2>{"".join(reversed(cards))}</section>
{supplements(directory)}
<footer>每份报告可以单独打开。保留这一目录中的其他 HTML，可在离线状态下逐版查看。</footer></main>"""
    write_text(directory / "index.html", page("版本记录", items))
    write_text(
        directory / "版本索引.json",
        json.dumps(history, ensure_ascii=False, indent=2) + "\n",
    )


def publish(args):
    require(
        bool(args.sky) == bool(args.model),
        "Both rendered and model comparison folders are required",
    )
    info, rows, places_by_id = validate_results(args.run)
    prev, earlier, _ = (
        validate_results(args.previous) if args.previous else (None, None, None)
    )
    notes = read(args.notes)
    certify(args.stage, info, prev, notes)
    if args.stage != "candidate":
        require(args.sky is not None, "Missing model images")
    directory = args.output
    directory.mkdir(exist_ok=True, parents=True)
    history = ledger(directory)
    rated = [r for r in history if r["得分"] is not None]
    revision = info["版本"]
    target = directory / (STAGES[args.stage] + "-" + revision[:12] + ".html")
    if args.stage != "candidate":
        require(not target.exists(), "A production record already exists")
        if args.stage == "baseline":
            require(not history, "Baseline already recorded")
        else:
            require(
                rated
                and rated[-1]["版本"] == prev["版本"]
                and rated[-1]["结果"] == prev["结果摘要"],
                "Previous release does not match history",
            )
    html = document(args, info, rows, places_by_id, prev, earlier, notes)
    write_text(target, html)
    if args.stage != "candidate":
        history.append(
            {
                "文件": target.name,
                "版本": revision,
                "时间": notes["记录时间"],
                "分类": STAGES[args.stage],
                "标题": notes["标题"],
                "简述": notes["变化"][0],
                "摘要": digest(target),
                "结果": info["结果摘要"],
                "得分": info["全区"]["现实"]["得分"],
                "档位": levels_reached(
                    info["全区"]["现实"], prev["全区"]["现实"] if prev else None
                ),
            }
        )
        refresh_index(directory, history)
    print(target)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("stage", choices=STAGES)
    for name in (
        "run",
        "previous",
        "photos",
        "sky",
        "model",
        "walk",
        "notes",
        "output",
    ):
        cli.add_argument(
            "--" + name, type=Path, required=name not in ("previous", "model", "sky")
        )
    publish(cli.parse_args())
