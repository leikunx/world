import { boxJunction } from "../box-junction";
import { originalPlan } from "../edition";

// T shows one continuous paved street between the two lines of tree pits.
// Follow both mapped ways. Include the shoulders beside the running lanes.
// X across the road and Z along it, positive towards Baoziling Road.
export const alignment = -0.046;
const c = Math.cos(alignment),
  s = Math.sin(alignment);
const start = -155,
  end = 9,
  half = 9.2;
const point = (u: number, v: number) => [-186.65 + c * u + s * v, -s * u + c * v] as const;
export function inXinlian(x: number, z: number) {
  const u = c * (x + 186.65) - s * z,
    v = s * (x + 186.65) + c * z;
  return v > start && v < end && Math.abs(u) < half;
}
export const westLamps = originalPlan
  ? []
  : [-137.1, -111.3, -79.2, -45.3, -5.9].map((v) => point(9.65, v));
export function streetObjects(
  put: (x: number, z: number, w: number, d: number, lo: number, hi: number) => void,
) {
  for (const [x, z] of westLamps) {
    put(x, z, 0.2, 0.2, 0, 8.35);
    put(x - 1.45, z, 3.15, 0.32, 8.2, 8.63);
  }
}
type Mark = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  a: number,
  tint: number,
) => void;
export function xinlian(mark: Mark, white: boolean, detail: boolean) {
  if (originalPlan) return;
  const add = (u: number, v: number, w: number, d: number, y: number, h: number, color: number) => {
    const [x, z] = point(u, v);
    mark(x, y, z, w, h, d, alignment, color);
  };
  const mid = (start + end) / 2,
    len = end - start;
  const line = white ? 0xf5f6ee : 0xe4ded3;
  add(0, mid, half * 2, len, 0.025, 0.063, white ? 0xb9bdb8 : 0x777879);
  for (const side of [-1, 1]) {
    add(side * (half + 1.48), mid, 2.96, len, 0.026, 0.069, white ? 0xf8f6ed : 0xbdb7a8);
    add(side * (half + 0.05), mid, 0.1, len, 0.091, 0.035, 0xddd6c5);
    add(side * 0.22, mid, 0.115, len, 0.089, 0.007, white ? line : 0xd7b759);
    add(side * (half - 0.18), mid, 0.095, len, 0.089, 0.005, line);
    if (!detail) continue;
    for (let v = start + 3; v < end - 1; v += 8) {
      if (side === 1 && Math.abs(v + 67) < 4.2) continue;
      add(side * 4.52, v, 0.146, 3.18, 0.089, 0.008, line);
    }
    for (let v = start + 1; v < end; v += 2)
      add(side * 0.049, v, 0.073, 0.55, 0.089, 0.033, 0xcaced0);
    for (let v = start + 1; v < end; v += 2.3)
      add(side * (half + 1.43), v, 2.78, 0.015, 0.095, 0.003, 0x878274);
  }
  const [x, z] = point(4.6, -67);
  boxJunction(mark, x, z, alignment, 4.12, 2.25, white);
  for (const [x, z] of westLamps) {
    mark(x, 0.08, z, 0.17, 8.24, 0.17, alignment, line);
    mark(x, 0.095, z, 0.3, 0.44, 0.3, alignment, 0xa2a5a6);
    mark(x - 1.24, 8.24, z, 2.63, 0.105, 0.111, 0, line);
    mark(x - 2.63, 8.19, z, 0.82, 0.19, 0.279, 0, 0xb1b6b9);
    if (detail) mark(x - 2.63, 8.16, z, 0.74, 0.04, 0.25, 0, 0xfaf2d9);
  }
}
