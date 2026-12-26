import { beforeStand, earlyBend, originalPlan, laterBend } from "./edition";
import { inside, boundary, line, gap, findPlace, type Place } from "./site";
import { arbor, bridge, memorialWall, versePath, forecourtStones, lionPlinth } from "./fixtures";
import { clockPlaqueFact, sizhenDoorFact } from "./hall-interpretation";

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
export const bars: Place = {
  id: "bars",
  name: "西南单双杠",
  x: -145,
  z: 29,
  heading: 12,
  pitch: -4,
  pin: laterBend ? [-144.27, -0.35, 25.08] : [-144.27, 1.8, 23.1],
  zone: "west",
  note: originalPlan
    ? "初版活动场中没有器材。打开校园对照，查看校友记忆中的单双杠。"
    : beforeStand
      ? "沿西直道向南，校友记忆中的单双杠在弯道与围墙之间。2012 年校庆短片拍到紫色杆架与黄色健身器，位置及尺寸为推定。"
      : laterBend
        ? "从器械平台走下两级台阶，就到西看台南端的跑道。运动会影像可见弧形平台、深色立杆和两组浅色顶架。单双杠的位置按校友记忆估算。"
        : "校友记忆，现状待核。沿西看台向南，在弯道和围墙之间。紫色杆架参考 2012 年校庆短片，器材的位置与尺寸为推定。",
};
export const shuren: Place = {
  id: "shuren",
  name: "四箴堂 · 模拟门廊",
  x: 110,
  z: -6.95,
  heading: 180,
  pitch: 5,
  pin: [110, 3.99, -1],
  note: originalPlan
    ? "初版沙盘的四箴堂入口。" + sizhenDoorFact + clockPlaqueFact
    : "这里是游戏中的模拟门廊。沿台阶走近木刻，按 J 或点「读木刻」。" +
      sizhenDoorFact +
      clockPlaqueFact,
};
export const ringTrees: Place = {
  id: "tree-beds",
  name: earlyBend ? "南弯道树列" : originalPlan ? "南弯道树带" : "南弯道树池",
  x: -145,
  z: 19,
  heading: earlyBend ? 109 : -105,
  pitch: -3,
  pin: earlyBend ? [-136.28, 3, 21.43] : [-159.65, 3, 25.14],
  zone: "west",
  note: earlyBend
    ? beforeStand
      ? "2012 年影像中的西直道尚无蓝顶看台。两列树从南弯道向体育馆延伸，西直道树带按轮廓估算。"
      : "2012 和 2016 年的影像中，一排树沿着南弯道，另一排斜向体育馆。西侧看台按 2016 年状态呈现。"
    : originalPlan
      ? "初版沙盘在西南角沿墙种了高树。"
      : "沿弧形围墙看四座浅色树池。背后是田径场南弯道，树位按航拍轮廓估算。",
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
  note: originalPlan
    ? "北侧隔着栏杆是田径场，往东可到体育馆。铺面和地面标线为推定。"
    : earlyBend
      ? "南弯道早期布局，树列和开敞场地来自 2012 年影像，单双杠按校友回忆布置。"
      : "南弯道后来出现沿街建筑。外轮廓依据航拍，首层架空便于通行，实际布局待核。",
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
  bars,
  shuren,
  ringTrees,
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
  // Return from the atlas restores coordinates, without the walk-in link.
  // Keep the named viewpoint on the apron distinct from the bars behind it.
  if (Math.hypot(x - ringTrees.x, z - ringTrees.z) < 1.05) return ringTrees;
  if (!originalPlan) {
    if (x > -150 && x < -132 && z > 20 && z < 32) return bars;
    if (x < -150 && z > 14 && z < 33 && inside(x, z, boundary)) return ringTrees;
    if (Math.abs(x - 110) < 4.7 && z > -7.68 && z < 1.12) return shuren;
  }
  if (x < -91 && z > 23 && z < 60 && inside(x, z, yard)) return playground;
}
