"""Make the immutable model reference set, never from a client build.
Run with extracted mesh directory, upstream checkout, and an empty output root.
"""

from catalogue import SERVICE, SOURCE, COMMIT, VERSION, ROUTES, catalogue, load, world
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import csv
import ctypes
import hashlib
import json
import math
import sys

import numpy as np
from PIL import Image
from pyproj import Geod, Proj

ORIGINAL = "not-code/resources/"
LICENSE = "SJTU-Minhang © 2026 xiaoxiaowilliamwang & contributors · CC BY 4.0。地图 © OpenStreetMap contributors · ODbL 1.0。食堂题字 Jucember · CC BY-SA 3.0。见 NOTICE.md"
HISTORY = dict(
    版本="v11.0.0",
    采集日期="2026-12-24",
    拍摄日期=None,
    适用起止=None,
    最后核实日期="2026-12-24",
    替代版本=None,
)
AXES = "WGS84 等距方位投影，原点 121.43°E 31.025°N，X 东 Y 北 Z 上，米"
FACES = ("南侧", "北侧", "西侧", "东侧", "俯视")
MAIN = {339, 369, 10, 8}
P0 = {p for _, _, ids, _ in ROUTES for p in ids}
REVIEW = {
    339: "两侧分叉白拱、拉杆、校徽正反、中央花坛两侧可通行",
    369: "确认湖心帆、燕云亭、南岸木步道和北岸水陆分界",
    8: "文俊路一侧屋檐外挑、门厅退台、入口踏步及侧街",
    10: "核对多翼屋顶、南廊柱列、天井、入口踏步和连廊净空",
}


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )


def photo(source, target, title, altitude, azimuth, size, near):
    vertices, triangles, color, raster = source
    w, h = size
    view = np.array(
        [
            math.sin(azimuth) * math.cos(altitude),
            math.cos(azimuth) * math.cos(altitude),
            math.sin(altitude),
        ]
    )
    right = np.array([-math.cos(azimuth), math.sin(azimuth), 0.0])
    up = np.cross(view, right)
    projected = (vertices - target) @ np.stack([right, -up, view]).T
    radius = np.max(np.abs(projected), 0)
    scale = max(radius[1], radius[0] * h / w) * 2.16
    if near:
        scale = 18.0
    distance = max(2 * scale, radius[2] + 1)
    points = np.ascontiguousarray(
        projected * (h / scale) + [(w - 1) / 2, (h - 1) / 2, 0], np.float32
    )
    depth = np.full((h, w), -1e8, dtype=np.float32)
    rgb = np.empty((h, w, 3), "u1")
    rgb[:] = (237, 241, 242)
    raster(
        points.ctypes.data,
        triangles.ctypes.data,
        color.ctypes.data,
        len(triangles),
        w,
        h,
        depth.ctypes.data,
        rgb.ctypes.data,
    )
    occupied = depth > -1e7
    if occupied.sum() < w * h * 0.00015:
        raise ValueError((title, "insufficient visible pixels", occupied.sum()))
    camera = dict(
        位置=(target + view * distance).round(6).tolist(),
        目标=target.round(6).tolist(),
        上方向=up.round(8).tolist(),
        投影="正交",
        正交高度=round(scale, 6),
        分辨率=[w, h],
        裁面=[0.01, round(distance + radius[2] + 5, 3)],
        镜头偏移=[0, 0],
        畸变="无",
        环境="隔离列名网格，sRGB 原色，左上方固定漫射光，无雾。仅用于模型轮廓检查。",
    )
    return Image.fromarray(rgb), camera, int(occupied.sum())


def read_mesh(raw, blocks, keys, raster):
    xyz, tri, colors, offset = [], [], [], 0
    for k in keys:
        with np.load(raw / blocks[k]["file"]) as mesh:
            v = mesh["vertices"]
            xyz.append(v)
            tri.append(mesh["faces"] + offset)
            colors.append(mesh["materials"][mesh["indices"]])
            offset += len(v)
    return (
        np.concatenate(xyz),
        np.concatenate(tri).astype("<i4"),
        np.concatenate(colors),
        raster,
    )


