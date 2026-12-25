import roof from "../../../data/survey/sports-hall.json";
import { Pieces, Finish as F, stone, white, trim, glass } from "./kit";
import { local, type Wing } from "./survey";

const sides = [-1, 1] as const;
const aluminium = 0xa9acaa,
  porcelain = 0xebe6d7,
  brick = 0xb35135;

// Gallery view 22 looks across the two open screens to the stair landing.
// Work in the plane of the end wall, with +z pointing out of the hall.
function entrance(b: Pieces, half: number, stairs: boolean) {
  b.box(0, 3.09, -0.76, half * 2, 6.18, 1.5, brick, F.Brick);
  b.box(0, 7.17, -1.34, half * 2 - 1.17, 1.92, 1.12, porcelain);
  for (const s of sides) {
    b.box(s * 13, 3, 0, 8.16, 5.8, 0.23, brick, F.Brick);
    for (let i = 1; i <= 3; i++) b.box(s * 13, i * 1.13 + 0.21, 0.123, 8.17, 0.51, 0.075, trim);
    b.box(s * 20.36, 3.11, -0.05, 6.92, 5.78, 0.23, glass, F.Glazing);
    b.box(s * 20.36, 3.04, 0.12, 7.43, 0.19, 0.41, white);
    for (let i = -2; i <= 2; i++)
      b.box(s * 20.36 + i * 1.19, 3.1, 0.115, 0.088, 5.87, 0.22, white, F.Steel);
  }
  b.box(0, 2.09, 0.09, 13.4, 4.18, 0.32, 0x446472, F.Glazing);
  for (let i = -3; i <= 3; i++) {
    b.box(i * 1.91, 2.17, 0.29, 0.078, 4.34, 0.18, trim, F.Steel);
    if (i !== 3) b.box((i + 0.5) * 1.91, 1.12, 0.34, 1.75, 0.089, 0.17, aluminium, F.Steel);
  }
  // From the pitch, EW49-15 shows the solid end with a pale
  // oval grille and red returns. The external flight is at the other end.
  if (!stairs) {
    b.box(0, 11.575, 0.21, 13.61, 10.77, 1.22, white);
    b.box(0, 5.968, 1.92, 22.58, 0.505, 5.72, stone);
    b.box(0, 6.24, 4.68, 16.11, 1.57, 0.43, brick, F.Brick);
    b.box(0, 7.065, 4.68, 16.11, 0.1, 0.46, white);
    b.box(0, 5.014, 2.41, 15.43, 0.21, 4.83, 0x81351f, F.Brick);
    b.put("post", 0, 11.35, 0.855, 5.73, 0.15, 8.46, 0xb4a786, F.Masonry, 0, Math.PI / 2);
    for (const side of sides) {
      b.box(side * 8.12, 2.92, 3.71, 0.69, 5.84, 0.88, brick, F.Brick);
      for (const [from, to, depth] of [
        [10.7, 12.56, 4.45],
        [12.56, 14.28, 3.78],
        [14.28, 16.24, 2.91],
        [16.24, 25.5, 2.14],
      ] as const) {
        const x = (side * (from + to)) / 2;
        b.box(x, 3.51, depth / 2, to - from + 0.012, 7.02, depth, brick, F.Brick);
        b.box(x, 4.27, depth, to - from, 0.77, 0.05, white);
        b.box(x, 7.069, depth / 2, to - from, 0.112, depth + 0.026, stone);
      }
      for (let j = -4; j <= 4; j++) {
        const x = 2.9 * Math.sqrt(1 - (j / 5) ** 2);
        b.box(
          (side * x) / 2,
          11.35 + 4.23 * (j / 5 - 0.085),
          0.961,
          Math.hypot(x, 0.719),
          0.14,
          0.116,
          white,
          F.Masonry,
          0,
          0,
          side * Math.atan2(0.719, x),
        );
      }
    }
    return;
  }
  // The upper landing opens into two recessed boxes flanking a solid pier.
  b.box(0.74, 10.01, -1.32, 18.73, 7.68, 1.23, 0x4c6062, F.Glazing);
  b.box(1.02, 9.35, 1.23, 5.06, 6.42, 4.67, white);
  for (const x of [-8.5, -1.5, 3.55, 10.56]) b.box(x, 9.33, 1.32, 0.41, 6.4, 4.53, white);
  b.box(1.02, 12.49, 1.23, 19.5, 0.38, 4.85, porcelain);
  b.box(1.02, 9.41, 1.3, 19.41, 0.31, 4.61, porcelain);
  for (const x of [-5.01, 7.02]) {
    for (const floor of [6.27, 9.5]) {
      b.box(x, floor + 0.63, 3.41, 6.72, 0.127, 0.118, white, F.Steel);
      b.box(x, floor + 1.03, 3.41, 6.72, 0.093, 0.118, white, F.Steel);
      for (let k = -4; k <= 4; k++)
        b.box(x + k * 0.72, floor + 0.55, 3.41, 0.069, 1.06, 0.09, aluminium, F.Steel);
    }
  }
  b.box(0.81, 5.96, 1.92, 22.58, 0.5, 5.72, trim);
  b.box(0.81, 6.24, 4.68, 22.67, 1.57, 0.43, brick, F.Brick);
  b.box(0.81, 7.06, 4.68, 22.79, 0.105, 0.49, stone);
  for (const x of [-8.39, 7.85]) b.box(x, 2.92, 3.71, 0.69, 5.84, 0.88, brick, F.Brick);
  // Two stair flights, a half-level platform and sloped masonry guards.
  for (let i = 0; i < 2; i++) {
    const x = 12.12 + i * 6.97,
      y = 6.21 - i * 3.105;
    const run = 5.44,
      rise = 3.105,
      angle = -Math.atan2(rise, run),
      length = Math.hypot(rise, run);
    b.box(
      x + run * 0.5,
      y - rise * 0.5 - 0.265,
      2.89,
      length + 0.12,
      0.46,
      3.71,
      trim,
      F.Masonry,
      0,
      0,
      angle,
    );
    for (let k = 0; k < 18; k++)
      b.box(
        x + ((k + 0.5) * run) / 18,
        y - ((k + 0.5) * rise) / 18 - 0.08,
        2.89,
        run / 18,
        0.235,
        3.69,
        stone,
        F.Stone,
      );
    if (i === 0) b.box(x + run + 0.765, y - rise - 0.19, 2.89, 1.64, 0.38, 3.86, trim);
    for (const z of [1.11, 4.63]) {
      b.box(
        x + run * 0.5,
        y - rise * 0.5 + 0.135,
        z,
        length + 0.22,
        1.73,
        0.394,
        brick,
        F.Brick,
        0,
        0,
        angle,
      );
      b.box(
        x + run * 0.5,
        y - rise * 0.5 + 1.13,
        z,
        length + 0.19,
        0.102,
        0.46,
        stone,
        F.Stone,
        0,
        0,
        angle,
      );
      if (i === 0) {
        b.box(x + run + 0.765, y - rise + 0.17, z, 1.73, 1.82, 0.39, brick, F.Brick);
        b.box(x + run + 0.765, y - rise + 1.13, z, 1.75, 0.109, 0.46, stone, F.Stone);
      }
    }
  }
}

