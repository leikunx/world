import { findPlace, line, rad, type Place, type Point, type Footprint } from "../site";
import { neighbourhoods } from "../district/neighbourhoods";
import { heights } from "../massing";
import { studentHall, facultyHall } from "../dining-places";
import { marketPlace, marketViews, marketId } from "../district/market-location";

export type District = "东广场" | "教学区" | "湖畔" | "运动区" | "南区" | "周边街区";
export type Category =
  | "校门"
  | "教学"
  | "场馆"
  | "园景"
  | "生活"
  | "道路"
  | "小区"
  | "楼栋"
  | "学校";
export type Landmark = {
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
    "黄兴图书馆 明德讲堂 学术报告厅 明德书吧 图书阅览室 藏书 期刊 杂志架",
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
  record("walk", "湖畔", "园景", 185, 65, "院士墙 诗墙 连廊", [57.1, -96.6], [80.8, -96.8]),
  record("garden", "教学区", "园景", 0, 72, "教学楼 庭院 乐诚堂 桂树", [38, -52], [37, -55.4]),
  record(
    "track",
    "运动区",
    "场馆",
    157,
    193,
    "操场 跑道 足球场 绿茵场 体育场",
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
      "国际部",
      -36,
      -124,
      [-34.5, 20, -141],
      "北侧教学带的西端，楼前可望见篮球场。",
    ),
    "教学区",
    "教学",
    170,
    64,
    "国际课程 北侧",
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
      "主席台",
      -129,
      -61,
      [-158, 12.7, -65],
      "这里是田径场西侧看台，蓝灰色雨篷正对足球场。",
    ),
    "运动区",
    "场馆",
    173,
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
    "操场 篮球架",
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
      "进北门左转，窗边两张圆桌是生日角。取餐台左端有营养健康角。生日角和教工餐区的位置为推定。",
    ),
    "南区",
    "生活",
    178,
    72,
    "学生食堂 教师食堂 教工食堂 教室食堂 餐厅 取餐 生日角 生日面",
    [studentHall.x, studentHall.z],
    [facultyHall.x, facultyHall.z],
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
];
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
    name: "运动场与看台",
    place: "track",
    target: [-89, 4, -47],
    yaw: -0.45,
    pitch: 1.03,
    span: 240,
    description: "西侧是田径场和主席台，篮球场与体育馆分布在跑道东南侧。",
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

export function locate(key: string | null) {
  if (!key) return;
  return allPlaces.find((l) => l.place.id === key || l.place.name === key || l.osm === key);
}
export function angleIndex(value: string | null) {
  return value === "2" ? 1 : value === "3" ? 2 : 0;
}
export function landing(l: Landmark, angle: number): Place {
  if (angle === 0) return l.place;
  if (l.place.id === "dining") return angle === 1 ? studentHall : facultyHall;
  const [x, z] = l.viewpoints[angle]!;
  const [tx, , tz] = l.place.pin;
  return { ...l.place, x, z, heading: Math.atan2(tx - x, z - tz) / rad };
}
export function search(list: Landmark[], query: string, area: string, category: string) {
  const normalized = query.toLowerCase().trim();
  const words = normalized.split(/\s+/);
  const matches = list.filter(
    (l) => (!area || l.area === area) && (!category || l.category === category),
  );
  if (!normalized) return matches;
  // A building name or alias has priority over a mention in another
  // destination's directions (e.g. the gate description mentions the clock).
  const scores = (l: Landmark) => {
    if ([l.place.name, l.place.id, l.osm].includes(normalized)) return 0;
    const names = [l.place.name, l.place.id, l.keywords, l.area, l.category, l.osm || ""]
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