def make_one(p, places, base, raw, blocks, raster):
    n = p["number"]
    id_ = f"{n:03d}"
    name = p["name"]
    folder = base / (id_ + "-" + name)
    key = p["id"]
    parts = p["parts"]
    source = read_mesh(raw, blocks, parts, raster)
    low, high = np.array(p["bounds"])
    target = (low + high) / 2
    deck = p["group"] in ("水系", "运动场地", "广场", "道路") or (high - low)[
        2
    ] < 0.052 * max(high - low)
    # Match the gate and principal facades. Else use geographic directions,
    # not a conjectural front elevation derived from an arbitrary wall.
    yaw = {
        339: math.pi - 0.355,
        10: math.pi - 0.368,
        8: math.pi / 2 - 0.368,
        340: math.pi - 0.355,
    }.get(n, math.pi)
    names = (
        ("校外正面", "校内背面", "西侧", "东侧", "俯视")
        if n in (339, 340)
        else (("入口侧", "背侧", "左侧", "右侧", "俯视") if n in (10, 8) else FACES)
    )
    if n == 8:
        names = ("文俊路侧", "背侧", "南侧", "北侧", "俯视")
    depth = math.radians(27 if deck else 0)
    directions = [
        (names[i], depth, yaw + da)
        for i, da in enumerate((0, math.pi, math.pi / 2, -math.pi / 2))
    ]
    directions.append((names[4], math.pi / 2, math.pi))
    if n in P0:
        directions.extend(
            [
                ("入口方向斜俯", 0.51, yaw + 0.56),
                ("反向斜俯", 0.48, yaw - 2.57),
                ("东侧高位", 0.94, yaw - 0.74),
            ]
        )
    if n == 339:
        directions.extend(
            [("拱梁正面特写", 0, yaw), ("拱梁内侧特写", 0, yaw + math.pi)]
        )
    sources = [
        dict(
            编号="工程",
            等级="C",
            路径=ORIGINAL + "SHA256SUMS.txt",
            工程="SJTU-Blender/Minhang.blend",
            对象=parts,
            帧=1,
            授权=LICENSE,
            **HISTORY,
        ),
        dict(编号="实测", 等级="E", 说明="缺少独立实测尺寸与现状核对"),
    ]
    if n <= 368:
        sources.append(
            dict(
                编号="图鉴",
                等级="C",
                路径=ORIGINAL + "atlas10.json",
                对象=key,
                授权=LICENSE,
                **HISTORY,
            )
        )
    table, links, counts = [], [], []
    for i, (title, alt, az) in enumerate(directions, 1):
        near = "特写" in title
        point = np.array(p["center"]) if near else target
        image, camera, count = photo(
            source,
            point,
            title,
            alt,
            az,
            (1440, 900) if n in MAIN else (960, 600) if n in P0 else (512, 320),
            near,
        )
        title = f"{i:02d}-{title}"
        path = folder / "02-标准视图" / title
        view_id = f"V{i:02d}"
        path.mkdir(parents=True, exist_ok=True)
        pic = path / "模型投影.webp"
        image.save(pic, quality=92 if n in P0 else 86, method=3)
        trace = "test/dataset/" + pic.relative_to(base).as_posix()
        links.append(trace)
        counts.append(count)
        sources.append(
            dict(
                编号=view_id,
                等级="C",
                路径=trace,
                原始来源="工程",
                授权=LICENSE,
                摘要=hashlib.sha256(pic.read_bytes()).hexdigest(),
                **HISTORY,
            )
        )
        write(path / "相机参数.json", camera)
        write(
            path / "特征描述.json",
            dict(
                观察点=[p["note"], title + "的边缘、材质分区和开口"],
                参考图=[dict(路径=trace, 来源=view_id)],
                前景像素=count,
            ),
        )
        write(
            path / "验收标准.json",
            [
                dict(
                    编号=view_id + "-轮廓",
                    维度="结构",
                    来源=view_id,
                    预期=f"{name}在{title}隔离投影与参考图同向，边缘偏移不超过一个像素加坐标量化误差，复核可见开口。",
                )
            ],
        )
        table.append(
            f"| {view_id} | [{title}](02-标准视图/{title}/模型投影.webp) | C | 待验收 |"
        )
    pos = [round(x, 4) for x in p["center"]]
    near_ids = sorted(
        (q for q in places if q != p), key=lambda q: math.dist(q["center"][:2], pos[:2])
    )[:3]
    write(
        folder / "地点.json",
        dict(
            编号=id_,
            名称=name,
            类型=p["group"],
            父地点=None,
            别名=p["alias"],
            坐标系=AXES,
            坐标版本=VERSION,
            位置=pos,
            范围=np.round([low, high], 4).tolist(),
            网格键=parts,
            原作标识=key,
            方向="以各机位参数为准，俯视北向上",
            等级="C",
            实测误差=None,
        ),
    )
    write(folder / "01-真实资料/资料来源.json", sources)
    write(
        folder / "03-建筑结构/几何与材质.json",
        [
            dict(
                属性="东西、南北、垂直包围盒跨度",
                值=(high - low).round(4).tolist(),
                单位="米",
                等级="C",
                来源="工程",
            ),
            dict(
                属性="模型识别点",
                值=p["note"],
                等级="C",
                来源="图鉴" if n <= 368 else "工程",
            ),
            dict(属性="现实高程及建筑净空", 值=None, 单位="米", 等级="E", 来源="实测"),
        ],
    )
    write(
        folder / "04-周边环境/相邻地点.json",
        [
            dict(
                编号=f"{q['number']:03d}",
                名称=q["name"],
                等级="C",
                平面距离米=round(math.dist(q["center"][:2], pos[:2]), 2),
                依据="模型中心直线距离，非步行距离",
            )
            for q in near_ids
        ],
    )
    action = dict(
        编号="选址",
        角色="访客",
        起点="白模全校视图",
        终点=id_,
        前置="使用空白测试存档",
        动作=[
            "搜索原作编号 " + key,
            "选择地点",
            "切换到沙盘",
            "在落点进入漫游",
            "向前一步",
        ],
        超时秒=25,
        断言=["定位", "切换", "落地"],
        失败表现="选错单体、机位跳动或进入障碍物",
    )
    write(folder / "05-交互场景/选址.json", action)
    write(
        folder / "06-验收标准/共用.json",
        [
            dict(编号="定位", 维度="空间", 来源="工程", 预期="相机指向所选地点范围内"),
            dict(
                编号="切换",
                维度="交互",
                预期="焦点和显示宽度变化不超过 0.1 米，依据同一机位浮点序列化，浏览不写漫游存档",
            ),
            dict(
                编号="落地",
                维度="交互",
                预期="室外落点可站立，下一步不落水或穿墙，转身可返回",
            ),
        ],
    )
    write(
        folder / "07-测试用例/回归.json",
        [
            dict(
                编号="复测",
                场景="选址",
                入口="/sky-view?place=" + p["slug"],
                断言=action["断言"],
                等待="模型就绪后操作，停稳后核对",
                失败证据=["输入顺序", "相机参数", "截图和落点"],
            )
        ],
    )
    routes = ["R%02d" % j for j, (_, _, ids, _) in enumerate(ROUTES, 1) if n in ids]
    (folder / "README.md").write_text(
        f"""# {name}

{p["group"]} · 在白模中搜索 `{key}`，切换沙盘，选择室外落点。

{p["note"]} 数据来自 [SJTU-Minhang v11]({SOURCE}/releases/tag/v11.0.0) 的 {", ".join(parts)}。方向取模型米制坐标，俯视北向上。{REVIEW.get(n, "按相机逐一核对可见特征。")}

| 编号 | 投影视图 | 证据 | 状态 |
|---|---|---|---|
{chr(10).join(table)}

{"、".join(routes) if routes else "单点检查"}。参见选址动作和回归用例。投影隐藏未列名的网格，光色经简化。现场尺寸、现状、通行权及室内开放情况待补证。[核验记录](../../../not-code/validation.md)
""",
        encoding="utf-8",
    )
    return (
        dict(
            编号=id_,
            目录=folder.name,
            别名=p["alias"],
            来源键=key,
            状态="待验收",
            优先级="P0" if n in P0 else "P2",
            路线=routes,
        ),
        links,
        min(counts),
    )


