import sails from "../../data/survey/landmark-shells/sails.json" with { type: "json" };
import { grid, terrainHeight } from "../blender/master-relief";
import { furongHouses } from "../frontend-web-ux/src/pages/home/furong-plan";
import { coastalRows } from "../frontend-web-ux/src/pages/home/coastal-row-plan";
import { eastTwentyFive } from "../frontend-web-ux/src/pages/home/east-plan";
import {
  guoguangFronts,
  hillsideLots,
  lingyunTen,
} from "../frontend-web-ux/src/pages/home/hillside-lots";
import { clippedRuns, perimeterFinish } from "../frontend-web-ux/src/pages/home/perimeter-plan";
import { perimeterAccess } from "../frontend-web-ux/src/pages/home/perimeter-lines";
import {
  residenceLines,
  arcadeRails,
  terraceFlights,
} from "../frontend-web-ux/src/pages/home/residence-lines";

// The color viewer uses the Blender master's older ground datum. Keep only
// triangles touched by the walls and their two four-metre bank probes.
// Contiguous non-zero samples share a starting index. Store centimetres.
export function wallGround() {
  const { x, z, step, cols, rows } = grid;
  const stride = cols + 1;
  const samples = new Int16Array(stride * (rows + 1));
  function strip(ax: number, az: number, bx: number, bz: number, bank = false) {
    const length = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(length / step));
    const halo = bank ? 2 : 1;
    for (let i = 0; i <= n; i++) {
      const u = Math.round((ax + ((bx - ax) * i) / n - x) / step),
        v = Math.round((az + ((bz - az) * i) / n - z) / step);
      for (let j = Math.max(0, v - halo); j <= Math.min(rows, v + halo); j++)
        for (let k = Math.max(0, u - halo); k <= Math.min(cols, u + halo); k++) {
          samples[j * stride + k] = Math.round(100 * terrainHeight(x + k * step, z + j * step));
        }
    }
  }
  for (const { x, z } of sails) strip(x, z, x, z);
  for (const run of clippedRuns()) {
    const { x, z, length, yaw } = run;
    const finish = perimeterFinish(run);
    const dx = (length / 2) * Math.cos(yaw),
      dz = (-length / 2) * Math.sin(yaw);
    strip(
      x - dx,
      z - dz,
      x + dx,
      z + dz,
      finish === "bank" || finish === "woodland" || finish === "podium" || finish === "arts",
    );
  }
  for (const { x, z, width, yaw } of perimeterAccess) {
    const dx = (width / 2) * Math.cos(yaw),
      dz = (-width / 2) * Math.sin(yaw);
    strip(x - dx, z - dz, x + dx, z + dz);
  }
  for (const [, kind, line] of [...residenceLines, ...arcadeRails()]) {
    for (let j = 1; j < line.length; j++)
      strip(
        ...line[j - 1]!,
        ...line[j]!,
        kind === "bank" || kind === "rock" || kind === "stoneRail",
      );
  }
  for (const { x, z, landing, run, count } of terraceFlights)
    strip(x, z, x, z + landing + run * count);
  // Sample the entire edge of each supplemental house, including uphill steps.
  for (const [cx, cz, yaw, width, depth] of [
    ...Object.values(hillsideLots),
    eastTwentyFive,
    ...coastalRows.map((row) => row.lot),
  ]) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const point = (u: number, v: number): [number, number] => [
      cx + u * c + v * s,
      cz - u * s + v * c,
    ];
    const w = width / 2,
      d = depth / 2;
    for (const sign of [-1, 1]) {
      strip(...point(-w, sign * d), ...point(w, sign * d));
      strip(...point(sign * w, -d), ...point(sign * w, d));
    }
    strip(...point(-1.27, -d - 1.8), ...point(1.27, -d - 1.8));
  }
  for (const {
    center: [cx, cz],
  } of guoguangFronts)
    strip(cx, cz, cx, cz);
  for (const [x, z] of furongHouses) strip(x, z, x, z);
  strip(...lingyunTen.center, ...lingyunTen.center);
  const spans: number[][] = [];
  for (let i = 0; i < samples.length; ) {
    if (!samples[i]) {
      i++;
      continue;
    }
    const start = i;
    while (samples[i]) i++;
    spans.push([start, ...samples.subarray(start, i)]);
  }
  return { grid, spans };
}
