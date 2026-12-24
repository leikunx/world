"""Stable site IDs shared by the survey and the independently built runtime.
1–368 are the published SJTU-Minhang v11 atlas numbers, never array offsets.
"""

import json
from pathlib import Path

SERVICE = Path(__file__).resolve().parents[2]
SOURCE = "https://github.com/xiaoxiaowilliamwang/SJTU-Minhang"
COMMIT = "9ae9991bc9352909fdadd58c4515de5422d61e37"
VERSION = "闵行-ENU-v11"
EXTRAS = [
    (
        369,
        "w160630448",
        "思源湖",
        "水系",
        "water_2 siyuan_walk siyuan_jets siyuan_sails siyuan_yanyun w292024319",
        ["思源湖畔", "湖心", "Siyuan Lake"],
        "南岸栈道、弯曲的水际线、燕云亭和湖心三帆的空间关系。",
    ),
    (
        370,
        "welcome11",
        "思源门迎宾花坛",
        "校园地标",
        "siyuan-flowerbed siyuan-welcome",
        ["思源门花坛", "上海交通大学欢迎您"],
        "条形花台、校名石与旗杆。检查南北两端的台阶和东侧绕行空间。",
    ),
    (
        371,
        "main-library-plaza",
        "主图书馆前广场",
        "广场",
        "main-library-plaza",
        ["主图广场"],
        "主馆南侧平台、台阶及广场铺装边界。",
    ),
    (
        372,
        "w130800047",
        "捭阖塘与九曲桥",
        "水系",
        "water_6 third-waterfront",
        ["同德湖", "九曲桥", "捭阖塘"],
        "三餐南侧的折线木桥、滨水平台及水面。",
    ),
    (
        373,
        "third-street",
        "文俊路三餐段",
        "道路",
        "third-street third-east",
        ["文俊路"],
        "餐厅东侧步行道、路沿和车行道的关系。",
    ),
    (
        374,
        "siyuan-court",
        "菁菁堂广场",
        "广场",
        "siyuan-court",
        ["思源门前场"],
        "门前开敞铺地和东西两侧的路界。",
    ),
    (
        375,
        "siyuan-stop",
        "思源门巴士站",
        "校园服务",
        "siyuan-stop",
        ["思源门站牌"],
        "独立站牌、牌面和支柱。与菁菁堂西侧车站分开。",
    ),
    (
        376,
        "w130800051",
        "涵泽湖",
        "水系",
        "water_5 hanze10-terrace",
        ["涵泽湖畔"],
        "湖面、逸夫楼一侧的石栏和弯曲岸线。",
    ),
    (
        377,
        "siyuan-connectors",
        "思源湖东岸步道",
        "道路",
        "siyuan-connectors",
        ["东岸连道"],
        "湖东侧的步道和教学楼前的交接处。",
    ),
    (
        378,
        "S4-crossing-03",
        "思源南路通道",
        "道路",
        "S4-crossing-03",
        ["高架下通道"],
        "高架桥下的通行带、侧壁与桥墩。",
    ),
]
ROUTES = [
    (
        "新生报到",
        "步行",
        [339, 370, 343, 369],
        "桥拱、中央花台与吊杆、迎宾牌、旗台东侧步道、仰思坪、湖岸",
    ),
    (
        "沿湖散步",
        "步行",
        [341, 155, 369, 342, 17],
        "临水护栏、燕云亭柱廊、三帆、饮水思源碑北侧台阶、包图前场",
    ),
    (
        "自习后就餐",
        "骑行",
        [10, 371, 373, 8],
        "主图踏步、广场坡道、文俊路、人行横道、三餐入口",
    ),
    ("东区上课", "骑行", [340, 23, 22, 10], "凯旋门柱、东中院内庭、东下院、主图南入口"),
    (
        "东门来访",
        "驾车",
        [24, 347, 348, 349],
        "金水桥、东门岗亭、致远湖双桥、电院草坪边道、标识",
    ),
    (
        "文体活动",
        "步行",
        [345, 4, 7, 339],
        "田径场外沿、霍体门廊、菁菁堂台阶、思源门校内侧",
    ),
    ("午间散心", "步行", [8, 373, 372, 234], "文俊路路缘、木栈道和九曲桥栏杆、店面"),
    (
        "远眺校园",
        "飞行",
        [339, 369, 10, 8, 359],
        "门楼、湖面、图书馆屋顶、三餐前场、南体看台和跑道",
    ),
]
KEYS = {
    339: "gate",
    369: "lake",
    10: "library",
    8: "dining3",
    370: "welcome",
    343: "lawn",
    372: "lotus",
    155: "pavilion",
    7: "jingjing",
    17: "bao",
    23: "east",
    24: "east-gate",
    340: "south-gate",
    344: "sails",
    342: "monument",
    166: "lee",
    359: "stadium",
    341: "west",
    2: "dining1",
    277: "dining2",
    5: "dining4",
    349: "sjtu",
    347: "zhiyuan",
    376: "hanze",
}
# ENU and north-clockwise yaw, lifted from web/app.js scene presets and
# adjusted on the same model for the wider World camera. See resources/LICENSE.
POSES = {
    339: [-353.34, -592.33, -0.355, 0.105],
    369: [-448, -371, 0.081, 0.015],
    8: [
        -139.911 + 0.93295848427 * 49.3 - 0.35998398107 * 35.2,
        365.971 + 0.35998398107 * 49.3 + 0.93295848427 * 35.2,
        -1.772,
        0.191,
    ],
    10: [296, 297.392, -0.369, 0.213],
    341: [-516.6, -309.8, 0.501, -0.091],
    370: [-382.285139, -487.938947, -0.813119, -0.045],
    371: [303, 277, -0.403, 0.16],
    372: [
        -139.911 + 0.93295848427 * 23.92 + 0.35998398107 * 19.41,
        365.971 + 0.35998398107 * 23.92 - 0.93295848427 * 19.41,
        -0.372,
        0.06,
    ],
    373: [-102, 393, -0.35, 0.04],
    374: [-345, -616, -0.355, 0.06],
    375: [-384, -487, -0.41, 0.06],
    6: [-375, -213, 0.955, 0.29],
    15: [-369, -305, 1.14, 0.22],
    14: [-398, -389.1, 1.214, 0.115],
    25: [-556, -245, 0.51, 0.114],
    17: [-442.98, -180.8, 0.004, 0.156],
    342: [-413, -188.6, -0.493, 0.057],
    155: [-395, -319, -0.846, 0.151],
    343: [-420, -425, -0.077, 0.12],
    344: [-433, -194, -3.116, 0.042],
    274: [221.458, 260.039, -0.494, 0.088],
}


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def world(ref):
    script = (ref / "web/data.js").read_text(encoding="utf-8")
    return json.JSONDecoder().raw_decode(script.split("window.CAMPUS=", 1)[1])[0]


