import { arch, balusters } from "./guoguang";
import type { WallPen } from "./wall-geometry";

// Looking from Danan Road, the gate is set into the arcade. It shares
// the threshold with the stairs and does not stand out on the pavement.
const brick = "#813d30",
  cream = "#e3d2af",
  mortar = "#ab644a",
  green = "#305747";
const metal = "#333931",
  brass = "#b48a4c";
function archStones(
  c: WallPen,
  u: number,
  y: number,
  z: number,
  radius: number,
  rise: number,
  entrance: boolean,
) {
  const n = entrance ? 23 : 11;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * Math.PI) / n;
    const x = Math.cos(a),
      h = Math.sin(a);
    const span = (Math.hypot(radius * h, rise * x) * Math.PI) / n;
    c.box(
      u + x * radius,
      y + h * rise,
      z,
      span * (entrance ? 1.1 : 0.46),
      entrance ? 0.235 : 0.19,
      0.093,
      entrance && i === 11 ? "#98846a" : cream,
      0,
      Math.atan2(-rise * x, radius * h),
    );
  }
}

export function fengtingArcade(c: WallPen, w: number, d: number, height: number) {
  const bay = w / 7,
    face = -d / 2,
    story = height / 3,
    depth = 1.54;
  c.box(0, height / 2 + 0.15, depth / 2, w - 0.28, height - 0.24, d - depth - 0.25, "#9b5540");
  c.box(0, 0.2, 0, w - 0.05, 0.26, d - 0.04, "#9c8870");
  for (let floor = 0; floor < 3; floor++) {
    const y = story * floor;
    c.box(0, y + story - 0.04, face + depth / 2, w, 0.2, depth + 0.32, brick);
    c.box(0, y + story - 0.135, face - 0.071, w, 0.108, 0.232, cream);
    for (let i = -3; i <= 3; i++) {
      const u = i * bay;
      // Recess the doors and paired sashes behind both gallery levels.
      c.box(u, y + 1.39, face + depth - 0.077, 1.09, 2.21, 0.14, "#73503d");
      for (const s of [-1, 1]) {
        c.box(u + s * 0.962, y + 1.66, face + depth - 0.084, 0.655, 1.58, 0.135, "#354948");
        c.box(u + s * 0.962, y + 1.93, face + depth - 0.162, 0.653, 0.055, 0.056, cream);
      }
      c.box(u, y + 1.55, -face - 0.13, 1.68, 1.53, 0.18, "#394d50");
      c.box(u, y + 1.55, -face - 0.015, 0.075, 1.64, 0.052, cream);
      c.box(u, y + 0.758, -face, 1.85, 0.105, 0.3, cream);
      if (floor > 0) {
        c.box(u, y + 0.174, face + 0.15, bay, 0.282, 0.31, brick);
        c.add(balusters, u, y + 0.636, face + 0.148, bay - 0.4, 1.22, 1.3, green);
        c.box(u, y + 0.967, face + 0.148, bay - 0.25, 0.116, 0.319, cream);
        c.box(u, y + 0.896, face + 0.148, bay - 0.25, 0.074, 0.26, green);
      }
      if (floor === 2 || (floor === 0 && !i)) {
        const bottom = y + (floor ? 2.125 : 1.94);
        const h = y + story - bottom;
        c.add(arch, u, bottom, face + 0.01, bay, h, 1.18, brick);
        archStones(c, u, bottom, face - 0.047, bay * 0.419, h * 0.83, floor === 0);
      }
    }
    for (let i = -3.5; i <= 3.5; i++) {
      const u = bay * i;
      c.box(u, y + story / 2, face + 0.157, 0.43, story, 0.433, brick);
      c.box(u, y + (floor === 2 ? 2.116 : story - 0.249), face + 0.14, 0.49, 0.117, 0.544, cream);
      for (let k = 1; k < 15; k++)
        c.box(u, y + 0.212 * k, face - 0.062, 0.425, 0.014, 0.019, mortar);
    }
    for (const s of [-1, 1]) {
      const edge = s * (w / 2 - 0.12);
      c.box(edge, y + story / 2, 0, 0.24, story, d - 0.09, brick);
      c.box(edge + s * 0.12, y + 1.45, 0.73, 0.08, 1.52, 1.26, "#384443");
      c.box(edge + s * 0.124, y + 0.703, 0.73, 0.19, 0.112, 1.45, cream);
      for (let k = 0; k < 6; k++)
        c.box(
          edge + s * 0.081,
          y + 0.32 + 0.5 * k,
          face + 0.43,
          0.29,
          0.225,
          k % 2 ? 0.51 : 0.75,
          cream,
        );
    }
  }
  // Stone reveals, black bars and brass meeting plates under the arch.
  c.box(0, 1.53, face + 0.343, 3.11, 2.73, 0.11, "#242d2b");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      c.box(s * 1.45, 0.39 + i * 0.344, face + 0.066, 0.27, 0.337, 0.32, cream);
    c.box(s * 0.042, 1.586, face + 0.073, 0.065, 2.7, 0.081, brass);
    c.box(s * 0.148, 1.08, face + 0.028, 0.164, 0.277, 0.069, brass, 0, Math.PI / 4);
  }
  for (let i = -9; i <= 9; i++) {
    const h = 1.96 + 0.966 * Math.sqrt(1 - (i / 10) ** 2);
    c.box(i * 0.137, (h + 0.19) / 2, face + 0.138, 0.033, h - 0.19, 0.061, metal);
    c.box(i * 0.137, h, face + 0.133, 0.037, 0.113, 0.065, brass);
  }
  for (const y of [0.387, 1.076, 1.84]) c.box(0, y, face + 0.111, 2.66, 0.066, 0.073, metal);
  c.box(0, 1.95, face - 0.031, 0.311, 0.311, 0.05, "#9d3025", 0, Math.PI / 4);
  // A shallow pitched roof. Mark only the top shells as landing surfaces.
  const span = d / 2 + 0.31,
    rise = 1.6;
  c.box(0, height - 0.052, 0, w + 0.615, 0.19, d + 0.58, "#944931");
  for (let k = 0; k < 8; k++)
    c.box(0, height + ((k + 0.5) * rise) / 8, 0, w - 0.04, rise / 8, d * (1 - k / 8), brick);
  c.rooftop = true;
  for (const s of [-1, 1])
    c.box(
      0,
      height + rise / 2 + 0.047,
      (s * span) / 2,
      w + 0.53,
      0.175,
      Math.hypot(span, rise),
      "#b66140",
      0,
      0,
      s * Math.atan2(rise, span),
    );
  c.box(0, height + rise + 0.13, 0, w + 0.68, 0.194, 0.29, "#ce815b");
}
