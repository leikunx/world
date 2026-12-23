import { guoguangArcades } from "./guoguang";
import { hillsideLots, lingyunTen } from "./hillside-lots";
import type { Elevation, WallPen } from "./wall-geometry";

// These three supplemental blocks do not replace any part of the Blender
// master. Draw them on the active surface in the walk and colour sandbox.
export function hillsideHomes(
  c: WallPen,
  elevation: Elevation,
  steps?: (back: number, width: number) => void,
) {
  const { base, rooftop, lot, ox, oz, axis } = c;
  c.lot = "";
  for (const [key, [x, z, yaw, w, d]] of Object.entries(hillsideLots)) {
    c.place(x, z, yaw);
    const tower = key === "b390908",
      short = key === "b391407";
    const floors = tower ? 7 : short ? 2 : 3;
    const story = tower ? 3.06 : 3.26,
      height = floors * story;
    const side = d / 2,
      edge = w / 2;
    const trim = tower ? "#e8dfcc" : "#d6cfbf";
    const render = tower ? "#c6a188" : short ? "#c1ac91" : "#979189";
    const glass = tower ? "#325958" : "#4a595b";
    const at = (u: number, v: number) => {
      const p = c.project(u, v);
      return elevation(p.x, p.z);
    };
    c.rooftop = false;
    // Keep both corners of the entrance above the crossfall. The ground
    // rises across the front of Jingxian 5 and falls away along its return.
    c.base = Math.max(
      at(0, -side) + 0.04,
      at(-1.27, -side - 1.8) - 0.144,
      at(1.27, -side - 1.8) - 0.144,
    );
    let low = -0.18;
    for (const s of [-1, 1])
      for (let j = 0; j <= 12; j++) {
        low = Math.min(
          low,
          at(w * (j / 12 - 0.5), s * side) - c.base - 0.26,
          at(s * edge, d * (j / 12 - 0.5)) - c.base - 0.26,
        );
      }
    c.support(0, (low + 0.32) / 2, 0, w - 0.15, 0.32 - low, d - 0.15, "#83796e");
    c.box(0, height / 2 + 0.14, 0, w - 0.32, height - 0.2, d - 0.5, render);
    c.solid(0, 0, w, d, height + 0.52 - low, true);
    const bays = tower ? 7 : 5,
      span = (w - 0.62) / bays;
    for (const s of [-1, 1]) {
      const face = s * (side - 0.21);
      for (let j = 0; j < floors; j++) {
        const y = j * story;
        c.box(0, y + 0.27, face, w - 0.26, 0.17, 0.17, trim);
        for (let b = 0; b < bays; b++) {
          const u = (b - (bays - 1) / 2) * span;
          if (s < 0 && !j && !u) continue;
          const bay = tower && s > 0 && j > 0;
          const width = span * (tower ? 0.8 : 0.59);
          c.box(u, y + 1.8, face, width, 1.65, 0.11, glass);
          c.box(u, y + 1.8, face + s * 0.06, 0.073, 1.65, 0.08, trim);
          c.box(u, y + 2.34, face + s * 0.06, width, 0.064, 0.08, trim);
          c.box(u, y + 0.96, face, width + 0.2, 0.12, 0.29, trim);
          if (bay) {
            c.box(u, y + 0.59, face + 0.21, width + 0.29, 0.66, 0.54, "#b28c72");
            c.box(u, y + 1.16, face + 0.44, width + 0.33, 0.063, 0.069, trim);
            for (const sign of [-1, 1])
              c.box(u + sign * width * 0.52, y + 1, face + 0.44, 0.06, 0.34, 0.07, trim);
          }
        }
        c.box(s * (edge - 0.132), y + 1.7, 0, 0.1, 1.53, 1.24, glass);
      }
      if (tower)
        for (let i = 0; i <= bays; i++)
          c.box((i - bays / 2) * span, height / 2, face, 0.19, height, 0.39, trim);
    }
    // Exposed granite skirt, a head moulding and recessed glazed doors.
    c.box(0, 0.23, 0, w - 0.055, 0.16, d - 0.05, trim);
    for (const s of [-1, 1]) {
      if (short) {
        for (let j = 0; j < 5; j++) {
          const u = ((j - 2) * w) / 5;
          if (at(u, s * side) < c.base - 1.02) {
            c.box(u, -0.51, s * (side - 0.045), 1.44, 0.57, 0.12, "#4c5150");
            c.box(u, -0.51, s * (side + 0.02), 0.078, 0.57, 0.06, trim);
            c.box(u, -0.84, s * (side + 0.051), 1.6, 0.09, 0.24, trim);
          }
        }
      }
      c.box(s * 1.19, 1.56, -side + 0.04, 0.236, 2.73, 0.47, trim);
      c.box(s * 0.12, 1.4, -side - 0.09, 0.04, 0.48, 0.055, "#d2b27e");
      c.box(s * 1.18, 2.94, -side - 0.37, 0.21, 0.16, 1.12, "#716456");
    }
    c.box(0, 1.57, -side + 0.11, 2.14, 2.7, 0.27, "#2b4045");
    c.box(0, 1.56, -side - 0.043, 0.068, 2.68, 0.068, trim);
    c.box(0, 2.47, -side - 0.043, 2.13, 0.083, 0.068, trim);
    c.box(0, 2.92, -side - 0.48, 3.25, 0.18, 1.5, tower ? "#935942" : "#817260");
    c.box(0, 3.05, -side - 0.51, 3.37, 0.1, 1.56, trim);
    if (steps) steps(-side, w);
    else {
      for (let j = 0; j <= 2; ++j) {
        const h = 0.235 - j * 0.11;
        c.support(
          0,
          (low + h) / 2,
          -side - (j === 0 ? 0.48 : 0.68 + 0.45 * j),
          2.54,
          h - low,
          j ? 0.45 : 0.87,
          "#ab9c89",
        );
      }
    }
    c.rooftop = true;
    c.box(0, height + 0.1, 0, w, 0.25, d, trim);
    c.box(0, height + 0.27, 0, w - 0.32, 0.13, d - 0.32, tower ? "#bf744f" : "#887d70");
    for (const s of [-1, 1]) {
      c.box(0, height + 0.37, s * (side - 0.11), w, 0.37, 0.22, trim);
      c.box(s * (edge - 0.11), height + 0.37, 0, 0.22, 0.37, d - 0.44, trim);
    }
    if (tower) {
      c.box(-7.75, height + 1, -0.74, 3.09, 1.44, 3.6, render);
      c.box(-7.75, height + 1.8, -0.74, 3.39, 0.17, 3.96, trim);
    }
  }
  lingyunBalconies(c, elevation);
  guoguangArcades(c, elevation);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
  c.place(ox, oz, axis);
}

