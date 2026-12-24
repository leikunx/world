import type { BufferGeometry } from "three";
import type { Elevation, WallPen } from "./wall-geometry";

const granite = "#b0afa7",
  coping = "#c6c4b8",
  steel = "#283737";

// The stone jambs belong to the adjacent runs. Keep the pavement
// visible below a single narrow grille and two waist-high arms.
export function shoreEntry(
  c: WallPen,
  at: (u: number) => number,
  length: number,
  narrow: boolean,
  grille: BufferGeometry,
) {
  const width = length - 0.49;
  const y = Math.max(at(-width / 2), at(0), at(width / 2));
  c.base = y;
  const step = y - Math.min(at(-width / 2), at(width / 2));
  if (narrow) {
    c.solid(0, 0, length, 0.32, 2.17 + step, true);
    c.support(0, -step / 2, 0, width + 0.13, step + 0.11, 0.64, granite);
    c.add(grille, 0, 1.03, 0, width, 1.39, 1, steel);
    for (const side of [-1, 1]) {
      const u = side * (width / 2 - 0.017);
      c.box(u, 1.07, 0, 0.068, 2.06, 0.085, steel);
      for (const h of [0.35, 1.68]) c.box(u, h, 0, 0.129, 0.11, 0.12, "#5f5c4d");
    }
    c.box(width / 2 - 0.13, 1.02, 0, 0.157, 0.083, 0.159, "#ab7f3c");
    return;
  }
  c.solid(0, 0, length, 0.26, 1.08 + step, true);
  for (const side of [-1, 1]) {
    const u = side * (width / 2 - 0.14);
    const top = side === 1 ? 1.11 : 0.93;
    const foot = at(u) - y - 0.17;
    c.support(u, (foot + top) / 2, 0, 0.213, top - foot, 0.217, "#474945");
    c.box(u, top, 0, 0.244, 0.06, 0.246, coping);
    c.box(u, 0.63, 0, 0.221, 0.12, 0.228, "#ad5140");
  }
  c.box(0, 0.874, 0, width - 0.26, 0.119, 0.082, "#ede6d5");
  for (let i = -2; i <= 2; i++)
    c.box(i * 0.182 * width, 0.874, 0, width * 0.083, 0.121, 0.087, "#b43d32");
}