def geography(data, base):
    projection = Proj(data["projection"])
    with (SERVICE / ORIGINAL / "verification.csv").open(encoding="utf-8-sig") as f:
        markers = list(csv.DictReader(f))
    a, b = markers[:2]
    control = []
    for row in markers:
        p = projection(float(row["lon"]), float(row["lat"]))
        error = math.dist(p, (float(row["x_m"]), float(row["y_m"])))
        assert error < 0.002, (row, error)
        control.append(
            dict(名称=row["label"], 编号=row["sjtu_marker"], 反算误差米=round(error, 6))
        )
    a, b = markers[2], markers[3]
    distance = Geod(ellps="WGS84").inv(
        float(a["lon"]), float(a["lat"]), float(b["lon"]), float(b["lat"])
    )[2]
    local = math.hypot(
        float(a["x_m"]) - float(b["x_m"]), float(a["y_m"]) - float(b["y_m"])
    )
    assert abs(distance - local) < 0.01
    write(
        base / "坐标系统.json",
        dict(
            版本=VERSION,
            原点=data["origin"],
            轴向=AXES,
            单位="米",
            投影=data["projection"],
            地理配准状态="原作校图摘录点位为近似 WGS84。复核转换精度，未实测。场景水平面高程为工程相对值。",
            局部转游戏="东、上、负北",
            游戏转局部="X、负Z、Y",
            边界=data["boundary"],
            复核点=control,
            留出距离=dict(
                端点=[a["label"], b["label"]],
                大地线米=distance,
                工程米=local,
                来源="verification.csv",
            ),
        ),
    )


