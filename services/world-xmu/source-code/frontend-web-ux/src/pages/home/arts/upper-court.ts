import { gateFrame } from "../arts-plan";
import { disk } from "../campus";
import { canopy } from "../plants";
import { bridgeStairs } from "./bridge-stairs";
import { lanternGallery } from "./lantern-gallery";
import { base, frame, north, level, plaza, ivory, stone, trim, steel, type Site } from "./frame";
import {
  bridgeFoot,
  courtTop,
  gateLanding,
  gateStairs,
  innerStairs,
  pier,
  returnShelf,
  rockShelf,
  shelfList,
  upperShelf,
  type Rise,
  type Shelf,
} from "./terrace-plan";

// Each rail follows the edge all the way to its landing. Space outside of
// the stonework is blocked continuously, including between the uprights.
function edge(s: Site, deck: Shelf, index: number, kind: "rail" | "stone" | "parapet" = "rail") {
  const a = deck.outline[index]!,
    b = deck.outline[(index + 1) % deck.outline.length]!;
  const dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.hypot(dx, dz);
  const y = deck.y;
  s.at(frame({ ...a, yaw: Math.atan2(-dz, dx) }, length / 2, 0));
  // The terrace mesh already includes the full retaining face. The safety
  // barrier sits inside it, without a second skirt jutting into the stair.
  if (kind === "stone") {
    const clockwise =
      deck.outline.reduce((area, p, i) => {
        const q = deck.outline[(i + 1) % deck.outline.length]!;
        return area + p.x * q.z - p.z * q.x;
      }, 0) < 0;
    s.block(0, clockwise ? -0.07 : 0.07, length, 0.14, deck.bottom, y);
  }
  if (kind === "parapet") {
    s.wall(0, 0, length + 0.026, 0.21, y - 0.25, y + 0.89, ivory);
    s.box(0, 0, length + 0.026, 0.23, y + 0.89, y + 0.94, trim);
    return;
  }
  s.block(0, 0, length, 0.12, y, y + 1.04);
  s.box(0, 0, length + 0.034, 0.153, y + 0.913, y + 1.04, ivory);
  const posts = Math.ceil(length / 1.26);
  for (let i = 0; i <= posts; i++)
    s.box(length * (i / posts - 0.5), 0, 0.104, 0.123, y, y + 0.935, ivory);
}
function stairs(s: Site, r: Rise, wall: boolean) {
  const { at, width, count, run, low, high, floor, title } = r;
  s.at(at);
  const dy = high - low,
    rise = dy / count,
    d = run * count;
  const deck = s.floor.flight(s.c, 0, 0, width, run, count, base + high, rise, floor);
  deck.hint = title;
  const lower = plaza - 0.11;
  for (let j = 0; j < count; j++) {
    const z = -j * run,
      h = low + (j + 1) * rise;
    s.box(0, z - run / 2, width, run, lower, h, stone);
    s.box(0, z - 0.019, width, 0.043, h - 0.035, h + 0.002, "#ded9cf");
  }
  // Catch pedestrians approaching from the floor below a raised stair.
  if (!wall) s.block(0, -d / 2, width, d, plaza - 0.17, low - 0.195);
  const tilt = Math.atan2(dy, d),
    span = Math.hypot(d, dy);
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.063);
    s.c.box(x, low + dy * 0.5 + 0.98, -d / 2, 0.152, 0.134, span, ivory, 0, 0, tilt);
    s.c.box(x, low + dy * 0.5 + 0.09, -d / 2, 0.154, 0.19, span, trim, 0, 0, tilt);
    const posts = Math.ceil(d / 1.04);
    for (let j = 0; j <= posts; j++) {
      const h = low + (dy * j) / posts;
      s.box(x, (-d * j) / posts, 0.105, 0.106, h + 0.037, h + 0.945, ivory);
    }
    for (let j = 0; j < count; j += 2) {
      const last = Math.min(j + 2, count);
      s.block(
        x,
        (-(j + last) * run) / 2,
        0.139,
        (last - j) * run,
        plaza - 0.11,
        low + rise * last + 1.05,
      );
    }
  }
}
function gateTurn(s: Site) {
  s.at(gateFrame, "414 广场");
  for (const r of gateStairs) stairs(s, r, true);
  edge(s, gateLanding, 2, "stone");
  edge(s, courtTop, 0, "parapet");
  for (const k of [15, 16, 17]) edge(s, courtTop, k, "stone");
  // Granite face visible through the bilingual gateway. The lower covered
  // route goes round the southeast end, clear of the stair landing.
  s.at(gateFrame);
  const high = level(1);
  // Keep the stair end fixed. The gate turn is diagonal to this wall,
  // so the full notice case and cap must finish before the walking line.
  const left = -12.1,
    right = 1.4,
    middle = (left + right) / 2;
  s.wall(middle, -4.066, right - left, 0.223, plaza - 0.08, high, "#a28a72");
  s.box(middle, -4.066, right - left, 0.259, high, high + 0.138, trim);
  s.rail(-9.13, 4.66, -4.044, high, 0.19);
  s.zone(-5.81, -3.65, -3.89, -1.07, gateLanding.y, "方门内 · 中间平台", undefined, true);
  // The notice board is a physical case, without copied event photographs.
  const board = right - 1.07;
  s.box(board, -3.898, 1.89, 0.1, plaza + 1, plaza + 2.27, steel);
  for (let j = 0; j < 4; j++) {
    const x = board + (j - 1.5) * 0.45;
    s.box(
      x,
      -3.836,
      0.419,
      0.035,
      plaza + 1.05,
      plaza + 2.22,
      ["#354e61", "#a25f52", "#853834", "#496074"][j]!,
    );
    for (let k = 0; k < 5; k++)
      s.box(
        x,
        -3.81,
        0.34 - k * 0.036,
        0.025,
        plaza + 1.97 - 0.091 * k,
        plaza + 2 - 0.091 * k,
        "#efdebd",
      );
    s.box(x, -3.811, 0.23, 0.025, plaza + 1.149, plaza + 1.32, "#dbd0b0");
  }
  s.label(
    "←  A 楼    |    展厅 · 音乐厅  →",
    right - 1.75,
    -3.843,
    plaza + 2.65,
    3.29,
    0.44,
    0,
    "#354e51",
    "#f7f1e7",
  );
  if (!s.c.scene.userData.artSection) {
    for (let i = 0; i < 24; i++) {
      const h = high + 0.18 + Math.cos(i * 9.9) * 0.16;
      s.c.add(
        canopy,
        -8.9 + i * 0.54,
        h,
        -4.08,
        0.98,
        0.59 + 0.1 * Math.sin(i * 5.4),
        0.68,
        i % 3 ? "#54703c" : "#799454",
        0.25 * i,
      );
    }
  }
  lanternGallery(s);
  edge(s, courtTop, 7, "parapet");
  // Keep the return closed against the end wall, clear of the floor above.
  s.at(north);
  s.column(-11.63, 0.36, 0.272, plaza, high - 0.28);
  s.column(-18.12, -13.43, 0.313, plaza, high - 0.28);
  s.zone(-22, -7, -20, -3, high, "石刻广场 · 白圆筒后方通往内院", undefined, true);
  s.zone(-7, 0, -6, 2, high, "艺术广场 · A 楼二层入口", undefined, true);
}

