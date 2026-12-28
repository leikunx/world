import { beforeStand, revisedGround } from "../edition";
import { isChengdeReserveSearch } from "../chengde-floors";
import { localStops } from "./local-stops";
import { clockPlaquePlace, isClockPlaqueSearch } from "./clock-plaque";
import { findPlace, line, rad, needed, type Place, type Point, type Footprint } from "../site";
import { neighbourhoods } from "../district/neighbourhoods";
import { heights } from "../massing";
import { internationalName, studentHall, westDining } from "../dining-places";
import { marketPlace, marketViews, marketId } from "../district/market-location";

export type District = "东广场" | "教学区" | "湖畔" | "运动区" | "南区" | "周边街区";
export type Category =
  | "校门"
  | "教学"
  | "室内"
  | "场馆"
  | "园景"
  | "生活"
  | "道路"
  | "小区"
  | "楼栋"
  | "学校";
export type Landmark = {
  no?: number;
  detail?: boolean;
  aliases?: string;
  alternate?: { pin: Place["pin"]; yaw: number };
  hit?: readonly [width: number, depth: number, height: number, yaw?: number];
  place: Place;
  area: District;
  category: Category;
  keywords: string;
  span: number;
  osm?: string;
  height?: number;
  outline?: Footprint;
  viewpoints: readonly [Point, Point, Point];
};
function extra(
  id: string,
  name: string,
  x: number,
  z: number,
  pin: Place["pin"],
  note: string,
): Place {
  return {
    id,
    name,
    x,
    z,
    heading: Math.atan2(pin[0] - x, z - pin[2]) / rad,
    pitch: 12,
    pin,
    note,
  };
}
// The original dormitory entry selects a group of three buildings.
// Only its individual members have a location number.
const numbers: Record<string, number> = {
  gate: 1,
  clock: 3,
  library: 4,
  sizhen: 5,
  walk: 6,
  lake: 8,
  chengde: 11,
  dacai: 12,
  international: 13,
  garden: 14,
  basketball: 16,
  track: 17,
  podium: 19,
  gym: 22,
  arts: 23,
  south: 24,
  dining: 25,
  staff: 29,
};
function record(
  place: string | Place,
  area: District,
  category: Category,
  id: number,
  span: number,
  keywords: string,
  sideA: Point,
  sideB: Point,
): Landmark {
  const p = typeof place === "string" ? findPlace(place)! : place;
  const osm = id ? "470178" + id : undefined;
  const outline = osm ? line(Number(osm)) : undefined;
  return {
    no: numbers[p.id],
    place: p,
    area,
    category,
    keywords,
    span,
    osm,
    outline,
    height: heights[id],
    viewpoints: [[p.x, p.z], sideA, sideB],
  };
}