export function sportHall(b: Pieces, p: Wing) {
  const a = p.w / 2,
    c = p.d / 2;
  b.frame(p);
  // The dark envelope is set back so light passes between the slats.
  b.box(0, 6.97, 0, p.w - 3.8, 13.94, p.d - 5.1, 0x343e4e, F.Steel);
  const bay = roof.stations[1]! - roof.stations[0]!;
  for (const s of sides) {
    const z = s * (c + 0.9),
      top = roof.tops[s < 0 ? 0 : 1]!;
    const lean = roof.crown - roof.shoe;
    for (const [i, x] of roof.stations.entries()) {
      b.put(
        "post",
        x,
        (top + 0.37) / 2,
        (s * (roof.crown + roof.shoe)) / 2,
        0.63,
        Math.hypot(lean, top - 0.37),
        0.63,
        aluminium,
        F.Steel,
        0,
        s * Math.atan2(lean, top - 0.37),
      );
      b.post(x, 0.23, s * roof.shoe, 0.85, 0.46, trim, F.Stone);
      b.box(x, 6.1, z, 0.59, 12.2, 0.61, porcelain);
      const support = s < 0 ? 15.24 : 17.44;
      b.box(x, (12 + support) / 2, z, 0.54, support - 12, 0.64, white);
      b.box(x, 12.38, s * (c + 2.24), 0.22, 0.13, 3.04, stone, F.Steel);
      if (i === roof.stations.length - 1) continue;
      const mid = x + bay * 0.5;
      b.box(mid, 2.79, s * (c - 0.19), bay - 0.017, 5.49, 0.46, 0x507072, F.Glazing);
      b.box(mid, 3.01, s * (c + 0.04), bay, 0.213, 0.33, aluminium, F.Steel);
      b.box(mid, (support + 5.41) / 2, s * (c - 0.42), bay, support - 5.41, 0.29, glass, F.Glazing);
      if (Math.abs(mid) > 30)
        b.box(mid, 0.454, s * (c + 0.08), bay - 0.21, 0.84, 0.23, brick, F.Brick);
      b.tier(1);
      for (let k = 1; k < 8; k++)
        b.box(x + (k * bay) / 8, 2.8, s * (c + 0.096), 0.074, 5.37, 0.17, white, F.Steel);
      b.box(mid, 13.55, s * (c + 1.84), bay, 0.125, 0.144, white, F.Steel);
      for (let k = 0; k < 6; k++) {
        const d = bay / 6;
        b.box(
          x + (k + 0.5) * d,
          13.01,
          s * (c + 1.84),
          Math.hypot(d, 1.08),
          0.077,
          0.094,
          aluminium,
          F.Steel,
          0,
          0,
          Math.atan2(1.08, d),
        );
      }
      b.tier(0);
    }
    for (const y of [5.54, 8.71, 12.01]) b.box(0, y, z, p.w + 0.17, 0.39, 1.55, white);
    for (let j = 0; j < 9; j++)
      b.box(0, 5.94 + j * 0.684, z, p.w - 0.23, 0.235, 0.72, white, F.Steel, 0, s * 0.17);
    b.frame({ ...local(p, s * a, 0), yaw: p.yaw + (s * Math.PI) / 2 });
    entrance(b, c, s > 0);
    for (const side of sides) {
      const x = side > 0 ? 18.43 : -17.41;
      const width = side > 0 ? 15.5 : 17.54;
      for (const y of [5.54, 8.71, 12.01]) b.box(x, y, 0.91, width, 0.39, 1.54, white);
      for (let j = 0; j < 9; j++)
        b.box(x, 5.94 + j * 0.684, 0.91, width, 0.23, 0.73, white, F.Steel, 0, 0.17);
      for (let i = 0; i <= 3; i++)
        b.box(x + (i / 3 - 0.5) * width, 9, 0.91, 0.43, 6.41, 0.88, white);
      b.box(side * (c + 0.81), 6.13, 0.92, 0.72, 12.26, 0.73, white);
      const top = -s * side > 0 ? 17.48 : 15.44;
      b.box(side * (c + 0.81), top - 2.18, 0.92, 0.63, 4.04, 0.67, white);
      b.box(
        side * (c + 0.81),
        top - 0.84,
        0.91,
        1.21,
        1.09,
        0.66,
        white,
        F.Masonry,
        0,
        0,
        -side * 0.41,
      );
    }
    b.frame(p);
  }
  // The long eaves are straight. The opposite end profiles have
  // exactly the same transverse section as the detailed model.
  for (let i = 1; i < roof.profile.length; i++) {
    const [v0, h0] = roof.profile[i - 1]!,
      [v1, h1] = roof.profile[i]!;
    const rise = h1! - h0!,
      run = v1! - v0!;
    const y = (h0! + h1!) * 0.5,
      z = (v0! + v1!) * 0.5;
    const angle = -Math.atan2(rise, run),
      d = Math.hypot(rise, run);
    b.box(0, y, z, 2 * roof.span, 0.51, d + 0.012, 0xb2bec0, F.Steel, 0, angle);
    b.box(0, y - 0.312, z, 2 * roof.span, 0.16, d + 0.013, 0xd7c7b1, F.Masonry, 0, angle);
    for (const side of sides)
      b.box(side * roof.span, y - 0.34, z, 0.381, 1.37, d + 0.055, porcelain, F.Masonry, 0, angle);
  }
  for (const side of sides) {
    const [v, h] = roof.profile.at(side < 0 ? 0 : -1)!;
    b.box(0, h! - 0.34, v!, 2 * roof.span + 0.13, 1.37, 0.382, porcelain);
    b.box(0, h! + 0.371, v!, 2 * roof.span + 0.13, 0.13, 0.449, white, F.Steel);
  }
}
