import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { physicsRoom } from "./physics-seat-plan";
import { apartments } from "./public-places";
import { galleryDepth } from "./teaching-passage";
import { archAxis, archStart, teachingSite } from "./zengcuoan-plan";

const green = "#294842";
const ivory = "#fff7df";
const gold = "#f8dfa4";
const thickness = 0.038;

type Line = { text: string; offset: number; height: number; color?: string };

function signFace(
  c: Campus,
  [x, y, z]: [number, number, number],
  width: number,
  yaw: number,
  name: string,
  lines: Line[],
) {
  const face = thickness / 2 + 0.005;
  const u = x + Math.sin(yaw) * face;
  const v = z + Math.cos(yaw) * face;
  for (const [index, line] of lines.entries()) {
    c.sign(
      line.text,
      u,
      y + line.offset,
      v,
      width - 0.1,
      line.height,
      "transparent",
      line.color ?? ivory,
      yaw,
      name + "-" + (index + 1),
    );
  }
}

function plaque(
  c: Campus,
  at: [number, number, number],
  [width, height]: [number, number],
  yaw: number,
  name: string,
  lines: Line[],
) {
  c.box(...at, width, height, thickness, green, yaw);
  signFace(c, at, width, yaw, name, lines);
}

// The 0.34 m player can round both corners within the continuous strip
// between the pier plinths and the tower wall. Trace that route on the
// paving, using the existing ground mesh builder and no walk obstacles.
function passageLine(c: Campus) {
  const rim = 0.12;
  const toe = 8.7;
  const corners = [
    [-rim, toe],
    [-rim, galleryDepth + rim],
    [archAxis - rim, galleryDepth + rim],
    [archAxis - rim, archStart],
    [archAxis + rim, archStart],
    [archAxis + rim, galleryDepth - rim],
    [rim, galleryDepth - rim],
    [rim, toe],
  ];
  const path = new GradedPaving(c);
  path.polygon(
    corners.map(([u, v]) => {
      const { x, z } = c.project(u!, v!);
      return [x, z];
    }),
    0.083,
    "#547260",
  );
  path.finish();
  c.scene.children.at(-1)!.name = "teaching-passage-line";
}

function courtyardDirections(c: Campus) {
  // Seat the double-sided panel in the west planter, within its existing
  // footprint and facing the people emerging from the arch.
  const at: [number, number, number] = [5.34, 1.65, 21.9];
  const yaw = Math.PI - 0.34;
  c.box(at[0], 0.76, at[2], 0.1, 1.46, 0.1, green);
  plaque(c, at, [1.86, 0.56], yaw, "teaching-court-branch", [
    { text: "分馆", offset: 0.114, height: 0.235, color: gold },
    { text: "绕过车架再右转", offset: -0.124, height: 0.182 },
  ]);
  signFace(c, at, 1.86, yaw + Math.PI, "teaching-court-classroom", [
    { text: "教学楼 →", offset: 0.114, height: 0.235, color: gold },
    { text: "穿双塔拱门", offset: -0.124, height: 0.182 },
  ]);
}

export function teachingSigns(c: Campus) {
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  try {
    c.place(...teachingSite);
    c.base = undefined;
    passageLine(c);
    // Read the instruction before leaving the arch. The walking strip
    // crosses in front of this gallery pier.
    plaque(c, [7.47, 1.8, 9.23], [0.87, 0.5], 0, "teaching-arch-stair", [
      { text: "二楼 203", offset: 0.11, height: 0.205, color: gold },
      { text: "到绿线左转", offset: -0.11, height: 0.192 },
    ]);
    // Keep the walker facing out down the last tread until reaching
    // the route strip. The first pier repeats the cue at the old bump.
    plaque(c, [0.3, 1.66, 10.952], [2.26, 0.73], Math.PI, "teaching-return-arch", [
      { text: "教学楼出口", offset: 0.216, height: 0.254, color: gold },
      { text: "到绿线再左转", offset: -0.014, height: 0.19 },
      { text: "通往分馆、公寓西门", offset: -0.224, height: 0.175 },
    ]);
    plaque(c, [3.54, 1.63, 8.98], [0.68, 0.28], -Math.PI / 2, "teaching-pier-detour", [
      { text: "绿线 →", offset: 0, height: 0.223 },
    ]);

    // The east inner jamb faces someone walking east along the strip.
    // On this face a right arrow points outward through the arch.
    plaque(c, [archAxis + 2.38, 1.63, 11.87], [1.55, 0.5], -Math.PI / 2, "teaching-arch-exit", [
      { text: "教学楼出口 →", offset: 0.1, height: 0.22 },
      { text: "穿拱进入前院", offset: -0.116, height: 0.177 },
    ]);
    courtyardDirections(c);

    c.place(apartments.x, apartments.z, apartments.yaw);
    c.base = apartments.floor + apartments.rise;
    // The opening begins at z = -9.72. Use the solid partition alongside
    // it and keep the text above the stair handrail on the landing side.
    const { code, course, topic, formula } = physicsRoom;
    plaque(c, [1.87, 2.057, -8.97], [1.42, 1.02], -Math.PI / 2, "teaching-203-timetable", [
      { text: code + " 游戏课表", offset: 0.375, height: 0.215, color: gold },
      { text: course, offset: 0.151, height: 0.18 },
      { text: topic, offset: -0.038, height: 0.171 },
      { text: formula, offset: -0.213, height: 0.154 },
      { text: "窗边课桌 · 物理练习", offset: -0.386, height: 0.157 },
    ]);
    plaque(c, [2.13, 1.7, -8.97], [1.32, 0.48], Math.PI / 2, "teaching-203-exit", [
      { text: "回楼梯 →", offset: 0.096, height: 0.205 },
      { text: "经后窗侧开口", offset: -0.105, height: 0.17 },
    ]);
  } finally {
    Object.assign(c, { ox, oz, axis, base, lot, finishKey, rooftop });
  }
}