// A lawn, hedge and one low tree are visible across the reverse view of
// the bridge. Leave a clear path to both stairs at the top of the short run.
function rockGarden(s: Site) {
  const y = rockShelf.y;
  s.box(-3.42, -31.64, 5.88, 2.04, y - 0.017, y + 0.017, "#75894f");
  s.box(-3.42, -32.48, 5.92, 0.388, y, y + 0.23, "#aa947e");
  s.block(-3.42, -32.48, 5.92, 0.388, y, y + 0.604);
  s.column(-1.172, -31.23, 0.084, y, y + 2.495, "#655342");
  if (s.c.scene.userData.artSection) return;
  for (let k = 0; k < 10; k++)
    s.c.add(
      canopy,
      -6.08 + k * 0.594,
      y + 0.482,
      -32.446,
      0.53,
      0.308,
      0.453,
      k % 3 ? "#426737" : "#668549",
      k,
    );
  for (let k = 0; k < 4; k++)
    s.c.add(
      canopy,
      -1.28 + 0.44 * Math.sin(4 * k),
      y + 2.24 + 0.36 * k,
      -31.23 + 0.45 * Math.cos(4 * k),
      1.16,
      1.12,
      1.29,
      k === 2 ? "#6b8b4d" : "#41683d",
      k,
    );
}

