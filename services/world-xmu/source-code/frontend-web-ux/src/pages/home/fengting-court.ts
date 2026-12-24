import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { shadeTree, hedge, branch } from "./postcard-garden";
import { terrainHeight } from "./relief";
import { fengting, fengtingPoint } from "./residence-lines";

// The north and west gates look down the two intersecting paths.
// Keep the projective street measurements in the frame of the houses.
export function fengtingCourt(c: Campus) {
  const { ox, oz, axis, lot, base, rooftop, finishKey } = c;
  c.place(fengting.x, fengting.z, fengting.yaw);
  c.lot = "";
  c.finishKey = "";
  c.rooftop = false;
  const tiles = new GradedPaving(c);
  const buff = "#beb29c",
    sand = "#c6af91";
  // The narrow northern gate stops at a cross passage behind the wing.
  tiles.box(-5.7, 0.011, 16.26, 4.83, 0.042, 37.75, buff, true);
  tiles.box(17.46, 0.005, 4.73, 2.91, 0.043, 14.67, buff, true);
  tiles.box(6.36, -0.001, 10.57, 24.95, 0.04, 3.21, "#ac9c86", true);
  tiles.box(-21.14, -0.002, 1.19, 2.34, 0.044, 7.01, buff, true);
  tiles.box(-21.09, 0.007, 0.12, 27.9, 0.038, 1.81, sand);
  tiles.box(5, 0.013, -1.58, 52.2, 0.046, 1.84, buff);
  // A paved apron at the street end turns with the west wing.
  tiles.box(-23.77, 0.008, 28.41, 30.55, 0.047, 4.97, buff, true);
  tiles.box(-24.23, 0.001, 36.03, 3.47, 0.043, 11.66, sand, true);
  tiles.box(-9.01, 0.006, 32.42, 3, 0.044, 13.03, sand);
  tiles.box(-11.53, 0.01, 36.56, 3.31, 0.046, 16.38, buff, true);
  tiles.box(12.33, 0.011, 35.16, 67.64, 0.041, 4.65, "#bbaa95", true);
  for (const s of [-1, 1]) {
    tiles.box(-5.7 + s * 2.32, 0.033, 15.13, 0.15, 0.035, 34.12, "#e4d7be");
    tiles.box(18.12, 0.034, 35.16 + s * 2.25, 53.53, 0.025, 0.147, "#e2d6be");
  }
  tiles.box(-38.04, 0.014, 28.11, 2.26, 0.053, 11.4, buff);
  tiles.box(10.73, 0.003, 37.44, 3.84, 0.043, 11.36, sand, true);
  tiles.box(29.89, 0.005, 28.33, 3.44, 0.04, 15.43, "#b8a588", true);
  tiles.box(33.38, 0.002, 43.74, 3.91, 0.04, 18.35, sand, true);
  tiles.box(39.81, 0.014, 44.04, 12.24, 0.044, 5.37, buff, true);
  tiles.box(44.31, 0.009, 32.07, 2.27, 0.04, 22.19, "#b5a48b", true);
  tiles.box(44.42, 0.001, 11.64, 3.0, 0.04, 1.68, buff);
  tiles.box(15.71, 0.002, 50.56, 3.08, 0.04, 27.14, buff, true);
  tiles.box(27.33, -0.001, 65.4, 26.31, 0.04, 2.94, sand, true);
  // Red pavers and a tactile strip continue past the stone arch. The
  // landing, fence ends and first few courses are part of the house.
  tiles.box(27.51, 0.016, 83.26, 25.66, 0.048, 8.73, "#a4745b");
  tiles.box(27.54, 0.022, 84.58, 25.63, 0.056, 0.38, "#c7a265");
  tiles.box(27.51, 0.004, 89.81, 25.62, 0.047, 4.5, "#938880", true);
  tiles.box(27.54, 0.033, 87.54, 25.66, 0.047, 0.19, "#cac1ad");
  for (let j = 0; j < 13; j++)
    tiles.box(15.05 + 2.07 * j, 0.037, 83.2, 0.031, 0.016, 8.12, "#825d49");
  tiles.finish();
  const start = c.game.obstacles.length;
  for (const [u, v, size] of [
    [-32.55, 2.3, 1.46],
    [-11.05, 1.46, 1.34],
    [-1.24, 0.62, 1.16],
    [6.9, 1.18, 1.41],
    [13.53, 1.1, 1.36],
    [22.08, 0.67, 1.32],
    [34.25, 0.66, 1.32],
    [-35.65, 7.9, 1.59],
    [-35.63, 17.86, 1.38],
    [-35.1, 24.1, 1.46],
    [-35.21, 34.73, 1.72],
    [4.41, 39.52, 1.65],
    [21.62, 40.22, 1.65],
    [-17.82, 24.48, 1.34],
    [1.28, 7.93, 1.19],
    [42.26, 23.4, 1.74],
    [41.66, 30.14, 1.78],
    [44.25, 38.93, 1.67],
    [17.21, 86.07, 1.78],
    [24.04, 86.09, 1.57],
    [34.93, 86.1, 1.69],
  ] as const) {
    const [x, z] = fengtingPoint(u, v);
    c.base = terrainHeight(x, z);
    const before = c.game.obstacles.length;
    shadeTree(c, u, v, size, 0.53);
    if (before !== c.game.obstacles.length && v < 2) {
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const dx = 0.83 * Math.cos(a),
          dz = 0.83 * Math.sin(a);
        branch(c, u + dx, -0.11, v + dz, -dx, 2.07, -dz, 0.047, "#78634a");
      }
    }
  }
  for (const [u, v, dx, dz] of [
    [-8.78, 2, 0, 14.4],
    [-2.52, 1.75, 0, 6.91],
    [3.5, 8.01, 9.37, 0],
    [-34.08, 24.69, 12.21, 0],
    [-17.42, 31.83, 4.32, 0],
    [23.42, 25.46, 0, 6.1],
    [42.22, 25.1, -0.21, 6.43],
    [43.91, 49, -0.31, 6.66],
    [43.91, 59.2, -0.39, 4.25],
    [17.98, 40.63, 9.74, 0],
  ] as const) {
    const n = Math.ceil(Math.hypot(dx, dz) / 1.62);
    for (let i = 0; i < n; i++) {
      c.base = terrainHeight(...fengtingPoint(u + (dx * (i + 0.5)) / n, v + (dz * (i + 0.5)) / n));
      hedge(
        c,
        u + (dx * i) / n,
        v + (dz * i) / n,
        dx / n,
        dz / n,
        0.67,
        i % 2 ? "#617e38" : "#708e43",
      );
    }
  }
  c.markMovedObstacles(start);
  c.place(ox, oz, axis);
  Object.assign(c, { lot, base, rooftop, finishKey });
}
