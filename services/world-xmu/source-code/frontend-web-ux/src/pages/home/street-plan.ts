import type { Game } from "./game";
import type { Pair } from "./geography";
import { road } from "./relief";

// Existing SIM-1 road axes. Distances and offsets below describe this game's
// walking route, not a survey of individual businesses. See 136/143/291/330.
export const marketRoad = road(127162568).slice(0, 4).reverse();
export const westRoad = road(183695165).slice(0, 3);
export const catLane = [...road(183695163).slice().reverse(), ...road(183695164).slice(1, -1)];
export const eastVerge = road(436816941).slice(2);
export const westVerge = road(551716657).slice(0, 4);

export type Frame = { x: number; z: number; yaw: number };
export function fromFront(f: Frame, u: number, v: number) {
  const c = Math.cos(f.yaw),
    s = Math.sin(f.yaw);
  return { x: f.x + u * c + v * s, z: f.z - u * s + v * c };
}

// As on Campus, local +x is along the frontage and +z points to the visitor.
// Signed offset is positive to the right as we walk in road order.
export function streetAt(line: Pair[], distance: number, offset = 0): Frame {
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1]!,
      [u, v] = line[i]!;
    const len = Math.hypot(u - x, v - z);
    if (distance <= len || i === line.length - 1) {
      const yaw = Math.atan2(z - v, u - x);
      return {
        ...fromFront({ x, z, yaw }, distance, offset),
        yaw: yaw + (offset > 0 ? Math.PI : 0),
      };
    }
    distance -= len;
  }
  throw Error("Missing street axis");
}

const menus = [
  ["手抓饼", "加个蛋", "加脆饼", "刚摊好，趁热吃。往南走还有一排小摊。"],
  ["铁板鱿鱼", "孜然", "微辣", "铁板刚收汁，小心烫！过了树池还有水果。"],
  ["水果捞", "酸奶", "椰奶", "今天切了西瓜和芒果。杯子拿稳啦。"],
  ["炭火烤串", "烤蘑菇", "烤玉米", "刚翻过面，香了。门口过街记得看车。"],
  ["米粉", "清汤", "拌粉", "汤刚出锅，坐下慢慢吃。"],
  ["烤冷面", "加葱", "不加葱", "给你卷好了。沿黄砖往北就能回公寓。"],
  ["香煎土豆", "椒盐", "海苔", "边角煎得脆，拿竹签挑一块试试。"],
  ["烤贝", "蒜香", "葱油", "这一盘刚好。沿街往回走，别错过公寓门。"],
] as const;
export const stalls = [
  [15, 9.7],
  [20.8, 9.45],
  [33.5, 9.7],
  [42.4, 9.6],
  [66, 10.2],
  [78, 9.6],
  [97, 10.2],
  [109, 9.65],
  [137, 14.2],
  [143, 14.4],
  [151, 14.2],
].map(([along, side], index) => ({
  ...streetAt(marketRoad, along!, -side!),
  along: along!,
  index,
  menu: menus[index % menus.length]!,
}));
export const pawStation = streetAt(catLane, 32.8, 3.54);
export type Stall = (typeof stalls)[number];
export type Activity = Stall | "paw";

// Test the customer side, sight direction and distance together. No activation
// from behind the display or on the other side of the road.
export function streetActivity(
  g: Pick<Game, "walkingOnGround" | "underground" | "player" | "view">,
): Activity | undefined {
  if (!g.walkingOnGround || g.underground) return;
  const { x, z } = g.player;
  const at = (f: Frame, depth: number, width: number) => {
    const dx = x - f.x,
      dz = z - f.z,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw);
    const toward = dx * s + dz * c;
    return (
      toward >= depth &&
      toward < depth + 2.8 &&
      Math.abs(dx * c - dz * s) <= width &&
      dz * Math.cos(g.view) - dx * Math.sin(g.view) > 0.28 * Math.hypot(dx, dz)
    );
  };
  if (x < 0) return at(pawStation, 0.28, 1.74) ? "paw" : undefined;
  return stalls.find((f) => at(f, 0.81, 2.03));
}

export const railings = [streetAt(catLane, 94.4, -1.27), streetAt(catLane, 98.4, 1.27)];
export const entrance = streetAt(catLane, 101.8);
export const overhead = [15, 22, 29, 38, 45, 52, 60, 67, 75, 83, 90, 97].map((along) => ({
  ...streetAt(catLane, along),
  along,
  span: along < 42 ? 6.86 : 4.75,
}));
export const foot = streetAt(catLane, 7.3, 3.85);
export const trees = [
  streetAt(marketRoad, 8.4, 8.4),
  streetAt(marketRoad, 17, 7.75),
  ...[9.6, 26.2, 37.9, 48.9, 60, 71.6, 87, 103, 115, 132, 157].map((s) =>
    streetAt(marketRoad, s, -5.99),
  ),
];
export const rack = streetAt(marketRoad, 13.3, 7.65);
export const approachPosts = [
  14, 18, 22, 26, 30, 36, 42, 47, 55, 65, 90, 99, 117, 124, 155, 163, 177, 185,
].flatMap((distance) =>
  [-1, 1].map((direction) => ({ ...streetAt(westRoad, distance, direction * 3.21), distance })),
);
export const postOffice = streetAt(westRoad, 75, 5.93);
export const crossings = [streetAt(marketRoad, 27.2, -5.36), streetAt(marketRoad, 22.5, 7.34)];

export const muralPanels = [
  [11.8, 3.62, 4.5],
  [16.5, 3.62, 4.6],
  [21.5, 3.62, 5.4],
  [27.1, 3.62, 5.6],
  [37.7, 3.62, 5.6],
  [44.6, 2.9, 3.8],
  [51.8, 2.6, 4.2],
  [58.9, 2.64, 5],
  [64.9, 2.62, 5.2],
  [77.6, 2.71, 4.8],
  [83.1, 2.8, 5.2],
  [89, 2.81, 4.8],
  [19, -4.2, 6],
  [27, -3.9, 5.7],
  [33.3, -3.9, 5.9],
  [39.6, -3.85, 5.6],
  [50, -2.81, 5.8],
  [56, -2.87, 5.9],
  [70.1, -2.76, 5.6],
  [76.6, -2.75, 5.8],
  [82.2, -2.72, 5.2],
  [88.5, -2.88, 6.1],
].map(([along, side, width], i) => ({
  ...streetAt(catLane, along!, side!),
  width: width!,
  i,
  awning: i % 5 === 2 || i % 5 === 4,
}));