function courtyard(s: Site) {
  s.at(north, "418 斜桥");
  // Lower court goes under the bridge, the upper apron and past the rock.
  // The tall cut stone terraces are not tunnels.
  s.zone(-34, 0, -36, -17.46, plaza, "斜桥下 · 穿院往 F 楼", undefined, true);
  for (const r of innerStairs) stairs(s, r, false);
  for (const k of [11, 12, 14]) edge(s, courtTop, k);
  for (const k of [1, 2, 6, 7, 8, 9, 10, 11]) edge(s, rockShelf, k, "stone");
  s.at(north, "419 B楼");
  rockGarden(s);
  s.block(-2.215, -30.19, 14.83, 5.12, plaza - 0.12, rockShelf.y - 0.15);
  s.block(9.415, -22.885, 19.11, 5.41, plaza - 0.12, rockShelf.y - 0.15);
  s.block(17.035, -27.05, 3.87, 2.9, plaza - 0.12, rockShelf.y - 0.15);
  s.block(6.73, -28.69, 3.06, 6.18, plaza - 0.12, returnShelf.y - 0.15);
  s.block(17.035, -32.27, 3.87, 7.54, plaza - 0.12, upperShelf.y - 0.15);
  // Side of the hill continuing down along the lower flight. A narrow
  // garden strip separates the two parallel runs at the western turn.
  s.wall(11.68, -28.69, 6.84, 0.38, plaza - 0.1, returnShelf.y - 0.06, "#a28a72");
  s.box(11.68, -28.69, 6.84, 0.38, returnShelf.y - 0.07, returnShelf.y, "#738156");
  s.zone(-9.6, 5.12, -32.74, -27.62, rockShelf.y, "内院 · 往东绕过石台上白栏梯", undefined, true);
  s.zone(5.19, 8.28, -31.79, -25.59, returnShelf.y, "内院 · 白栏折返平台", undefined, true);
  s.zone(15.09, 18.97, -36, -28.5, upperShelf.y, "内院上平台 · E 楼四层", undefined, true);
  edge(s, returnShelf, 0, "stone");
  edge(s, returnShelf, 2, "stone");
  edge(s, returnShelf, 3, "stone");
  edge(s, upperShelf, 0, "stone");
  edge(s, upperShelf, 1, "stone");
  s.at(north);
  s.vertical(15.17, -36, -31.78, upperShelf.y, 0.15);
  edge(s, rockShelf, 12, "stone");
  edge(s, rockShelf, 14, "stone");
  // Broad low wall and trees at the base of the rock cut.
  s.at(north);
  s.wall(6.69, -19.52, 11.9, 1.14, plaza, plaza + 0.39, "#aa947e");
  s.box(6.69, -19.52, 11.82, 1.09, plaza + 0.39, plaza + 0.43, "#70925e");
  for (let i = 0; i < 3; i++) {
    const x = 1.9 + i * 4.43;
    s.column(x, -19.58, 0.142, plaza + 0.425, plaza + 3.8, "#70594b");
    if (!s.c.scene.userData.artSection)
      for (let k = 0; k < 3; k++)
        s.c.add(
          canopy,
          x + 0.27 * k,
          plaza + 3.65 + 0.32 * k,
          -19.31,
          1.83,
          1.46,
          1.38,
          k === 1 ? "#668353" : "#446843",
          k,
        );
  }
  s.at(north);
  // Short open-air crossing on the southern roof, away from the named
  // diagonal. No second title panel or false cylindrical towers here.
  s.slab(-2.74, 0.52, -6.06, 1.43, level(3), 5, "#c2bfb4", 0.26, true);
  s.vertical(-2.674, -6, 0.4, level(3), 0.53);
  s.vertical(0.46, -6, 0.4, level(3), 0.53);
  s.zone(-2.73, 0.52, -6, 0.17, level(3), "露台 · A 楼与音乐厅屋面", undefined, true);
}
function whiteTower(s: Site) {
  s.at(pier, "417 A楼");
  const foot = level(1),
    top = level(4) + 1.91;
  // A slim slot separates the pale curved shells.
  s.column(0, 0, 1.82, foot - 0.05, top);
  s.c.rooftop = true;
  s.c.add(disk, 0, top + 0.01, 0, 1.67, 0.032, 1.66, "#a09d90");
  s.c.rooftop = false;
  for (let k = 0; k < 30; k++) {
    const phi = ((k + 0.5) * 2 * Math.PI) / 30;
    s.box(
      1.751 * Math.sin(phi),
      1.751 * Math.cos(phi),
      0.371,
      0.12,
      top - 0.09,
      top + 0.192,
      ivory,
      phi,
    );
  }
  s.box(0, 1.8, 0.321, 0.08, foot + 0.11, top, "#334951");
  for (let j = 1; j < 15; j++)
    s.box(0, 1.866, 0.33, 0.047, foot + j * 0.982 - 0.043, foot + j * 0.982, trim);
  for (const side of [-1, 1]) s.box(0.19 * side, 1.868, 0.059, 0.19, foot - 0.001, top, ivory);
  s.at(north);
  s.box(-7.543, -14.9, 1.174, 2.36, foot, level(4), ivory);
  s.box(-7.15, -17.63, 3.83, 1.61, level(3) - 0.34, level(4), ivory);
  s.block(-7.15, -17.63, 3.83, 1.61, level(3) - 0.34, level(4));
  s.block(-7.543, -14.9, 1.174, 2.36, foot, level(4));
  s.label("A", -7.64, -13.67, foot + 2.6, 0.84, 0.79, 0, "#466264", "#fff9ed");
}
export function upperCourt(s: Site) {
  s.at({ x: north.x, z: north.z, yaw: 0 }, "414 广场");
  for (const b of shelfList)
    s.floor.terrace(
      b.outline.map((p) => [p.x, p.z]),
      base + b.y,
      b.floor,
      b === bridgeFoot ? base + b.bottom : undefined,
    );
  gateTurn(s);
  courtyard(s);
  bridgeStairs(s);
  whiteTower(s);
}