def run(raw, ref, base):
    if base.exists() and any(base.iterdir()):
        raise SystemExit(
            "Generate into a new directory. Never replace an accepted baseline."
        )
    data = world(ref)
    blocks = load(raw / "meshes.json")
    places = catalogue(blocks, data)
    assert len(set(p["id"] for p in places)) == len(places)
    roles = ["新生", "在校生", "访客", "校友"]
    write(
        base / "用户角色.json",
        [
            dict(编号=f"U{i}", 名称=r, 依据="体验假设，无个人数据")
            for i, r in enumerate(roles)
        ],
    )
    routes = []
    scenarios = []
    for i, (label, mode, ids, facilities) in enumerate(ROUTES, 1):
        key = f"R{i:02d}"
        actions = [
            f"在{places[ids[0] - 1]['name']}开始{mode}",
            "按序通过沿途设施，转身核对遮挡",
            "原路返回并停止",
        ]
        routes.append(
            dict(
                编号=key,
                名称=label,
                优先级="P0",
                地点=[f"{n:03d}" for n in ids],
                交通方式=mode,
                坐标版本=VERSION,
                路段=[dict(从=f"{a:03d}", 至=f"{b:03d}") for a, b in zip(ids, ids[1:])],
                沿途设施=[
                    dict(名称=f, 等级="P0", 依据="影响方向辨认或通行，继承 " + key)
                    for f in facilities.split("、")
                ],
                动作=actions,
                超时秒=1800,
                判据=[
                    "双向连续运动，无瞬移、穿墙、穿地或水面误行",
                    "停稳后刷新并恢复位置",
                ],
                状态="待游戏复测",
                频率="假设，未调查",
            )
        )
        for j, need in enumerate([label, "返程辨认" + places[ids[0] - 1]["name"]]):
            scenarios.append(
                dict(
                    编号=f"S{i:02d}-{j}",
                    用户角色=f"U{((i - 1) + j) % 4}",
                    路线=key,
                    需求=need,
                    方向=["去程", "返程"][j],
                    依据="由模型地点和浏览器漫游需求推演，使用频率未知",
                )
            )
    write(base / "日常场景.json", scenarios)
    write(base / "路线.json", routes)
    geography(data, base)
    ids = {p["id"] for p in places}
    candidates = []
    for obj in data["areas"] + data["pois"]:
        if obj.get("name") and obj["id"] not in ids and obj["id"] != "s4-4":
            candidates.append(
                dict(
                    来源键=obj["id"],
                    名称=obj["name"],
                    类型=obj["kind"],
                    来源=SOURCE + "/blob/" + COMMIT + "/web/data.js",
                    下一步="消歧同名位置并核对是否有独立结构，未计入正式地点",
                )
            )
    write(base / "候选地点.json", candidates)
    raster = ctypes.CDLL(str((raw / "project.so").resolve())).project
    raster.argtypes = [ctypes.c_void_p] * 3 + [ctypes.c_int] * 3 + [ctypes.c_void_p] * 2
    raster.restype = None
    rows, files = [], []
    with ThreadPoolExecutor(5) as pool:
        for row, links, pixels in pool.map(
            lambda p: make_one(p, places, base, raw, blocks, raster), places
        ):
            rows.append(row)
            files.extend(
                dict(路径=f, 地点=[row["编号"]], 用途="C 级模型投影") for f in links
            )
            print(row["目录"], len(links), pixels, flush=True)
    for item in sorted((SERVICE / ORIGINAL).iterdir()):
        use = [
            r["编号"]
            for r in rows
            if item.name != "atlas10.json" or int(r["编号"]) <= 368
        ]
        if item.name == "verification.csv":
            with item.open(encoding="utf-8-sig") as src:
                keys = {r["osm_id"] for r in csv.DictReader(src)}
            use = [r["编号"] for r in rows if r["来源键"] in keys]
        files.append(
            dict(
                路径=ORIGINAL + item.name,
                地点=use,
                用途="原作图鉴、许可、发布校验或点位核查",
                摘要=hashlib.sha256(item.read_bytes()).hexdigest(),
            )
        )
    write(
        base / "索引.json",
        dict(
            版本=1,
            地点=rows,
            资料清单=files,
            待定位="见候选地点.json",
            重复项=[
                "按图鉴地标合并分区副本和同一网格的不同机位",
                "s4-4 对应思源南路通道 378",
            ],
            排除项=["未单独计入道路片段、同一栋楼的招牌与窗户、层级模型和植被实例"],
            模型=SOURCE + "/releases/tag/v11.0.0",
            地图=SOURCE + "/tree/" + COMMIT + "/gis",
            授权=LICENSE,
        ),
    )


if __name__ == "__main__":
    run(*map(Path, sys.argv[1:]))
