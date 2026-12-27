import type { Campus } from "./campus";
import { map, type Pair } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { porchPlate } from "./porch-sign";
import { terrainHeight } from "./relief";

type Front = {
  key: string;
  name: string;
  frame: [x: number, z: number, yaw: number];
  base: number;
  walk: Pair;
  look: Pair;
  pitch: number;
  range: [inner: number, outer: number, halfWidth: number];
  plate: { depth: number; height: number; width: number; color: string };
  access: { label: string; hint: string };
};

function at([x, z, yaw]: Front["frame"], u: number, v: number): Pair {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return [x + u * cos + v * sin, z - u * sin + v * cos];
}

// Use the ninth bay of the western arcade in historic.ts. The view from
// the left edge of its pavement keeps the trunk and leaves off the plaque.
const arcade = [-977, -250, -0.437] satisfies Front["frame"];
const bay = -106.31 + (8.5 * (-52.89 + 106.31)) / 13;
const arcadeFrame: Front["frame"] = [...at(arcade, bay, -1.64), arcade[2]];
const arcadePlate = { depth: -2.305, height: 1.8, width: 1.36, color: "#484b37" };
const tonganOne: Front = {
  key: "b382371",
  name: "同安一",
  frame: arcadeFrame,
  base: terrainHeight(...at(arcadeFrame, 0, arcadePlate.depth)),
  walk: at(arcadeFrame, -1.75, 4.64),
  look: at(arcadeFrame, 0, -2.36),
  pitch: -0.075,
  range: [0, 6.3, 2.45],
  plate: arcadePlate,
  access: {
    label: "拱廊外 · 仅外观",
    hint: "可在步道上查看拱廊与游戏楼牌。游戏内开放楼外参观。",
  },
};

const southernPorches = [
  { key: "b382380", name: "同安二", id: 156122782, pitch: -0.11, color: "#344751" },
  { key: "b380569", name: "囊萤楼", id: 156122793, pitch: -0.1, color: "#66382f" },
];

// Match the street-facing Blender lintels and the runtime short stairs.
// The north side of 囊萤楼 has its own existing inscription.
const fronts: Front[] = [
  tonganOne,
  ...southernPorches.flatMap(({ key, name, id, pitch, color }): Front[] => {
    const outline = map.buildings.find(([building]) => building === id)?.[2];
    const face = outline && frontagePlan(outline, bayWidth(id), id).find((f) => f.index === 2);
    if (!face) return [];
    const door = publicPorch(id, face);
    if (door === undefined) return [];
    const frame: Front["frame"] = [...at([face.x, face.z, face.yaw], door, 0), face.yaw];
    return [
      {
        key,
        name,
        frame,
        base: porchLevel({ ...face, door }),
        walk: at(frame, 0, 6),
        look: at(frame, 0, 0.65),
        pitch,
        range: [0.6, 7.1, 2.65],
        plate: { ...porchPlate, width: 1.7, color },
        access: {
          label: "雨棚外 · 仅外观",
          hint: "沿短阶可到雨棚下查看游戏楼牌。游戏内玻璃门关闭。",
        },
      },
    ];
  }),
];

function frontFor(key: string) {
  return fronts.find((front) => front.key === key);
}

export function oldHallName(key: string) {
  return frontFor(key)?.name;
}

export function oldHallHint(key: string) {
  const front = frontFor(key);
  if (front) return front.name + " · " + front.access.label;
}

export function oldHallVisit(key: string) {
  const front = frontFor(key);
  if (!front) return;
  const { walk, look, pitch, access } = front;
  return { walk, look, pitch, access };
}

export function oldHallAt(x: number, z: number) {
  return fronts.find(({ frame: [east, south, yaw], range: [inner, outer, halfWidth] }) => {
    const dx = x - east;
    const dz = z - south;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const depth = dx * sin + dz * cos;
    const across = dx * cos - dz * sin;
    return depth >= inner && depth <= outer && Math.abs(across) <= halfWidth;
  })?.key;
}

export function oldHallPlates(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, finishKey, rooftop } = c;
  c.lot = c.finishKey = "";
  c.rooftop = false;
  for (const front of fronts) {
    const { depth, height, width, color } = front.plate;
    const paper = "#f1e6d3";
    const labelWidth = width * 0.44;
    const titleWidth = width - labelWidth - 0.045;
    c.place(...front.frame);
    c.base = front.base;
    c.box(0, height, depth - 0.026, width + 0.04, 0.275, 0.048, "#806e55");
    c.sign(
      "游戏导览",
      -width / 2 + labelWidth / 2,
      height,
      depth,
      labelWidth,
      0.234,
      paper,
      color,
      0,
      front.key + "-guide",
    );
    c.sign(
      front.name,
      width / 2 - titleWidth / 2,
      height,
      depth,
      titleWidth,
      0.234,
      color,
      paper,
      0,
      front.key + "-guide-name",
    );
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.finishKey = finishKey;
  c.rooftop = rooftop;
}