// Ground positions follow the game's collision data. A viewpoint stays a visitor
// position, never the building centroid or a point in the lake.
export const catalog: Landmark[] = [
  record(
    "gate",
    "东广场",
    "校门",
    198,
    53,
    "书香路 正门 东校门 主入口",
    [169, -24.4],
    [169, -43.6],
  ),
  record(
    "clock",
    "教学区",
    "教学",
    164,
    94,
    "钟楼 教学楼 北翼 中翼 南翼 乐诚堂",
    [111.2, -12],
    [111.2, -56],
  ),
  record(
    "library",
    "湖畔",
    "教学",
    162,
    84,
    "黄兴图书馆 北阅览室 南阅览室 海洋图书馆 明德讲堂 学术报告厅 图书阅览室 藏书 期刊 杂志架",
    [93.7, -45.3],
    [125.7, -46.8],
  ),
  record(
    "lake",
    "湖畔",
    "园景",
    167,
    71,
    "太白桥 楚辞亭 水面 荷花 湖心亭",
    [138.7, -98.5],
    [147.6, -111],
  ),
  record("walk", "湖畔", "园景", 185, 65, "风雨长廊北段 北廊 连廊", [57.1, -96.6], [80.8, -96.8]),
  record(
    "garden",
    "教学区",
    "园景",
    0,
    72,
    "乐诚堂北院 教学楼 庭院 桂树",
    revisedGround ? [29.75, -52] : [38, -52],
    revisedGround ? [49.6, -55.4] : [37, -55.4],
  ),
  record(
    "track",
    "运动区",
    "场馆",
    157,
    193,
    "田径运动场 操场 跑道 足球场 绿茵场 体育场",
    [-87.8, -21.8],
    [-53.9, -72.6],
  ),
  record("gym", "运动区", "场馆", 175, 108, "体育馆 运动场馆", [-3, -7.3], [-70.8, -19.7]),
  record("arts", "南区", "场馆", 181, 75, "艺术楼 艺术馆", [40, 28.1], [5, 24.7]),
  record(
    "sizhen",
    "东广场",
    "教学",
    159,
    88,
    "四箴楼 一楼会议室 办公楼 校训 木刻 题跋 坚苦真诚 南侧",
    [120.2, -20.9],
    [104.7, -21.2],
  ),
  record(
    extra(
      "south",
      "南门",
      -20,
      103,
      [-25.38, 6.5, 109.46],
      "位于校园西南侧。从内侧看门楼，向北可走到体育馆。",
    ),
    "南区",
    "校门",
    196,
    43,
    "南校门 西南门 次入口",
    [-17.3, 107.2],
    [-24.6, 101.1],
  ),
  record(
    extra(
      "international",
      internationalName,
      -36,
      -124,
      [-34.5, 20, -141],
      revisedGround
        ? "露天篮球场北侧，旧索引称国际部。一楼为教工食堂，入口和室内待核。点「楼层」查校方记录。"
        : "北侧教学带的西端，楼前可望见篮球场。",
    ),
    "教学区",
    "教学",
    170,
    64,
    revisedGround ? "篮球场北端 学生发展中心" : "国际课程 北侧",
    [-45.2, -128.1],
    [-26.1, -125.8],
  ),
  record(
    extra("dacai", "达材楼", 32, -119, [33, 20, -138.8], "位于教学区北侧，面向林荫小路。"),
    "教学区",
    "教学",
    176,
    89,
    "科学馆 教学楼 北侧",
    [20.9, -123.1],
    [43.5, -121.9],
  ),
  record(
    extra(
      "chengde",
      "成德楼",
      58,
      -112,
      [97, 20, -130],
      "两翼之间有临湖连廊。由湖畔沿坡道上行，可以走进南翼外廊。",
    ),
    "湖畔",
    "教学",
    177,
    92,
    "成德楼北翼 成德楼南翼 中加国际课程中心 湖畔坡道",
    [54.9, -123],
    [73.3, -94.5],
  ),
  record(
    extra(
      "podium",
      beforeStand ? "西直道树带" : "主席台",
      -129,
      -61,
      [-158, beforeStand ? 1.42 : 12.7, -65],
      beforeStand
        ? "2012 年的西直道还有一线绿带，2016 年这里已能看见蓝顶看台。"
        : "这里是田径场西侧看台，蓝灰色雨篷正对足球场。",
    ),
    "运动区",
    beforeStand ? "园景" : "场馆",
    beforeStand ? 0 : 173,
    100,
    "运动会 观众席 看台",
    [-136.5, -44.8],
    [-132, -78.6],
  ),
  record(
    extra(
      "basketball",
      "篮球场",
      -26,
      -39,
      [-34, 3, -62],
      "球场沿田径场东侧排列。沿场边向南能走到体育馆。",
    ),
    "运动区",
    "场馆",
    155,
    128,
    "室外篮球场 操场 篮球架",
    [-40.4, -38.5],
    [-14.4, -47.5],
  ),
  record(
    extra(
      "dining",
      "膳食堂",
      12,
      88,
      [40, 14, 110],
      studentHall.note + (revisedGround ? "西侧餐区为漫游示意。" : "教工餐区的位置为推定。"),
    ),
    "南区",
    "生活",
    178,
    72,
    revisedGround
      ? "学生食堂 西侧餐区 餐厅 取餐 生日角 生日面"
      : "学生食堂 教师食堂 教工食堂 教室食堂 餐厅 取餐 生日角 生日面",
    [studentHall.x, studentHall.z],
    [westDining.x, westDining.z],
  ),
  record(
    extra("dorm", "学生宿舍", 61, 67, [100, 23, 85], "从西侧看南北排列的宿舍楼和楼间通道。"),
    "南区",
    "生活",
    182,
    133,
    "生活区 寝室 宿舍楼 学生公寓",
    [63.2, 61.8],
    [59.4, 72.4],
  ),
  record(
    extra("staff", "教师公寓", 68, 131, [70, 18, 145.3], "位于校园南缘，北侧是学生宿舍。"),
    "南区",
    "生活",
    183,
    64,
    "教工宿舍 生活区",
    [76.8, 132.5],
    [59.9, 134.7],
  ),
  ...localStops,
];
export const campusCount = catalog.filter((l) => l.no !== undefined).length;
export const gates = catalog.filter((l) => l.category === "校门");
export const buildings = catalog.filter((l) => l.height !== undefined);

