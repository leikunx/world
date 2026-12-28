import { revisedGround, laterBend } from "./edition";
import { clockPlaqueFact, sizhenDoorNote } from "./hall-interpretation";
import map from "../../../data/survey/grounds.json" with { type: "json" };
export type Point = readonly [number, number];
export type Footprint = readonly Point[];
export type Zone = "north" | "west";
export const theta = 0.122,
  c = Math.cos(theta),
  s = Math.sin(theta);
// Rotate the projected OSM coordinates into the local street grid. The X axis points toward the main gate.
export const local = ([x, z]: readonly number[]): Point => [c * x! + s * z!, c * z! - s * x!];
export const survey = Object.entries(map.ways).map(([id, w]) => ({
  id,
  kind: w.kind,
  name: w.name,
  p: w.p.map(local),
}));
export const line = (id: number) => survey.find((w) => w.id === String(id))!.p;
export const boundary = line(470107989),
  pond = line(470178167);
export function inside(x: number, z: number, p: Footprint) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i]!,
      [u, v] = p[j]!;
    if (b > z !== v > z && x < ((u - a) * (z - b)) / (v - b) + a) hit = !hit;
  }
  return hit;
}
export function gap(x: number, z: number, a: Point, b: Point) {
  const u = b[0] - a[0],
    v = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a[0] - t * u, z - a[1] - t * v);
}

// Full paved width in the walk, aerial model and planting clearances.
export function pathWidth(kind: string) {
  if (kind === "residential") return 7.5;
  if (kind === "footway" || kind === "service") return 3.1;
  return 0;
}
// Tour orientation in degrees. The last value is the minimum horizontal angle
// needed to keep a nearby sign in the frame on a narrow screen.
export type TourLook = readonly [
  heading: number,
  pitch: number,
  caption: string,
  horizontalFov?: number,
];
export interface Place {
  id: string;
  name: string;
  x: number;
  z: number;
  heading: number;
  rise?: number;
  pitch: number;
  pin: [number, number, number];
  note: string;
  sheet?: string;
  trail?: readonly Point[];
  // Indexed by the route's ordered control points, including the start.
  looks?: ReadonlyMap<number, TourLook>;
  zone?: Zone;
}
// Room names and floor numbers are documented in the school's 2025 notices.
export const libraryFloors = [
  [1, "一楼", "北阅览室、学术报告厅"],
  [2, "二楼", "海洋图书馆"],
  [5, "五楼", "明德讲堂"],
] as const;

