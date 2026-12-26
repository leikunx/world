import { residenceCeiling, residenceStorey } from "./dorm-plan";
import { facade, pi, type Builder } from "./kit";

const plaster = 0xebe8e1,
  sash = 0x554d48,
  light = 0xbba893;

// 026. 从书香路一侧望向宿舍东山墙。俯19图 2、光26 11.73 s。
// Dark stacked lights align with the central arch. Keep both corners
// recessed. The west end is behind the walk and has its own entrance.
export function residenceEnd(b: Builder, x: number, z: number, d: number, h: number, n: number) {
  const f = facade(b, x, z, pi / 2);
  const half = d / 2;
  f("block", 0xad5840, 0, residenceCeiling, -0.24, d, h - residenceCeiling, 0.61, "brick");
  for (const sign of [-1, 1]) {
    f("block", plaster, sign * 1.37, residenceCeiling, 0.094, 0.24, h - residenceCeiling, 0.14);
    f(
      "block",
      light,
      sign * (half - 1.72),
      residenceCeiling,
      0.096,
      0.16,
      h - residenceCeiling,
      0.142,
    );
  }
  for (let k = 1; k < n; k++) {
    const y = k * residenceStorey;
    f("block", 0xe6c4aa, 0, y + 0.059, 0.082, d - 0.32, 0.14, 0.044);
    for (const side of [-1, 0, 1]) {
      const u = side * (half - 0.85),
        w = side ? 1.32 : 2.45;
      f("block", sash, u, y + 0.62, 0.097, w, 1.98, 0.053);
      f("block", side ? 0x536672 : 0x38474d, u, y + 0.702, 0.128, w - 0.15, 1.79, 0.024, "glass");
      f("block", plaster, u, y + 0.556, 0.114, w + 0.075, 0.116, 0.102);
      if (!b.low || !side) {
        f("block", sash, u, y + 0.674, 0.149, 0.055, 1.861, 0.026);
        f("block", sash, u, y + 2.063, 0.149, w - 0.056, 0.055, 0.026);
      }
    }
  }
  // Model the light stepped crown in front of the sloped tile. The
  // circular top and lower rectangular opening overlap inside the frame.
  for (const [u, w, high] of [
    [0, 5.86, 2.47],
    [3.88, 1.92, 2.07],
    [5.94, 2.21, 1.5],
  ] as const) {
    for (const side of u ? [-1, 1] : [1]) {
      f("block", plaster, side * u, h + 0.41, 0.33, w, high, 0.503);
      f("coping", 0xdadad8, side * u, h + high + 0.33, 0.33, w + 0.055, 0.132, 0.56);
    }
  }
  f("block", 0x353334, 0, h + 0.559, 0.593, 5.38, 0.79, 0.043);
  b.add("column", 0x363435, x + 0.604, h + 1.238, z, 2.62, 0.035, 1.91, pi / 2, "plain", pi / 2);
  f("archband", 0x988f86, 0, h + 1.255, 0.631, 2.86, 1.073, 0.039);
  f("block", 0xe2dfd6, 0, h + 0.446, 0.595, 5.67, 0.139, 0.151);
  for (const side of [-1, 0, 1])
    f("block", sash, side * 1.32, h + 0.59, 0.626, 0.063, side ? 0.74 : 1.56, 0.031);
}

export function dormer(
  b: Builder,
  x: number,
  v: number,
  side: number,
  length: number,
  bottom: number,
  lid: number,
) {
  const face = v + (side * length) / 2;
  b.box(0x797779, x, bottom, v, 2.86, lid - bottom, length, 0, "stone");
  b.add("coping", 0xaaa8a5, x, lid - 0.065, v, 3.12, 0.16, length + 0.24);
  b.box(0x484448, x, lid - 0.853, face + side * 0.026, 2.63, 0.807, 0.074);
  b.box(0x556a75, x, lid - 0.76, face + side * 0.077, 2.42, 0.65, 0.052, 0, "glass");
  b.box(0xaaa5a1, x, lid - 0.91, face + side * 0.057, 2.71, 0.1, 0.155);
  for (const dx of [-0.62, 0, 0.62])
    b.box(sash, x + dx, lid - 0.81, face + side * 0.112, 0.058, 0.78, 0.043);
}