// The 2021 conversion photo shows the projecting red and white bays
// behind the low rail. Follow the eleven existing window axes, leaving
// the porch, stairs, roof and the original height of the shell intact.
function lingyunBalconies(c: WallPen, elevation: Elevation) {
  const { front, center, width, yaw } = lingyunTen;
  c.place(...front, yaw);
  c.base = elevation(...center);
  c.rooftop = false;
  const bay = width / 11;
  const white = "#f2e9d9",
    metal = "#62696a";
  for (let j = 1; j < 4; j++) {
    const y = j * 3.25;
    for (let i = -5; i <= 5; i++) {
      const u = bay * i;
      const lintel = i === 0 && j === 1;
      if (lintel) continue;
      const red = (i + 6) % 3 !== 2;
      c.box(u, y + 0.052, 0.655, bay - 0.03, 0.173, 1.48, white);
      c.box(u + bay / 2 - 0.085, y + 1.61, 0.57, 0.142, 3.18, 1.31, white);
      c.box(u - 0.33, y + 1.32, 0.292, 1.23, 2.26, 0.13, "#466e7b");
      c.box(u - 0.33, y + 1.4, 0.376, 0.072, 2.14, 0.055, white);
      c.box(u - 0.3, y + 2.56, 0.348, 1.52, 0.115, 0.166, white);
      if (red) c.box(u - 0.21, y + 0.578, 1.23, bay - 0.53, 0.91, 0.157, "#bb554c");
      const length = red ? 0.4 : bay - 0.22;
      const x = red ? u + bay * 0.5 - 0.32 : u;
      for (const h of [0.36, 0.68, 1.025]) c.box(x, y + h, 1.23, length, 0.048, 0.054, metal);
      for (const dir of [-1, 1])
        c.box(x + dir * (length / 2 - 0.028), y + 0.557, 1.23, 0.048, 0.93, 0.053, metal);
      if (i % 2 === 0) {
        c.box(u + 1.25, y + 1.54, 0.55, 0.749, 0.483, 0.394, "#c7c4b9");
        c.box(u + 1.32, y + 1.54, 0.756, 0.538, 0.355, 0.036, "#646b6a");
      }
    }
  }
  c.box(-width / 2 + 0.082, 8.13, 0.57, 0.158, 9.75, 1.31, white);
  c.box(0.02, 12.91, 0.64, width + 0.6, 0.19, 1.89, white);
}