// The two aerial fits put the old centre in the raised bed. Stop on the
// north apron for the current layout. Other layouts keep their own paths.
export const northGarden: Point = revisedGround ? [24, -66] : [38, -53.9];
export const places: Place[] = [
  {
    id: "gate",
    name: "东门",
    x: 172,
    z: -34,
    heading: -90,
    pitch: 9,
    pin: [155, 12, -34],
    sheet: "gate",
    note: "从书香路出发。穿过两重深红门柱，抬头看校名匾后的钟楼。",
  },
  {
    id: "clock",
    name: "乐诚堂",
    x: 118,
    z: -34,
    heading: -90,
    pitch: 12,
    pin: [79, 27, -34],
    sheet: "clock",
    note: revisedGround
      ? "拱外是「樂誠堂」三牌。拱内四块金字方牌从右向左读「明德樹人」。向西穿拱进内院。"
      : laterBend
        ? clockPlaqueFact + "拱外是「樂誠堂」三牌，向西穿拱进内院。"
        : "此对照版拱外三块牌写作「乐诚堂」。向西穿拱进内院。",
  },
  {
    id: "library",
    name: "图书馆",
    x: 118,
    z: -44,
    heading: -18,
    pitch: 15,
    pin: [108, 23, -84],
    sheet: "library",
    note: "黄兴图书馆面向东广场。游戏开放首层模拟阅览区，可在「楼层与入口」查阅校方资料所载场所。",
  },
  {
    id: "lake",
    name: "屈子湖",
    x: 142.8,
    z: -101.6,
    heading: -69,
    pitch: 2,
    pin: [130, 4, -114],
    zone: "north",
    note: "沿太白桥往西，穿过楚辞亭。亭后两段石阶和右侧坡道都通往成德楼。",
  },
  {
    id: "walk",
    name: "风雨长廊",
    x: 69,
    z: -93,
    heading: -1,
    pitch: 2,
    pin: [68.8, 6, -114],
    zone: "north",
    note: "向北走到成德楼，向南沿廊穿过乐诚堂，可到宿舍和学生食堂。",
  },
  {
    id: "garden",
    name: "教学内院",
    x: northGarden[0],
    z: northGarden[1],
    heading: revisedGround ? 143 : -87,
    pitch: 6,
    pin: [35, 6, -53],
    note: "走进外廊，从前后门进入教室。沿楼梯上到平台，转身可继续上楼。",
  },
  {
    id: "track",
    name: "田径场",
    x: -63,
    z: -42,
    heading: -114,
    pitch: 2,
    pin: [-108, 4, -72],
    zone: "west",
    note: "穿过篮球场，沿跑道望向主席台。蓝灰色雨篷下，一排排坐席面向足球场。",
  },
  {
    id: "gym",
    name: "怀求体育馆",
    x: -35,
    z: -24,
    heading: -161,
    pitch: 9,
    pin: [-46, 18, 36],
    zone: "west",
    sheet: "gym",
    note: laterBend
      ? "球馆北入口就在篮球场旁。绕到馆后南侧，从停车坪登上台阶，可见红橙色门廊和雨篷上的五块金字牌。"
      : "北面宽阔的台阶在绿篱间分成三路。红橙色外框内，玻璃幕墙前的五块金字牌标出馆名。",
  },
  {
    id: "arts",
    name: "弼时艺术馆",
    x: 23,
    z: 21,
    heading: -148,
    pitch: 13,
    pin: [20, 14, 52],
    note: "从南门侧的小路绕回，沿艺术馆转角欣赏砖墙与斜向体块。",
  },
  {
    id: "sizhen",
    name: "四箴堂",
    x: 111,
    z: -22,
    heading: -179,
    pitch: 17,
    pin: [112, 21, 10],
    note: sizhenDoorNote + "可入一层模拟木刻展廊。",
  },
];
// A doorway visit does not add an eleventh stop to the historic stamp route.
export const gallery: Place = {
  id: "gallery",
  name: "乐诚堂外廊",
  x: 28,
  z: -38.25,
  heading: 95,
  pitch: 0,
  pin: [28, 3, -38.25],
  note: "向东穿过砖柱间的外廊，前方通往钟楼门洞。",
};
export const findPlace = (id: string | null) => places.find((p) => p.id === id);
export const east = places[0]!;
export const rad = Math.PI / 180;
export type Wing = readonly [
  name: string,
  x: number,
  z: number,
  w: number,
  d: number,
  floors: number,
  style: "class" | "dorm" | "wing" | "side" | "hall" | "art",
];
export const diningLevels = 3,
  diningStorey = 4.38;
export const wings: Wing[] = [
  ["乐诚堂北翼", 36, -75.1, 59.6, 13.7, 5, "class"],
  ["乐诚堂中翼", 38.8, -33.3, 52.1, 12.1, 5, "class"],
  ["乐诚堂南翼", 34.5, 8.2, 61, 17.8, 5, "class"],
  ["四箴堂", 110, 10.2, 63.3, 18.1, 5, "wing"],
  ["图书馆", 107, -84, 55.3, 20.7, 5, "wing"],
  ["国际部", -34.5, -141, 38.2, 16.7, 5, "class"],
  ["达材楼", 33.2, -138.8, 59.1, 20.5, 5, "class"],
  ["成德楼北翼", 103.5, -142.7, 57.1, 12.4, 5, "class"],
  ["成德楼南翼", 90.6, -122.5, 31.4, 12.4, 5, "class"],
  ["学生宿舍北楼", 109, 48.8, 100.8, 20.7, 6, "dorm"],
  ["学生宿舍中楼", 100.5, 84.9, 85.1, 20.2, 6, "dorm"],
  ["学生宿舍南楼", 92, 120, 68.1, 8.1, 6, "dorm"],
  ["教师公寓", 69.5, 145.3, 40.2, 10, 6, "dorm"],
  ["膳食堂", 40, 110, 34, 44, diningLevels, "hall"],
  ["弼时艺术馆西厅", 15, 45, 29.5, 15.7, 4, "art"],
  ["弼时艺术馆东厅", 36.6, 64.6, 15.5, 22.7, 4, "art"],
];
export function needed(x: number, z: number): Zone | undefined {
  if (x < 13 || (x < 54 && Math.abs(z + 31) < 52)) return "west";
  if (z < -64 && x > 55) return "north";
}
export function seeded(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
