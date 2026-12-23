import {
  liftBlock,
  lobbyBlocks,
  lobbyStations,
  station,
  stationBlocks,
  type OfficeId,
  type Station,
  type Block,
} from "./offices";
import type { Point } from "../geography";

// Public sources establish the shell, not the allocation of work groups.
// The room names, activities and seating plans form a fictional visitor route.
type Bay =
  | "reception"
  | "dining"
  | "cafe"
  | "library"
  | "studio"
  | "garden"
  | "forum"
  | "games"
  | "fitness"
  | "lounge"
  | "gallery"
  | "workshop"
  | "music"
  | "lockers";
type Room = [floor: number, name: string, bay: Bay, accent: number, note: string];
const rooms: Record<OfficeId, Room[]> = {
  "ms-25": [
    [1, "金色迎宾厅", "reception", 0xbd7520, "从入口画廊出发，沿黄铜嵌条走向工位。"],
    [2, "琥珀咖啡廊", "cafe", 0xcb8022, "在赭色中庭旁的高脚凳边交换通勤笔记。"],
    [3, "日光阅览室", "library", 0xb49212, "黄檐下的开架书柜收录城市图册。"],
    [4, "新芽共创间", "workshop", 0x86a928, "试着从模型台辨认园区的天际线。"],
    [5, "竹影会客区", "lounge", 0x5e9933, "高背卡座隔开过道和绿意盎然的洽谈角。"],
    [6, "青柠活动室", "games", 0x21936c, "在树冠色连廊边打一局想象中的台球。"],
    [7, "碧波讲堂", "forum", 0x008f8e, "沿台阶落座，看看分享墙上的色彩分区。"],
    [8, "天青设计室", "studio", 0x147fa3, "展示架与工作灯围出安静的创作区。"],
    [9, "云顶花园", "garden", 0x236ab5, "在蓝色采光顶下找一张靠窗的工位。"],
  ],
  "ms-26": [
    [-2, "骑行补给站", "lockers", 0x53657c, "骑行柜和长凳旁设有共享工作桌。"],
    [-1, "热身工坊", "fitness", 0x438973, "在木格栅后的运动区整理一天的计划。"],
    [1, "园景接待厅", "reception", 0xb65432, "红框下的玻璃门通往园景接待区。"],
    [2, "木香茶歇间", "cafe", 0xbc642e, "长条木吧台上方悬挂暖色锥形灯。"],
    [3, "四色体验厅", "gallery", 0xcc4a37, "四种色彩串联体验屏和产品展台。"],
    [4, "石径书房", "library", 0x568e36, "书墙和条石纹地面勾勒一间园中书房。"],
    [5, "听雨琴房", "music", 0x037fae, "屏风内布置键盘乐器和木制声学墙。"],
    [6, "流金研讨间", "forum", 0xdda01e, "展屏与阶梯看台面向同一片开放区。"],
    [7, "月洞天台", "garden", 0x13897b, "圆形景框把屋顶绿意引到共享区。"],
  ],
  zhongmeng: [
    [-1, "庭院餐厅", "dining", 0xbc5f26, "下沉庭院把日光引到餐厅的长桌旁。"],
    [1, "西庭会客厅", "reception", 0x176690, "从悬挑门廊步入眺望内院的西厅。"],
    [2, "桥畔展廊", "gallery", 0x178099, "短廊转角设置了作品展柜。"],
    [3, "叠院绿岛", "garden", 0x508453, "以架空花园和院中树作为办公背景。"],
    [4, "悬盒模型室", "workshop", 0xc77327, "用叠起的模型盒演示退进的南立面。"],
    [5, "庭院棋社", "games", 0x247780, "临院活动角设置了棋桌与长椅。"],
    [6, "晴窗画室", "studio", 0x425e9e, "蓝灰窗边的画架展示苏州水岸配色。"],
    [7, "空中茶室", "cafe", 0x986333, "小花园旁的茶柜配有暖橙色台面。"],
    [8, "远眺客厅", "lounge", 0x167493, "朝向街景的沙发环绕高层共享客厅。"],
  ],
};
export function levelName(n: number) {
  return n < 0 ? "B" + -n : n + "F";
}
export type Level = {
  office: OfficeId;
  floor: number;
  label: string;
  name: string;
  note: string;
  bay: Bay;
  accent: number;
  height: number;
  variant: number;
  stations: Station[];
  blocks: Block[];
  // Fixture islands, specified once for mesh construction, collision and walking.
  feature: Block;
  pantry: Block;
};
function makeLevel(office: OfficeId, [floor, name, bay, accent, note]: Room, i: number): Level {
  const variant = i + { "ms-25": 0, "ms-26": 9, zhongmeng: 18 }[office];
  const height =
    floor < 0
      ? 4.2 * floor
      : floor === 1
        ? 0
        : floor === 2
          ? 4.65
          : office === "ms-25"
            ? 8.38 + (floor - 3) * 4.01
            : office === "ms-26"
              ? 9.32 + (floor - 3) * 4.53
              : 8.4 + (floor - 3) * 4.2;
  const dir = variant % 2 === 0 ? 1 : -1;
  // In B1 the dining area faces the real courtyard side of the west wing.
  // Move the shared workstations to the street side, keeping the lift aisle free.
  const dining = bay === "dining";
  const feature: Block = [dir * 4.58, dining ? -14.34 : -1.97 + (i % 3) * 0.28, 5.35, 3.58];
  const pantry: Block = [-dir * 4.47, dining ? -14.61 : -1.28 - (i % 4) * 0.23, 4.72, 2.78];
  const base = {
    office,
    floor,
    label: levelName(floor),
    name,
    note,
    bay,
    accent,
    height,
    variant,
    feature,
    pantry,
  };
  if (floor === 1) return { ...base, stations: lobbyStations, blocks: lobbyBlocks() };
  const row = dining ? -3.07 : -12.12 - (i % 3) * 0.71;
  const left = dining ? 0.21 : variant % 3 === 0 ? -0.94 : variant % 3 === 1 ? 1.17 : 0;
  const right = dining ? -0.21 : variant % 4 === 0 ? -1.27 : variant % 4 === 1 ? 0.74 : 0;
  const shift = ((variant % 5) - 2) * 0.46;
  const stations = [
    station("A", shift, row),
    station("B", -3.6 + Math.min(shift, 0), row + left),
    station("C", -6.41, row + left + (i % 2) * 0.49),
    station("D", 3.6 + Math.max(shift, 0), row + right),
    station("E", 6.41, row + right - (i % 2) * 0.44),
  ];
  const blocks: Block[] = [
    liftBlock,
    feature,
    pantry,
    ...stations.flatMap(stationBlocks),
    [-7.57, -6.58, 1.14, 1.35],
    [7.66, -8.28, 1.02, 1.16],
  ];
  return { ...base, stations, blocks };
}
const cache = new Map<OfficeId, Level[]>();
export function levels(id: OfficeId) {
  let list = cache.get(id);
  if (!list) {
    list = rooms[id].map((row, i) => makeLevel(id, row, i));
    cache.set(id, list);
  }
  return list;
}
export const levelAt = (id: OfficeId, floor: number) => levels(id).find((l) => l.floor === floor);
// Stop in the clear aisle so the player can see the identifying feature
// without pivoting back toward the workstations on leaving the lift.
export function commonView(l: Level): { stop: Point; focus: Point } {
  if (l.floor === 1) {
    const side = l.office === "ms-25" ? -1 : 1;
    return { stop: [-0.69 * side, -1.18], focus: [4.54 * side, -4.16] };
  }
  const [x, z] = l.feature;
  if (l.bay === "dining") return { stop: [2.54, -8.8], focus: [x, z] };
  return { stop: [Math.sign(x) * 2.54, -7.62], focus: [x, z] };
}
export const chairPoint = (s: Station): Point => [s.u, s.approach];
export const nearSeat = (l: Level, [u, v]: Point) =>
  l.stations.find((s) => Math.abs(u - s.u) < 0.9 && v > s.seat + 0.4 && v < s.approach + 1.03);
export function clearRoom(level: Level, u: number, v: number) {
  if (level.floor === 1) {
    if (Math.abs(u) > 7.21 || v < -15.38 || (v > -0.49 && Math.abs(u) > 1.24)) return false;
  } else if (Math.abs(u) > 8.29 || v < -16.83 || v > 1.25) return false;
  return !level.blocks.some(
    ([x, z, w, d]) => Math.abs(x - u) < w / 2 + 0.29 && Math.abs(z - v) < d / 2 + 0.29,
  );
}
