import { hallDirections } from "./hall-directions";
import { house } from "./auditorium";
import { hallDrums } from "./roof-drums";
import { seaStair } from "./south-stair";
import { artsPassage, artsCourt } from "../arts-plan";
import { artsSeafront } from "../sea-front";
import { coveredHall } from "../arts-passage";
import { washroom } from "./washroom";
import {
  type Site,
  level,
  west,
  frame,
  floorID,
  ivory,
  timber,
  steel,
  trim,
  slate,
  brass,
  stone,
  glass,
  plaza,
  tile,
} from "./frame";
import { staircase, stairsAtTop, stairRoofCeiling } from "./stairs";
import type { Furnish } from "./school";
import { disk } from "../campus";

// The lower driveway passes *below* the foyer and performance room.
// The street and the exhibition entry are on two different grades.
const zRoad = 26.08 + artsPassage.u,
  front = zRoad - artsPassage.width / 2,
  studioWall = zRoad + artsPassage.width / 2;
const lower = 0.086;
function studio(s: Site, furnish: Furnish) {
  s.at(west, "415 柱廊");
  const ceiling = plaza - 0.23;
  // Uphill side of the preserved driveway. Keep the return stair open to
  // grade so a person can walk between the two entrances without a jump.
  s.slab(-0.2, 28, 6.88, front, lower, 1, slate);
  s.slab(28, 35, 17, front, lower, 1, slate);
  s.slab(35, 39.8, 6.88, front, lower, 1, slate);
  staircase(s, 28, 35, 6.9, 17, lower, plaza, 1, "下层通道  ↑  艺术广场", level(3) + 0.88);
  for (const x of [28, 35]) s.wall(x, 11.95, 0.16, 10.1, lower, level(3) + stairRoofCeiling, ivory);
  s.wall(13.92, 6.87, 28.16, 0.19, lower, ceiling);
  s.wall(37.42, 6.87, 4.84, 0.19, lower, ceiling);
  // No floor plate crosses this void. One flush return covers the bands
  // below the gallery and foyer as well as the stairhead on the roof.
  s.wall(31.5, 6.88, 7, 0.2, lower, level(3) + stairRoofCeiling, ivory);
  s.wall(0.02, (front + 6.88) / 2, 0.18, front - 6.88, lower, ceiling);
  s.wall(39.74, (front + 6.88) / 2, 0.18, front - 6.88, lower, ceiling);
  s.span(0, 39.85, front, lower, ceiling, [
    [6.2, 2.24],
    [31.5, 6.74],
  ]);
  washroom(s, front, lower);
  s.at(west);
  s.zone(11.32, 39.65, 6.92, front, lower, "架空层 · 艺术广场楼梯厅");
  s.label("艺术广场  ↑", 31.5, front + 0.136, 3.09, 3.23, 0.43);
  // The studio faces the through road from the sea side. The west
  // loading door and the separate round eastern porch remain accessible.
  s.slab(-0.2, 39.81, studioWall, 43.15, lower, 1, "#a29d92");
  s.zone(0.04, 39.69, studioWall + 0.01, 43.04, lower, "雕塑工作室 · 出门过通道可上艺术广场");
  s.span(0, 39.8, studioWall, lower, ceiling, [
    [5.3, 3.32],
    [23, 3.52],
  ]);
  for (const x of [5.3, 23])
    s.label("雕塑工作室", x, studioWall - 0.148, 3.09, 3.56, 0.544, Math.PI, "#624935", "#f2ead3");
  s.at(frame(west, 0, 0, -Math.PI / 2));
  s.span(studioWall, 43.18, 0, lower, ceiling, [[30.9, 3.8]]);
  s.label("雕塑工作室", 30.9, 0.134, 3.29, 3.9, 0.65, 0, "#624935", "#f2ead3");
  s.at(frame(west, 39.75, 0, -Math.PI / 2));
  s.span(studioWall, 43.18, 0, lower, ceiling, [[37.84, 3.65]]);
  s.at(west);
  s.wall(19.86, 43.14, 39.9, 0.21, lower, ceiling);
  for (const x of [2.34, 10, 17.68, 25.36, 33.04])
    for (const z of [24.43, 41.16]) s.column(x, z, 0.219, lower, ceiling + 0.045, trim);
  furnish({ axes: frame(west, 13.2, 39.7), id: "雕塑", use: "studio", w: 21, d: 17, y: lower });
  s.at(west);
  s.c.place(artsCourt.x, artsCourt.z, artsCourt.yaw);
  coveredHall(s.c, true);
  s.at(west);
}
function westGallery(s: Site) {
  // Open column bay, separate from the upper gallery. Nothing extends
  // across the mouth of the lower passage at player height.
  s.at(west, "415 柱廊");
  for (const z of [10, 16.2, 23.65, 29.62, 35.82, 41.85]) {
    s.column(-5.81, z, 0.343, -0.12, 4.4);
    s.column(-5.81, z, 0.52, 0, 0.29, "#c2b9af", false);
    s.column(-5.81, z, 0.467, 4.14, 4.52, trim, false);
  }
  s.box(-3.62, 25.51, 7.45, 36.62, 4.46, 5.243, trim);
  s.box(-7.02, 25.51, 0.696, 36.62, 4.45, 6.503, ivory);
  s.box(-7.04, 25.51, 0.75, 36.71, 4.371, 4.488, slate);
  s.box(-7.072, 25.51, 0.716, 36.68, 6.495, 6.618, trim);
  s.c.finishKey = "arts";
  s.label(
    "厦 门 大 学 艺 术 学 院",
    -7.38,
    27.45,
    5.57,
    15.69,
    1.621,
    -Math.PI / 2,
    "transparent",
    "#61584e",
  );
  s.c.finishKey = "";
  // In the forecourt photographs the name sits on the bottom fascia.
  // A thin guard, open shaded corridor and a second, much deeper white
  // return separate it from the lanterns. Keep the original landing clear.
  s.box(-7.014, 25.51, 0.066, 36.66, 6.839, 6.895, "#43484a");
  for (let j = 0; j <= 23; j++) s.box(-7.014, 7.22 + j * 1.59, 0.042, 0.049, 6.61, 6.855, steel);
  s.box(-3.96, 25.51, 6.81, 36.69, 8.416, 8.632, "#9e9c96");
  s.box(-7.133, 25.51, 0.512, 36.73, 8.405, 9.873, ivory);
  s.box(-7.138, 25.51, 0.554, 36.76, 9.874, 9.937, trim);
  s.box(-7.29, 25.51, 0.201, 36.76, 8.363, 8.404, "#898983");
  s.label("李岚清", -7.38, 36.36, 5.006, 1.59, 0.46, -Math.PI / 2);
  for (let j = 0; j < 16; j++) {
    const z = 7.99 + j * 2.31;
    s.box(-5.34, z, 4.13, 0.087, 11.45, 11.579, "#797b79");
    s.box(-5.93, z + 1.154, 2.91, 0.051, 11.485, 11.571, trim);
    if (j % 3 === 1) {
      s.column(-6.89, z, 0.064, 10.89, 11.53, "#4f3c2d", false);
      s.c.add(disk, -6.89, 10.61, z, 0.354, 0.52, 0.35, "#b4402a");
      s.column(-6.89, z, 0.098, 10.09, 10.34, brass, false);
    }
  }
  // Projecting metal ribs leave the sky visible over the outer rail.
  for (const x of [-7.34, -6.29, -5.12]) s.box(x, 25.51, 0.087, 36.83, 11.49, 11.622, "#7d8486");
  s.box(-2.98, 25.54, 4.6, 37.39, 11.564, 12.26, ivory);
  s.box(-2.98, 25.54, 4.67, 37.46, 12.26, 12.354, trim);
  for (const z of [12.54, 22.56, 32.67, 41.9]) s.column(-4.95, z, 0.303, 5.24, 11.65, ivory);
  // Meet the bowed head at the actual chord ends. No scalloped overlap or
  // terrace-height screen above the low western colonnade.
  const edge = (z: number) => -2.5 * Math.cos((z - 26.08) * 0.069);
  for (let j = 0; j < 23; j++) {
    const z0 = 7.14 + j * 1.6,
      z1 = z0 + 1.6,
      z = (z0 + z1) / 2;
    const a = edge(z0),
      b = edge(z1),
      x = (a + b) / 2;
    const angle = -Math.atan2(1.6, b - a),
      span = Math.hypot(b - a, 1.6);
    // Each pane lies on the recessed back wall, behind both the open
    // gallery and its balustrade. Dark inside reveals show the bay depth.
    s.box(x, z, span + 0.009, 0.178, 5.242, 8.42, "#273437", angle);
    s.box(x, z, span + 0.009, 0.178, 8.6, 12.58, "#324651", angle);
    s.box(x - 0.174, z, span + 0.034, 0.412, 12.53, 17.765, ivory, angle);
    s.box(x - 0.18, z, span + 0.04, 0.478, 17.765, 17.89, trim, angle);
    s.box(a - 0.138, z0, 0.083, 0.172, 5.24, 12.57, steel, angle);
    s.box(x - 0.125, z, span, 0.098, 10.48, 10.558, steel, angle);
  }
  // Windows of the upper return to the south hall, set behind the round core.
  for (let i = 0; i < 2; i++) {
    const y = 12.34 + i * 3.84;
    s.box(-1.91, 10.41, 0.325, 7.11, y, y + 1.235, ivory);
    s.box(-1.91, 10.41, 0.325, 7.11, y + 3.09, y + 3.86, ivory);
    for (let k = 0; k < 5; k++) {
      const z = 7.55 + k * 1.423;
      s.box(-1.875, z, 0.076, 1.276, y + 1.218, y + 3.13, glass);
      s.box(-1.907, z - 0.711, 0.31, 0.16, y + 1.172, y + 3.19, ivory);
      s.box(-1.958, z, 0.101, 1.253, y + 2.61, y + 2.689, trim);
    }
  }
  s.box(-1.046, 10.362, 2.72, 7.587, 20.02, 20.386, ivory);
  s.box(-0.284, 13.979, 3.49, 0.197, 13.8, 20.136, ivory);
}
function gallery(s: Site) {
  const y = level(0);
  s.at(west, "414 广场");
  s.slab(0, 28, 6.85, 43.91, y, 2, "#cbbb9d");
  s.slab(28, 35, 17, 43.91, y, 2, tile);
  s.slab(35, 39.72, 6.85, 43.91, y, 2, tile);
  s.slab(21.7, 39.72, 2.88, 6.85, y, 2, tile);
  s.wall(37.365, 6.88, 4.73, 0.2, y, level(1) - 0.21);
  s.span(0, 28, 6.88, y, level(1) - 0.21, [
    [5.24, 4.66],
    [16.35, 4.2],
  ]);
  s.label("三 道 美 术 馆", 5.24, 6.744, y + 3.03, 4.54, 0.63, Math.PI, "transparent", "#584137");
  s.label("展 厅  ·  音 乐 厅", 16.35, 6.724, y + 3.03, 4.28, 0.61, Math.PI, "#294b49", "#fff1cc");
  hallDirections(s);
  s.zone(0.2, 28, 7.01, 43.45, y, "艺术广场 · 展厅兼门厅   沿金线往东楼梯或广场");
  for (const x of [5.9, 14.42, 22.65])
    for (const z of [12.22, 26.3, 39.77]) s.column(x, z, 0.245, y, level(1) - 0.21, ivory);
  s.wall(0.11, 25.43, 0.212, 37, y, level(1), ivory);
  s.wall(19.93, 43.06, 39.54, 0.23, y, level(1), ivory);
  // Cut a clerestory into the far wall of the exhibition space.
  s.at(frame(west, 39.65, 24, Math.PI / 2));
  s.windows(-19.14, 20.95, 0, y, level(1), 18);
  s.at(west);
  for (const [j, z] of [15.38, 23.86, 32.35].entries()) {
    for (const x of [8.91, 20.27]) {
      const p = frame(west, x, z, (j - 1) * 0.28);
      s.at(p);
      s.wall(0, 0, 6, 0.26, y, y + 2.86, "#eee9df");
      for (const k of [-1, 1]) {
        s.box(k * 1.46, 0, 1.89, 0.35, y + 0.81, y + 2.32, "#4f3b30");
        s.box(k * 1.46, 0, 1.796, 0.375, y + 0.859, y + 2.26, "#d2c6ab");
      }
    }
  }
  s.at(west);
}
function hall(s: Site) {
  const y = level(1);
  s.at(west, "426 音乐厅");
  s.slab(0.05, 28, 4.11, 35.55, y, 3, "#a97549");
  s.slab(28, 35, 17, 35.55, y, 3, timber);
  s.slab(35, 39.8, 4.11, 35.55, y, 3, stone);
  s.span(
    0.1,
    39.87,
    35.47,
    y,
    level(2),
    [
      [7.25, 2.36],
      [24.6, 2.36],
      [32.4, 2.39],
      [37.31, 2.36],
    ],
    "#956542",
  );
  s.wall(0.11, 19.8, 0.27, 31.42, y, level(3), timber);
  s.wall(19.86, 4.2, 39.4, 0.18, y, level(3));
  house(s);
  s.zone(0.25, 27.72, 4.35, 35.4, y, "李成义·张治华音乐厅 · 演出厅入口");
  s.zone(28, 39.72, 17, 35.4, y, "音乐厅前室 · 出楼梯右转进木门，直行往观海咖啡厅");
  s.c.rooftop = true;
  s.c.add(disk, 14, 17.51, 21.42, 18.35, 1.397, 14.65, "#ccc5b8", 0.692);
  s.c.add(disk, 14, 18.21, 21.42, 18.53, 0.195, 14.78, "#b7b4ab", 0.692);
  s.c.rooftop = false;
  s.roof(-0.1, 28, 3.97, 35.55, level(3));
  hallDrums(s);
}
function cafe(s: Site) {
  const y = level(1);
  s.at(west, "427 咖啡厅");
  s.slab(0, 39.74, 35.55, 43.84, y, 3, "#c39462");
  s.zone(0.3, 39.54, 35.55, 43.68, y, "汉森观海咖啡厅 · 南窗看海");
  s.wall(0.105, 39.62, 0.21, 8.21, y, level(2));
  s.at(frame(west, 39.67, 23.66, Math.PI / 2));
  s.windows(-20.2, 19.58, 0, y, level(2), 18, true);
  s.at(west);
  // Bow the southern window bank and floor edge together.
  for (let i = 0; i < 26; i++) {
    const x = 0.835 + i * 1.518,
      edge = 46.22 - 2.55 * Math.pow((x - 16) / 24, 2);
    s.slab(x - 0.759, x + 0.759, 43.84, edge, y, 3, "#c39462");
    s.wall(x, edge, 1.53, 0.113, y, y + 0.398, timber);
    s.block(x, edge, 1.535, 0.113, y + 0.398, level(2));
    s.box(x - 0.724, edge, 0.089, 0.161, y, level(2), steel);
    s.box(x, edge, 1.54, 0.096, y + 1.07, y + 1.154, steel);
  }
  for (let j = 0; j < 16; j++) {
    const x = 3.4 + j * 2.055;
    s.box(x, 39.095, 0.034, 7.01, y + 0.002, y + 0.005, "#966338");
  }
  s.label("汉森观海咖啡厅", 31, 35.293, y + 3.12, 4.47, 0.52, Math.PI, "#684332", "#fff1c6");
  s.slab(28, 35, 17, 35.55, level(2), 4, stone, 0.21, true);
  s.slab(35, 39.78, 4.18, 35.55, level(2), 4, stone, 0.21, true);
  s.slab(0.04, 39.78, 35.55, 44.13, level(2), 4, stone, 0.21, true);
  s.zone(0, 39.74, 35.55, 44.1, level(2), "音乐厅 · 观海露台", undefined, true);
  s.rail(0.1, 39.68, 44, level(2), 0.78);
  s.vertical(39.63, 4.2, 44, level(2), 0.725);
  s.vertical(0.14, 35.59, 44, level(2), 0.75);
  s.wall(13.89, 35.54, 28, 0.21, level(2), level(3), ivory);
}
export function southern(s: Site, furnish: Furnish) {
  studio(s, furnish);
  gallery(s);
  hall(s);
  cafe(s);
  s.at(west, "426 音乐厅");
  // East stairs connect the lower lane to the foyer, the auditorium and
  // cafe terrace, then the roof crossing to the older studio wing.
  for (let i = 0; i < 3; i++) {
    const y = level(i);
    staircase(
      s,
      28,
      35,
      6.9,
      17,
      y,
      y + 3.84,
      floorID(i),
      i === 0 ? "音乐厅  ↱  折返  ↰  展厅" : "音乐厅 · " + (i + 1) + "F",
      false,
    );
  }
  const high = level(3);
  stairsAtTop(s, 28, 35, 6.9, 17, high, {
    left: [27.92, 28.08],
    right: [34.92, 35.08],
    continuousBack: true,
  });
  s.slab(28, 35, 17, 21.5, high, 5, stone, 0.19, true);
  s.slab(35, 39.7, 3.72, 21.5, high, 5, stone, 0.19, true);
  s.slab(-2.78, 35, 0.087, 6.85, high, 5, stone, 0.23, true);
  s.rail(28, 39.77, 21.42, high, 0.82);
  s.vertical(39.62, 3.83, 21.41, high, 0.74);
  s.rail(0.96, 35, 0.18, high, 0.58);
  s.rail(-2.78, 28, 6.76, high, 0.64);
  s.vertical(-2.64, 0.15, 6.8, high, 0.63);
  s.zone(-2.66, 35, 0.1, 6.86, high, "音乐厅上层 · 向北过桥往 A 楼", undefined, true);
  westGallery(s);
  s.at(west, "416 海侧");
  artsSeafront(s.c, s);
  s.at(west, "416 海侧");
  seaStair(s);
}