function street(
  id: string,
  name: string,
  osm: number,
  target: Point,
  viewpoint: Point,
  a: Point,
  b: Point,
  note: string,
): Landmark {
  const place = extra(id, name, ...viewpoint, [target[0], 5, target[1]], note);
  place.pitch = 5;
  return {
    place,
    area: "周边街区",
    category: "道路",
    osm: String(osm),
    keywords: note,
    span: 302,
    viewpoints: [viewpoint, a, b],
  };
}
// Public streets form their own index so street landings never count as campus stamps.
export const streets = [
  street(
    "shuxiang",
    "书香路",
    186035992,
    [180, -34],
    [194, -33],
    [188, -51],
    [176, -17],
    "沿校园东侧经过正门。向北可到新韶路，向南可到青山路。",
  ),
  street(
    "baoziling",
    "豹子岭路",
    903127065,
    [-31, 114],
    [-45, 102],
    [-20, 124],
    [-61, 92],
    "从南门沿校园边缘斜向西北，可走到新联路。",
  ),
  street(
    "xinshao",
    "新韶路",
    186035985,
    [4, -290],
    [29, -286],
    [-42, -297],
    [60, -280],
    "校园以北，连接新联路与书香路，南侧是鑫远熙山。",
  ),
  street(
    "xinlian",
    "新联路",
    389389610,
    [-180, -115],
    [-179, -83],
    [-173, -148],
    [-188, -79],
    "在田径场西侧，隔路可见天心实验小学地块。",
  ),
  street(
    "qingshan",
    "青山路",
    389389597,
    [161, 305],
    [199, 300],
    [100, 313],
    [225, 297],
    "位于校区南侧，向东穿过书香路口，向西抵达新联路。",
  ),
  street(
    "tianxin",
    "天心大道",
    389390030,
    [-610, -116],
    [-596, -164],
    [-633, -37],
    [-620, -80],
    "校区西侧主干道，向北可到新韶路，南面是湘府路一带。",
  ),
  street(
    "youyi",
    "友谊路",
    389389617,
    [334, -743],
    [394, -742],
    [295, -743],
    [224, -743],
    "位于校区以北的第二排街区外侧，往西与书香路相交。",
  ),
  street(
    "xinyao",
    "新姚南路",
    492256975,
    [870, 28],
    [873, -27],
    [865, 134],
    [871, 8],
    "在书香路以东，向北到新韶路，向南到青山路。",
  ),
  street(
    "xiangfu",
    "湘府西路",
    391296696,
    [-38, 621],
    [4, 624],
    [-80, 618],
    [-116, 616],
    "青山路以南的城市干道，旁边为湘府路高架。",
  ),
  street(
    "shanmuchong",
    "杉木冲西路",
    607533574,
    [195, 955],
    [217, 955],
    [129, 954],
    [267, 950],
    "位于湘府路以南，临近模型南缘，东接书香路。",
  ),
];
export const districtPlaces: Landmark[] = [
  {
    place: marketPlace,
    category: "生活",
    area: "周边街区",
    keywords: "生鲜超市 果蔬 市场 新联路 新韶路 生活超市",
    span: 86,
    osm: String(marketId),
    viewpoints: marketViews,
  },
  ...streets,
  ...neighbourhoods,
];
export const allPlaces = [...catalog, ...districtPlaces];
export const topics = [
  {
    id: "axis",
    name: "东门与钟楼",
    place: "clock",
    target: [114, 8, -34],
    yaw: 1.88,
    pitch: 0.62,
    span: 137,
    description: "从书香路越过东门，广场与乐诚堂的钟楼连成一条轴线。",
  },
  {
    id: "courts",
    name: "教学楼与内院",
    place: "garden",
    target: [36, 6, -35],
    yaw: -0.91,
    pitch: 1.02,
    span: 139,
    description: "三排教学楼向西伸展，楼翼之间的两处内院由步道相连。",
  },
  {
    id: "bridge",
    name: "太白桥与楚辞亭",
    place: "lake",
    target: [123, 3, -102],
    yaw: 1.93,
    pitch: 0.84,
    span: 66,
    description: "沿桥由东向西，越过屈子湖。桥西侧的楚辞亭与图书馆相望。",
  },
  {
    id: "sports",
    name: beforeStand ? "运动场与西侧树带" : "运动场与看台",
    place: "track",
    target: [-89, 4, -47],
    yaw: -0.45,
    pitch: 1.03,
    span: 240,
    description: beforeStand
      ? "西侧可见田径场和直道树带，东侧是篮球场与体育馆。"
      : "西侧是田径场和主席台，篮球场与体育馆分布在跑道东南侧。",
  },
  {
    id: "south",
    name: "南门与生活区",
    place: "south",
    target: [43, 6, 87],
    yaw: -0.62,
    pitch: 0.91,
    span: 207,
    description: "从南门向东，依次能看到膳食堂、教师公寓和学生宿舍。",
  },
] as const;
export type Topic = (typeof topics)[number];

