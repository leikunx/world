import type { Campus } from "./campus";
import { physicsRoom } from "./physics-seat-plan";
import { apartments } from "./public-places";
import { teachingSite } from "./zengcuoan-plan";

const green = "#294842";
const ivory = "#fff7df";
const gold = "#f8dfa4";
const thickness = 0.038;

type Line = { text: string; offset: number; height: number; color?: string };

function plaque(
  c: Campus,
  [x, y, z]: [number, number, number],
  [width, height]: [number, number],
  yaw: number,
  name: string,
  lines: Line[],
) {
  c.box(x, y, z, width, height, thickness, green, yaw);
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

export function teachingSigns(c: Campus) {
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  try {
    c.place(...teachingSite);
    c.base = undefined;
    // Read the instruction before leaving the arch. The walking strip
    // crosses in front of this gallery pier.
    plaque(c, [7.47, 1.8, 9.23], [0.87, 0.5], 0, "teaching-arch-stair", [
      { text: "二楼 203", offset: 0.11, height: 0.205, color: gold },
      { text: "出拱后左转", offset: -0.11, height: 0.192 },
    ]);
    // The tower's inner wall faces the returning player at the foot of
    // the central steps. Its left end on screen leads back to the arch.
    plaque(c, [0.65, 1.65, 10.952], [1.78, 0.52], Math.PI, "teaching-return-arch", [
      { text: "← 双塔拱门", offset: 0.105, height: 0.223 },
      { text: "往海韵学生公寓西门", offset: -0.12, height: 0.17 },
    ]);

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
