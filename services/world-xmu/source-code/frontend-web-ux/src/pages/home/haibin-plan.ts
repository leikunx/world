import type { map } from "./geography";

// Trace the tree-lined approach on the campus roads plan from OSM 127162453.
// Its last bend follows the west side of the stair and opens into the lower court.
export const artsApproach: (typeof map.roads)[number] = [
  -301,
  5.4,
  0,
  [
    [354.8, 334.3],
    [362.5, 338.8],
    [381, 354],
    [398, 367.4],
    [413, 377.8],
    [425.8, 388.7],
    [434.5, 397.7],
    [441, 405.5],
    [448.6, 411.6],
  ],
];

// North-facing entrance of the dining hall, parallel to Haibin Road.
export const diningFrame = {
  x: 156.8,
  z: 228.5,
  heading: Math.PI - Math.atan2(7.3, 58.2),
  base: 0.014,
};
const c = Math.cos(diningFrame.heading),
  s = Math.sin(diningFrame.heading);
export const diningSteps = {
  first: 10.107,
  run: 0.332,
  count: 5,
  top: 0.16,
  drop: 0.029,
  right: 4.956,
  width: 10.79,
  taper: 1.16,
};
export function diningHeight(x: number, z: number, smooth = false) {
  const dx = x - diningFrame.x,
    dz = z - diningFrame.z;
  const u = dx * c - dz * s,
    v = dx * s + dz * c;
  if (Math.abs(u) <= 12.7 && Math.abs(v) <= 7.9) return diningFrame.base + 0.1835;
  const { first, run, count, top, drop, right, width, taper } = diningSteps;
  const tread = Math.floor((v - first) / run + 0.5);
  if (v < 7.86 || tread >= count || u > right || u < right - width + Math.max(0, tread) * taper)
    return 0;
  if (!smooth) return diningFrame.base + (tread < 0 ? 0.178 : top - tread * drop);
  const landing = diningFrame.base + 0.1835;
  if (tread < 0) return landing;
  const start = first + (tread - 0.5) * run;
  const along = Math.max(0, Math.min(1, (v - start) / run));
  const next = tread + 1;
  const outer = next >= count || u < right - width + next * taper;
  const before = tread === 0 ? landing : diningFrame.base + top - (tread - 1) * drop;
  const after = outer ? 0 : diningFrame.base + top - tread * drop;
  return before + (after - before) * along;
}

// Dimensions of the existing flight in the Blender schedule. The upper
// landing stops at the doors. The west driveway stays on the lower terrain.
export const lawSteps = {
  x: 245,
  z: 254,
  first: 12.31,
  width: 7.52,
  count: 23,
  run: 0.312,
  rise: 0.165,
};
export function lawHeight(x: number, z: number, smooth = false) {
  const { first, width, count, run, rise } = lawSteps;
  const v = lawSteps.z - z;
  if (Math.abs(x - lawSteps.x) > width / 2 || v < 2) return 0;
  const course = (first + run / 2 - v) / run;
  return Math.min(count, Math.max(0, smooth ? course : Math.ceil(course - 1e-9))) * rise;
}
