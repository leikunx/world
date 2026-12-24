import { inside, line, gap, findPlace, type Place } from "./site";
import { arbor, bridge, memorialWall, versePath, forecourtStones, lionPlinth } from "./fixtures";

// These are close-up viewpoints. They share the existing stamp route
// and do not change the ten saved milestones.
export const academicians: Place = {
  id: "academicians",
  name: "院士墙",
  x: 101,
  z: -99.45,
  heading: 4,
  pitch: -4,
  pin: [87.5, 2.8, -105.86],
  zone: "north",
  note: "面向墙，右端的题石刻着「院士摇篮」。沿铜色浮雕向西走，接风雨长廊。浮雕为示意，人物与排列待核。",
};
export const taibai: Place = {
  id: "taibai",
  name: "太白桥",
  x: 140.3,
  z: -101.6,
  heading: -84,
  pitch: 1,
  pin: [128.25, 2.4, -101.6],
  zone: "north",
  note: "顺着深灰色桥面向西，栏板外是屈子湖。到桥头向右转，可见楚辞亭。",
};
export const chuci: Place = {
  id: "chuci",
  name: "楚辞亭",
  x: 108.45,
  z: -101.6,
  heading: 0,
  pitch: 10,
  pin: [108.45, 7.33, -110.12],
  zone: "north",
  note: "从南面抬头看两层飞檐之间的亭额。穿亭往北，石阶与坡道通往成德楼。楹联按照片及旧址记载补写。",
};
export const poem: Place = {
  id: "poem",
  name: "诗墙",
  x: 159,
  z: 84,
  heading: 114,
  pitch: -3,
  pin: [165.04, 2.2, 83.85],
  note: "沿宿舍东侧的围墙走，题板朝校园一侧。墙线取自地图，所选古诗文为场景示意。",
};
export const playground: Place = {
  id: "playground",
  name: "西南活动场",
  x: -114,
  z: 42,
  heading: 0,
  pitch: -9,
  pin: [-114, 0.6, 34],
  zone: "west",
  note: "北侧隔着栏杆是田径场，往东可到体育馆。铺面和地面标线为推定。",
};
export const book: Place = {
  id: "book",
  name: "前坪书形雕塑",
  x: 104,
  z: -34,
  heading: -90,
  pitch: -4,
  pin: [99, 3, -34],
  note: "朝钟楼看，开卷在右，毛笔和笔筒在左。书页选刻《大学》片段，具体字句与排版为示意。",
};
export const plaza: Place = {
  id: "plaza",
  name: "前坪广场",
  x: 142,
  z: -34,
  heading: -90,
  pitch: 6,
  pin: [117, 0.4, -34],
  note: "四个花池围绕中间的圆形铺装。向西走，书雕和钟楼就在正前方。",
};
// These four details belong to the existing forecourt and east gate.
const [motto, history, virtue] = forecourtStones;
function stoneStop(
  stone: (typeof forecourtStones)[number],
  name: string,
  note: string,
  x: number,
  z: number,
  pitch: number,
): Place {
  const {
    frame: [a, b],
    id,
    bottom,
    height,
  } = stone;
  return {
    id,
    name,
    x,
    z,
    heading: (Math.atan2(a - x, z - b) * 180) / Math.PI,
    pitch,
    pin: [a, bottom + height, b],
    note: note + " 按旧照复原，位置推定。",
  };
}
export const mottoStone = stoneStop(
  motto,
  "校训石",
  "在图书馆前，红字从右向左读「坚苦真诚」。",
  138.35,
  -46.18,
  -7,
);
export const historyStone = stoneStop(
  history,
  "明德方兴题石",
  "面向乐诚堂，在广场右侧。先读右列「时务虽倒」，再读左列「而明德方兴」。",
  86.19,
  -48.48,
  -5,
);
export const virtueStone = stoneStop(
  virtue,
  "止于至善题石",
  "面向乐诚堂，在广场左侧。深色题字自右向左读「止于至善」。",
  86.25,
  -19.48,
  -10,
);
const northLion = lionPlinth(-1).frame;
export const lions: Place = {
  id: "gate-lions",
  name: "东门石狮",
  x: 162.45,
  z: -43.25,
  heading: -79.73,
  pitch: -6,
  pin: [northLion[0], 2.57, northLion[1]],
  note: "两尊石狮分别守在东门两侧。前两个机位看北侧，第三个机位看南侧。造型取自厦大白城校门的低模。",
};
const southLion = lionPlinth(1).frame;
export const southGuardian: Place = {
  ...lions,
  x: 162.55,
  z: -24.79,
  heading: (Math.atan2(southLion[0] - 162.55, -24.79 - southLion[1]) * 180) / Math.PI,
  pin: [southLion[0], 2.57, southLion[1]],
};
export const stoneStops = [mottoStone, historyStone, virtueStone];
export const culturalStops = [
  academicians,
  chuci,
  taibai,
  book,
  plaza,
  poem,
  playground,
  ...stoneStops,
  lions,
];
const yard = line(470178184);
// On the central medallion the view straight across the sculpture is the
// original clock-tower stamp. A visitor elsewhere can explore the plaza.
const towerView = findPlace("clock")!;
export function culturalPlaceAt(x: number, z: number) {
  const guardian = z < -34 ? lions : southGuardian;
  if (x > 158.6 && x < 163 && Math.abs(z - guardian.pin[2]) < 2.25) return guardian;
  for (const stone of stoneStops) {
    const [a, , b] = stone.pin;
    if (Math.hypot(x - a, z - b) < 5.15 && (stone === mottoStone ? z > b : x > a)) return stone;
  }
  if (x > 70 && x < 105 && z < -96 && z > -107 && gap(x, z, ...memorialWall) < 7.5)
    return academicians;
  // The small paved apron south of the bridge is across the road from
  // the library. A free landing there looks directly into the pavilion.
  if (Math.abs(x - arbor[0]) <= 2.5 && z >= bridge.z + 1.9 && z < -97.25) return chuci;
  if (x >= 94 && x <= 106 && Math.abs(z + 34) < 5) return book;
  if (
    x > 101 &&
    x < 145 &&
    Math.abs(z + 34) < 8 &&
    Math.hypot(x - towerView.x, z - towerView.z) > 6
  )
    return plaza;
  if (
    x > 140 &&
    z > 31 &&
    z < 128 &&
    versePath.some((a, i) => i > 0 && gap(x, z, a, versePath[i - 1]!) < 9)
  )
    return poem;
  if (x < -91 && z > 23 && z < 60 && inside(x, z, yard)) return playground;
}
