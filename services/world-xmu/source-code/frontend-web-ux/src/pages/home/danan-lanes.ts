import { residenceLines } from "./residence-lines";
import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { shadeTree, hedge } from "./postcard-garden";
import { terrainHeight } from "./relief";

// The west street and the gables set the axes here. Local +X crosses
// the street towards 14, local +Z follows it downhill towards Duxing.
export function dananLanes(c: Campus) {
  const { ox, oz, axis, lot, base, rooftop, finishKey } = c;
  c.lot = "";
  c.rooftop = false;
  c.finishKey = "";
  c.place(-566.9, -663.2, -0.41073);
  const paving = new GradedPaving(c);
  // Extend the flagstones up to both lintels. A narrower concrete
  // path runs across the slope between the return and No. 15.
  const stone = "#b5ad9c";
  paving.box(4.57, 0.012, 28.57, 2.26, 0.046, 47.16, stone, true);
  paving.box(3.68, 0.036, 26.67, 0.15, 0.029, 43.4, "#d6cbbb");
  paving.box(20.19, 0.004, 51.51, 33.45, 0.049, 4.17, "#b2aa99", true);
  paving.box(15.89, 0.025, 49.46, 18.93, 0.061, 0.2, "#918675");
  paving.box(15.09, 0.015, 53.66, 9.64, 0.044, 0.21, "#827563");
  paving.box(20.09, 0.012, 54.63, 3.55, 0.04, 2.94, stone);
  // No. 14 is reached from below the parking terrace. Do not bridge
  // its parapet or paint over the adjoining curved drive.
  paving.box(26.25, -0.004, 41.29, 3.68, 0.046, 21.7, "#b2aa99");
  paving.box(39.78, 0.01, 31.12, 26.08, 0.042, 4.21, stone, true);
  paving.box(39.58, 0.006, 34.93, 3.63, 0.046, 3.73, stone);
  paving.box(36.55, 0.001, 24.69, 13.54, 0.043, 5.72, "#948c7f");
  for (let i = 0; i < 5; i++)
    paving.box(31.14 + 2.63 * i, 0.028, 24.69, 0.066, 0.013, 5.11, "#e6dac9");
  // The path to the small court turns in before the raised lawn at 16.
  paving.box(70.78, 0.007, 55.17, 29.81, 0.043, 3.58, "#b79781", true);
  paving.box(60.12, -0.005, 56.98, 8.2, 0.044, 2.22, "#bfab94");
  paving.box(83.76, 0.004, 49.24, 3.52, 0.046, 8.42, "#b6947c");
  paving.box(66.11, 0.005, 74.62, 3.46, 0.041, 5.09, "#b7aa94");
  paving.box(61.26, 0.005, 76.81, 12.18, 0.043, 2.39, "#b7aa94", true);
  paving.box(55.63, 0.003, 80.48, 2.61, 0.04, 7.46, stone);
  // The forecourt is open to the street. The walk between Duxing 2
  // and 3 leads to a cross path below the low retaining wall.
  paving.box(61.53, 0.004, 95.93, 3.75, 0.047, 22.66, stone, true);
  paving.box(61.5, 0.008, 84.68, 31.7, 0.046, 3.28, "#b2aa99", true);
  paving.box(61.65, 0.008, 104.35, 8.72, 0.046, 4.31, stone);
  paving.box(45.33, 0.006, 102.03, 3.87, 0.046, 10.83, stone);
  paving.box(71.49, 0.008, 102.65, 3.98, 0.046, 9.62, stone);
  // Across the street, follow each pair of gateposts with a short
  // path. The two lanes have different depths between wall and arcade.
  paving.box(-51, 0.001, 102.62, 74.34, 0.046, 2.47, stone, true);
  paving.box(-51, 0.02, 103.76, 74.34, 0.038, 0.17, "#ded5bc");
  paving.box(-51.4, -0.003, 38.12, 78.1, 0.049, 1.17, stone, true);
  for (const street of ["国光路北", "国光北巷"]) {
    const fronts = residenceLines
      .filter(([name]) => name === street)
      .map(([, , line]) => line)
      .sort((a, b) => a[0]![0] - b[0]![0]);
    for (let i = 1; i < fronts.length; i++) {
      const [a, b] = fronts[i - 1]![1]!,
        [u, v] = fronts[i]![0]!;
      const dx = (a + u) / 2 - c.ox,
        dz = (b + v) / 2 - c.oz;
      const x = dx * Math.cos(c.axis) - dz * Math.sin(c.axis);
      const width = Math.hypot(a - u, b - v) - 0.33;
      if (street === "国光路北") paving.box(x, 0.002, 99.45, width, 0.042, 8.69, "#a49681");
      else paving.box(x, -0.003, 36.71, width, 0.041, 2.28, "#afa590");
    }
  }
  paving.box(-40.16, 0.011, 116.86, 3.57, 0.046, 12.85, "#a05f49", true);
  paving.box(-40.31, 0.007, 121.18, 11.6, 0.046, 7.13, "#b9866b", true);
  paving.box(-62.44, 0.003, 114.39, 35.23, 0.045, 2.92, "#b1a38b", true);
  paving.box(-72.74, 0.005, 118.98, 3.82, 0.046, 7.81, "#c0ae96", true);
  paving.finish();

  const start = c.game.obstacles.length;
  for (const [x, z, size] of [
    // The shaded side of Lane One lies outside the panels. In Lane
    // Two the verge narrows and the trees stand across the street.
    [-87.6, 102.65, 1.79],
    [-79, 102.7, 1.92],
    [-70.8, 102.64, 1.84],
    [-60.11, 102.78, 1.98],
    [-50.48, 102.86, 1.89],
    [-41.92, 102.81, 2.03],
    [-33.8, 102.83, 1.76],
    [-24, 102.92, 1.89],
    [-15.59, 102.93, 1.96],
    [-9.49, 97.5, 1.98],
    [55.01, 103.7, 1.51],
    [67.54, 103.69, 1.4],
    [78.33, 103.66, 1.53],
    [-81, 112.04, 1.6],
    [-73.35, 111.36, 1.79],
    [-62.66, 111.15, 1.43],
    [-54.61, 111.14, 1.48],
    [-46.45, 111.16, 1.42],
    [-33.88, 111.25, 1.63],
    [-22.11, 111.29, 1.57],
    [-14.39, 111.77, 1.71],
    [-85, 47.6, 1.91],
    [-77.1, 46.51, 1.68],
    [-66.28, 46.67, 1.71],
    [-56.21, 47.4, 1.96],
    [-47.21, 46.34, 2.04],
    [-36.52, 47.18, 1.73],
    [-24.52, 47.01, 1.83],
    [-12.86, 46.82, 1.93],
    [-9.62, 32.13, 2.11],
    [-9.25, 22.34, 1.85],
    [-70.87, 53.02, 1.71],
    [-53.91, 59.64, 1.69],
    [-33.53, 56.21, 1.95],
    [-19.87, 64.02, 1.76],
    [8.55, 34.45, 1.61],
    [9.1, 40.73, 1.92],
    [13.59, 45.62, 1.76],
    [20.74, 44.84, 1.57],
    [15.15, 31.74, 1.48],
    [29.57, 17.71, 1.73],
    [5.08, 58.12, 1.68],
    [4.85, 64.9, 1.79],
    [7.51, 72.94, 1.47],
    [13.6, 74.68, 1.81],
    [27.1, 28.75, 1.56],
    [47.27, 24.71, 1.74],
    [44.21, 51.36, 1.54],
    [54.09, 50.15, 1.79],
    [77.91, 59.68, 1.51],
    [79.34, 64.87, 1.7],
    [78.35, 73.93, 1.95],
    [78.86, 81.14, 1.53],
    [47.54, 76.1, 1.45],
    [30.51, 78.21, 1.7],
    [14.5, 81.33, 1.73],
    [5.3, 84.0, 1.6],
  ] as const) {
    const p = c.project(x, z);
    c.base = terrainHeight(p.x, p.z);
    shadeTree(c, x, z, size, x < 0 && z > 101 ? 0.48 : 1.45);
  }

  // Short plantings follow the downhill grade. Keep the caps visible
  // above the hedge and leave the space between the buildings open.
  for (const [x, z, dx, dz, h] of [
    [-81.15, 99.75, 3.48, 0.06, 0.81],
    [-71.2, 99.4, 2.99, 0.08, 1.03],
    [-62.5, 99.83, 3.92, -0.08, 0.91],
    [-52.91, 99.69, 3.32, 0.03, 0.97],
    [-44.14, 99.94, 3.48, 0.06, 0.81],
    [-34.15, 100.08, 2.38, 0.05, 1.11],
    [-26.73, 100.32, 3.76, 0.03, 1.06],
    [-17.93, 100.54, 2.13, 0.06, 0.79],
    [-70.37, 47.58, 16.37, -0.17, 0.66],
    [-51.68, 47.28, 11.04, 0.12, 0.58],
    [-38.65, 47.52, 17.86, 0, 0.69],
    [-19.64, 47.5, 6.67, 0.04, 0.71],
    [5.46, 55.24, 0.12, 12.38, 0.62],
    [5.67, 86.6, 0, 10.05, 0.59],
    [84.2, 56.08, 0.68, 17.74, 0.46],
    [81.78, 57.8, 0.42, 17.06, 0.97],
    [28.8, 28.55, 7.25, 0.12, 0.57],
    [42.1, 28.91, 7.48, 0.05, 0.47],
    [32.48, 53.61, 3.93, 0.01, 0.64],
    [51.51, 61.1, -0.12, 8.62, 0.68],
    [57.23, 80.86, 8.37, 0.09, 1.19],
    [57.26, 80.23, 3.56, 0.09, 1.81],
    [67.18, 102.64, 1.64, 0.07, 0.57],
    [55.36, 102.55, 1.46, 0.09, 0.54],
  ] as const) {
    const n = Math.ceil(Math.hypot(dx, dz) / 1.87);
    for (let i = 0; i < n; i++) {
      const p = c.project(x + ((i + 0.5) * dx) / n, z + ((i + 0.5) * dz) / n);
      c.base = terrainHeight(p.x, p.z);
      hedge(
        c,
        x + (i * dx) / n,
        z + (i * dz) / n,
        dx / n,
        dz / n,
        h,
        i % 3 ? "#65863a" : "#779244",
      );
    }
  }
  c.markMovedObstacles(start);
  c.place(ox, oz, axis);
  Object.assign(c, { lot, base, rooftop, finishKey });
}