// The ochre street building sits in front of No. 6. The terrace
// recedes at the west and two angled panes turn back to the wall.
// The given line is the street face. All occupied depth is inland.
export const shoreDepth = 6.35;
export function shoreHouse(c: WallPen, ground: Elevation, width: number) {
  const d = shoreDepth;
  const x = width / 2;
  const sample = (u: number, v: number) => {
    const p = c.project(u, v);
    return ground(p.x, p.z);
  };
  const high = Math.max(sample(-x, 0), sample(0, 0), sample(x, 0));
  const base = Math.min(sample(-x, 0), sample(x, 0), sample(-x, -d), sample(x, -d)) - high - 0.28;
  const ochre = "#d2b281",
    light = "#e3d2aa",
    fascia = "#4c4746",
    glass = "#536361",
    sash = "#bcbcb2";
  c.base = high;
  c.solid(0, -d / 2, width, d, 6.76 - base, true);
  c.support(0, (0.36 + base) / 2, -d / 2, width, 0.36 - base, d, "#958775");
  c.box(0, 3.51, -d / 2, width, 6.34, d, ochre);
  c.box(0, 6.55, -d / 2, width + 0.19, 0.32, d + 0.22, fascia);
  const roof = (u: number, y: number, v: number, w: number, depth: number) => {
    const previous = c.rooftop;
    c.rooftop = true;
    c.box(u, y, v, w, 0.174, depth, coping);
    c.rooftop = previous;
  };
  roof(0, 6.77, -d / 2, width + 0.16, d + 0.2);
  const cut = 0.135 * width;
  c.solid(cut, -d / 2 - 0.65, width - 2 * cut, d - 1.3, 9.95 - base, true);
  c.box(cut, 8.21, -d / 2 - 0.65, width - 2 * cut, 2.84, d - 1.3, light);
  c.box(cut, 9.68, -d / 2 - 0.65, width - 2 * cut + 0.27, 0.19, d - 0.99, fascia);
  roof(cut, 9.84, -d / 2 - 0.65, width - 2 * cut + 0.32, d - 0.91);
  c.box(-x * 0.39, 7.51, -0.13, width * 0.58, 0.047, 0.045, steel);
  for (let i = 0; i <= 10; i++)
    c.box(-x * 0.97 + i * 0.058 * width, 7.18, -0.13, 0.037, 0.685, 0.037, steel);
  for (const side of [-1, 1]) {
    // Glazed upper bays and plain masonry reveals at the back.
    for (let i = 0; i < 4; i++) {
      const u = width * (-0.389 + 0.258 * i);
      const y = 4.89;
      const v = side === 1 ? 0 : -d;
      if (i === 3 && side === 1) continue;
      c.box(u, y, v, 2.23, 1.69, 0.091, sash);
      c.box(u, y, v + side * 0.057, 2.095, 1.54, 0.038, glass);
      for (const a of [-0.374, 0.374]) c.box(u + a, y, v + side * 0.091, 0.048, 1.59, 0.05, sash);
    }
    for (let i = 0; i < 3; i++) {
      const u = width * (-0.143 + 0.228 * i);
      const v = side === 1 ? -1.3 : -d;
      c.box(u, 8.25, v, 2.47, 1.43, 0.091, sash);
      c.box(u, 8.25, v + side * 0.06, 2.31, 1.29, 0.042, glass);
      c.box(u, 8.25, v + side * 0.082, 0.049, 1.31, 0.061, sash);
    }
  }
  for (const u of [-0.307 * width, -0.095 * width]) {
    c.box(u, 1.59, 0.045, 2.23, 2.54, 0.15, "#a58b6d");
    c.box(u, 1.58, 0.14, 2.09, 2.4, 0.071, "#2c393a");
    c.box(u, 1.57, 0.192, 0.046, 2.39, 0.061, steel);
    for (const h of [-0.102, 0.102]) c.box(u + h, 1.49, 0.233, 0.029, 0.47, 0.034, "#b29156");
    for (let j = 0; j < 3; j++) {
      const v = 0.317 + j * 0.32;
      const floor = sample(u, v) - high - 0.16,
        top = 0.37 - j * 0.14;
      c.support(u, (floor + top) / 2, v, 2.47, top - floor, 0.326, j === 0 ? "#b49281" : "#b1a08b");
    }
  }
  const bay = width * 0.274;
  c.box(bay, 1.91, 0.06, 1.97, 1.51, 0.159, sash);
  c.box(bay, 1.91, 0.16, 1.79, 1.39, 0.07, glass);
  for (let j = -2; j <= 2; j++) c.box(bay, 1.88 + j * 0.19, 0.22, 1.76, 0.034, 0.036, steel);
  for (const [floor, flush] of [
    [3.38, 0],
    [6.61, -1.3],
  ] as const) {
    c.box(bay, floor, flush + 0.29, 3.56, 0.56, 0.77, fascia);
    c.box(bay, floor + 1.52, flush + 0.261, 3.61, 2.48, 0.66, "#849491");
    for (let j = -3; j <= 3; j++)
      c.box(bay + j * 0.577, floor + 1.52, flush + 0.59, 0.042, 2.49, 0.069, sash);
    for (const side of [-1, 1]) {
      c.box(bay + side * 2.08, floor, flush + 0.32, 0.963, 0.56, 0.18, fascia, side * 0.785);
      c.box(
        bay + side * 2.08,
        floor + 1.52,
        flush + 0.278,
        0.928,
        2.48,
        0.098,
        "#758987",
        side * 0.785,
      );
    }
  }
}