// Exact local names and historical variants. Descriptive keywords also
// match directions, but e.g. a search for 湖心亭 goes to the pavilion,
// not to the lake whose description happens to mention it.
const labels: Record<number, string> = {
  1: "正门 书香路校门 汉唐风格的学校大门 东校门",
  2: "东广场 钟楼广场 门前广场",
  3: "乐城堂 钟楼 教学主楼 时钟大楼",
  4: "黄兴图书馆 黄兴馆 北阅览室 一楼北阅览室 南阅览室 一楼南阅览室 海洋图书馆 二楼海洋图书馆 明德讲堂 五楼明德讲堂 学术报告厅 明德书吧",
  5: "四箴楼 办公楼 行政楼",
  6: "北长廊 风雨长廊北段 文化长廊北段",
  7: "院士摇篮 院士浮雕墙",
  8: "湖畔 荷池",
  9: "拱桥 石桥",
  10: "湖心亭 亭子 湖畔亭",
  11: "成德樓 中加国际课程中心",
  12: "科学馆 达材楼科学馆",
  13: revisedGround ? "国际部 西北楼 国际部旧称" : "西北楼 国际部旧称",
  14: "乐诚堂北院 教学北院",
  15: "教学南院 南庭院",
  16: "室外篮球场 露天球场",
  17: "田径运动场 运动场 操场 跑道",
  18: "绿茵场",
  19: "主看台 观众席",
  20: "运动场北梯",
  21: "场边南阶 运动场南梯",
  22: "体育馆 球馆",
  23: "艺术楼 艺术馆",
  24: "西南门 南校门",
  25: "食堂 餐厅 食堂大楼",
  26: "宿舍北楼 学生公寓北栋",
  27: "宿舍中楼 学生公寓中栋",
  28: "宿舍南楼 学生公寓南栋",
  29: "教工宿舍 教师住宅",
  30: "钟楼门洞 穿堂 架空连廊 明德树人 明德樹人",
  31: "模拟教室 课堂",
  32: "教学楼楼梯 半层平台",
  33: "阅览区 期刊 杂志架",
  34: "木刻 校训展廊 坚苦真诚 四箴堂木刻展廊",
  35: "室内篮球场 馆内球场",
  36: "学生生日角 生日角 生日餐 三楼生日角 食堂三楼生日角 食堂三楼的生日角 膳食堂三楼生日角 三层生日角 食堂三层生日角 3楼生日角 食堂3楼生日角 3f生日角 3F生日角 食堂3f生日角 食堂3F生日角 一楼生日角 首层生日角",
  37: revisedGround ? "教工食堂 第二食堂 教工餐厅 教职工餐区" : "教工餐厅 教职工餐区",
  38: "临湖坡道 成德楼石阶 缓坡 入口平台",
  39: "午餐路线教室 成德楼教室",
  40: "艺术西厅 展厅西",
  41: "艺术东厅 展厅东",
  42: "书雕 书形雕塑 毛笔 笔筒 大学之道",
  43: "南长廊 文化长廊南段",
  44: "乐诚堂北栋",
  45: "乐诚堂南栋",
  46: "诗词墙 东南诗墙",
  47: "西南活动区 田径场南侧活动场",
  48: "体育馆南侧步道",
  49: "宿舍北侧庭院",
  50: "宿舍南侧庭院",
  51: "健康角 减盐减油窗口",
  52: "学生食堂 学生餐区 取餐窗口",
  53: "乐诚堂中栋",
  54: "成德楼北栋",
  55: "成德楼南栋",
  61: "北中连体",
  62: "中南连体",
  67: "临水连廊 成德楼连廊",
  68: "艺术馆侧路",
  69: "图书馆西门",
  70: "四箴堂西门",
  80: "田径场南侧附楼 南弯道附楼",
};
const aliases = (l: Landmark) => l.aliases ?? labels[l.no ?? 0] ?? "";
const locationId = (l: Landmark) => (l.no ? String(l.no).padStart(3, "0") : undefined);
export function locate(key: string | null): Landmark | undefined {
  if (!key) return;
  const id = key === clockPlaquePlace ? "passage" : key;
  const primary = allPlaces.find(
    (l) => l.place.id === id || l.place.name === id || l.osm === id || locationId(l) === id,
  );
  if (key === clockPlaquePlace && primary) {
    // Reuse the front court waypoint and raise only the plaque camera.
    return {
      ...primary,
      place: { ...landing(primary, 1), pitch: 23 },
      viewpoints: [primary.viewpoints[1], primary.viewpoints[0], primary.viewpoints[2]],
    };
  }
  return primary ?? catalog.find((l) => aliases(l).split(" ").includes(key));
}
export function angleIndex(value: string | null) {
  return value === "2" ? 1 : value === "3" ? 2 : 0;
}
export function landing(l: Landmark, angle: number): Place {
  if (angle === 0) return l.place;
  if (l.place.id === "dining") return angle === 1 ? studentHall : westDining;
  const [x, z] = l.viewpoints[angle]!;
  const pin = angle === 2 && l.alternate ? l.alternate.pin : l.place.pin;
  const [tx, , tz] = pin;
  return { ...l.place, pin, x, z, zone: needed(x, z), heading: Math.atan2(tx - x, z - tz) / rad };
}
export function locateArrival(key: string, angle: string | null) {
  const item = locate(angle === null && isClockPlaqueSearch(key) ? clockPlaquePlace : key);
  if (item) return { place: landing(item, angleIndex(angle)), area: item.area };
}
export function search(list: Landmark[], query: string, area: string, category: string) {
  const normalized = query.toLowerCase().trim();
  const words = normalized.split(/\s+/);
  const matches = list.filter(
    (l) => (!area || l.area === area) && (!category || l.category === category),
  );
  if (!normalized) return matches;
  if (isChengdeReserveSearch(query)) return matches.filter((l) => l.place.id === "chengde");
  // A building name or alias has priority over a mention in another
  // destination's directions (e.g. the gate description mentions the clock).
  const scores = (l: Landmark) => {
    if ([l.place.name, l.place.id, l.osm, locationId(l)].includes(normalized)) return 0;
    if (aliases(l).split(" ").includes(normalized)) return 0;
    if (
      words.includes(l.place.name) &&
      words.every((w) => w === l.place.name || w === l.area || w === l.category)
    )
      return 0;
    const names = [
      l.place.name,
      l.place.id,
      aliases(l),
      l.keywords,
      l.area,
      l.category,
      l.osm || "",
      locationId(l) ?? "",
    ]
      .join(" ")
      .toLowerCase();
    if (words.every((w) => names.includes(w))) return 1;
    if (words.every((w) => (names + " " + l.place.note).includes(w))) return 2;
    return 3;
  };
  return matches
    .map((l) => ({ l, score: scores(l) }))
    .filter((result) => result.score < 3)
    .sort((a, b) => a.score - b.score)
    .map((result) => result.l);
}
