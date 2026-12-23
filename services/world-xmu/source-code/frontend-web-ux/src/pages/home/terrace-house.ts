import { eastTwentyFive } from "./east-plan";
import type { Elevation, WallPen } from "./wall-geometry";

type Entry = (lip: number, front: number, width: number, top: number) => void;

// The building above the ivy wall has a continuous parapet, three raised
// stair enclosures and paired pink bays facing the parking lane. Share the
// same envelope between the sandbox and the game, sampling each terrain.
export function terraceHouse(c: WallPen, ground: Elevation, steps?: Entry) {
  const { base, rooftop, lot, ox, oz, axis } = c;
  const [x, z, yaw, w, d] = eastTwentyFive;
  const half = d / 2,
    pitch = w / 3,
    level = 3.08,
    height = level * 7;
  const tile = "#e4ded3",
    trim = "#eee6d8",
    sill = "#c78f81",
    grout = "#ac776b";
  const metal = "#736c66",
    gray = "#918579";
  c.place(x, z, yaw);
  c.lot = "";
  c.rooftop = false;
  const at = (u: number, v: number) => {
    const p = c.project(u, v);
    return ground(p.x, p.z);
  };
  const floor = at(-pitch, -half) + 0.34;
  c.base = floor;
  let low = -0.4;
  for (let n = 0; n <= 30; n++)
    for (const s of [-1, 1]) low = Math.min(low, at(w * (n / 30 - 0.5), s * half) - floor - 0.38);
  // Recess the continuous south face behind the projecting balcony fronts.
  c.support(0, low / 2, -0.49, w - 0.08, -low + 0.12, d - 1.07, gray);
  c.box(0, height / 2, -0.49, w, height, d - 0.98, tile);
  c.solid(0, 0, w, d, height + 0.63 - low, true);

  for (const side of [-1, 1]) {
    const edge = side * (w / 2 + 0.018);
    for (let j = 0; j < 7; j++) {
      const y = level * j;
      c.box(edge, y + 0.23, -0.49, 0.048, 0.32, d - 0.96, sill);
      for (const v of [-2.98, 1.92]) c.box(edge, y + 1.68, v, 0.062, 1.19, 0.78, "#4c5154");
    }
  }
  for (let j = 0; j < 7; j++) {
    const y = level * j;
    c.box(0, y + 0.13, -half - 0.028, w, 0.23, 0.075, trim);
    for (const section of [-pitch, 0, pitch]) {
      for (const side of [-1, 1]) {
        const u = section + side * 5.13;
        const t = section + side * 2.01;
        const glass = (j + side + Math.round(section / pitch)) & 1 ? "#6a7674" : "#4c5b62";
        // Projected bays have a deep sill and a narrow strip of glazing on
        // the return. Thin frames are batched with the rest of the row.
        c.box(u, y + 0.55, half - 0.51, 4.12, 1.1, 1.05, sill);
        c.box(u, y + 0.98, half + 0.018, 4.16, 0.095, 0.09, grout);
        c.box(u, y + 1.98, half - 0.57, 3.98, 1.85, 1.02, glass);
        c.box(u, y + 2.97, half - 0.52, 4.16, 0.24, 1.09, trim);
        for (const divider of [-1.94, -0.91, 0, 0.91, 1.94])
          c.box(u + divider, y + 1.99, half - 0.042, 0.055, 1.86, 0.072, metal);
        c.box(u, y + 2.45, half - 0.036, 3.93, 0.054, 0.074, metal);
        for (const a of [t, section + side * 8.31]) {
          c.box(a, y + 1.68, half - 0.95, 1.78, 1.53, 0.113, glass);
          c.box(a, y + 0.886, half - 0.887, 1.94, 0.096, 0.226, trim);
          c.box(a, y + 1.68, half - 0.884, 0.054, 1.53, 0.052, metal);
        }
        // Several apartments have a condenser mounted just outside the
        // window. Keep the brackets behind the balcony line.
        if (j && (j + side + Math.round(section / pitch)) % 3) {
          const slot = section + side * 1.47;
          c.box(slot, y + 0.63, half - 0.74, 0.81, 0.54, 0.39, "#bcb6a7");
          c.box(slot, y + 0.63, half - 0.532, 0.46, 0.425, 0.048, "#777c74");
        }
        for (const a of [section + side * 3.86, section + side * 7.61]) {
          c.box(a, y + 1.75, -half - 0.067, 2.34, 1.52, 0.146, glass);
          c.box(a, y + 1.75, -half - 0.15, 0.068, 1.54, 0.06, metal);
          c.box(a, y + 0.915, -half - 0.14, 2.55, 0.112, 0.32, sill);
        }
      }
      if (j > 0) {
        c.box(section, y + 1.46, -half - 0.057, 3.62, level, 0.15, sill);
        c.box(section, y + 1.38, -half - 0.154, 1.62, 1.98, 0.095, "#575e5e");
        c.box(section, y + 1.4, -half - 0.207, 0.058, 2, 0.046, trim);
      }
    }
  }
  c.rooftop = true;
  c.box(0, height + 0.05, 0, w + 0.24, 0.2, d + 0.18, trim);
  c.box(0, height + 0.18, 0, w - 0.22, 0.12, d - 0.26, "#a39b8c");
  for (const s of [-1, 1]) {
    c.box(s * (w / 2 - 0.11), height + 0.35, 0, 0.22, 0.53, d, tile);
    c.box(0, height + 0.35, s * (half - 0.11), w - 0.44, 0.53, 0.22, tile);
  }
  for (const u of [-pitch, 0, pitch]) {
    c.box(u, height + 1.42, -2.99, 3.68, 2.53, 4.17, tile);
    c.box(u, height + 2.76, -2.99, 3.95, 0.22, 4.43, sill);
    c.box(u, height + 1.33, -0.88, 1.04, 2.18, 0.1, "#656461");
  }
  c.rooftop = false;
  // The north lane slopes down to the east. Set each landing at the
  // local grade while keeping the three stair towers on a single roof.
  for (const u of [-pitch, 0, pitch]) {
    c.place(x, z, yaw);
    const door = c.project(u, -half),
      lip = 0.85,
      front = 1.97,
      width = 2.64;
    const top = Math.max(
      at(u, -half) + 0.27,
      at(u, -half - front) + 0.24,
      at(u, -half - front - 1.1) + 0.1,
    );
    c.place(door.x, door.z, yaw + Math.PI);
    c.base = top;
    c.box(0, 1.28, 0.078, 2.27, 2.56, 0.18, "#535454");
    for (const s of [-1, 1]) {
      c.box(s * 1.23, 1.375, 0.14, 0.24, 2.75, 0.32, trim);
      c.box(s * 0.55, 1.58, 0.173, 0.89, 1.39, 0.065, "#38444a");
      c.box(s * 0.102, 1.24, 0.23, 0.027, 0.44, 0.052, trim);
    }
    c.box(0, 2.72, 0.51, 3.41, 0.21, 1.46, sill);
    c.box(0, 2.859, 0.51, 3.45, 0.075, 1.48, trim);
    c.support(0, -0.28, lip / 2, width, 0.56, lip, gray);
    steps?.(lip, front, width, top);
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.rooftop = rooftop;
  c.lot = lot;
}