def catalogue(meshes, data):
    atlas = load(SERVICE / "not-code/resources/atlas10.json")
    assert sorted(a["number"] for a in atlas) == list(range(1, 369))
    for num, key, name, category, parts, aliases, note in EXTRAS:
        atlas.append(
            dict(
                number=num,
                id=key,
                group=category,
                name=name,
                alias=aliases,
                parts=parts.split(),
                note=note,
            )
        )
    for p in atlas:
        num, key = p["number"], p["id"]
        p["slug"] = KEYS.get(num, key)
        boxes = [meshes[k]["box"] for k in p["parts"]]
        low = [min(b[0][i] for b in boxes) for i in range(3)]
        high = [max(b[1][i] for b in boxes) for i in range(3)]
        p["bounds"] = [low, high]
        p["center"] = [(a + b) / 2 for a, b in zip(low, high)]
        if num == 339:
            p["center"] = [-360.988, -571.699, 4.1]  # bridge arch, excluding outer road
        poses = data["views10"].get(key) or data["views9"].get(key)
        pose = (
            POSES.get(num)
            or (poses and poses["pose"])
            or data["views8"].get(key)
            or data["streetViews10"].get(key)
        )
        if not pose:
            pose = next(
                (
                    s["pose"]
                    for s in data["views10"].values()
                    if s["place"] == key and not s.get("altitude")
                ),
                None,
            )
        p["pose"] = pose[:4] if pose else None
    return atlas
