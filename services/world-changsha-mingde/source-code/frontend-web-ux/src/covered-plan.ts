import { residenceLinks } from "./fixtures";
import { edition, laterBend } from "./edition";
import type { Point } from "./site";
import { wallPortal } from "./wall-plan";

// OSM ways 470178188 and 470178185. Keep the two original rows of bays.
// The south end steps west around the middle residence before turning to lunch.
export const walks = [
  { x: 68.8, z: -75.7, step: -5.4, half: 1.8, bays: 11 },
  { x: 58, z: 20, step: 5.9, half: 1.7, bays: 9 },
] as const;

// 006-detail.blend, MD-XZ-1. The last bend of 470178252 meets the west
// eaves at an angle. Carry the eighth crossbeam on the adjacent piers.
// Only the current campus uses this estimated section.
const north = walks[0];
export const westOpening = edition
  ? undefined
  : {
      bay: 8,
      x: north.x - north.half,
      z: north.z + 8 * north.step,
      span: -2 * north.step,
      sill: { x: 66.47, z: -120.34, width: 0.55, length: 3.55, height: 0.11 },
    };

// The view from the wall shows an elevated flat lintel where the road passes
// through the north gallery. Keep the regular bay layout beyond these piers.
export function wallPortalPost(south: boolean, i: number) {
  if (south || !laterBend) return;
  if (i === 4) return wallPortal.south;
  if (i === 5) return wallPortal.north;
}

export function walkRoofRuns(walk: (typeof walks)[number], extension: number) {
  const { z, step, bays } = walk;
  const end = z + step * bays;
  const north = Math.min(z, end) - extension;
  const south = Math.max(z, end) + extension;
  return laterBend && step < 0
    ? ([
        [north, wallPortal.north],
        [wallPortal.south, south],
      ] as const)
    : ([[north, south]] as const);
}

// A hall roof or the adjacent building carries the lintel at each open junction.
// At the east side of bay 8, the crossbeam spans the start of footway 470178231.
export const walkPost = (south: boolean, side: number, i: number) =>
  south
    ? !(i === 0 || i === 9 || i === 2 || (side > 0 && ((i >= 4 && i <= 6) || i === 8)))
    : !(side < 0 && i === westOpening?.bay);
export const walkBench = (south: boolean, side: number, i: number) =>
  i % 3 !== 2 &&
  walkPost(south, side, i) &&
  walkPost(south, side, i + 1) &&
  (south || side < 0 || i !== 1) &&
  // 光26 shows both sides of the bay open to the road.
  (south || !laterBend || i !== 4);

// The mapped contacts with the west ends of the two halls are paths 190 and
// 186. Their short covered returns and open glass leaves are reconstructions.
export const sideDoors = {
  library: { x: 79.35, z: -84.2 },
  sizhen: { x: 78.35, z: 16.25 },
};
export const doorHalf = 1.32;

// Return both stretches of wall in the requested coordinate frame. The shell,
// interior finish and collision volumes must leave exactly the same opening.
export function wallRuns(start: number, end: number, center: number, half = doorHalf) {
  const clip = (edge: number) => Math.max(start, Math.min(end, edge));
  return [
    [start, clip(center - half)],
    [clip(center + half), end],
  ] as const;
}

// Set the connecting paving just below the long rows to avoid coplanar seams.
// Pave the passage between each pair of galleries, including the two transverse paths.
export const linkLevel = 0.126;
export const residencePaths = residenceLinks.map(([x, z, width, depth]) => ({
  x,
  z,
  width,
  depth,
}));

// [minX,maxX,minZ,maxZ] at the outer edge of the roof. The narrow central
// strip is supported from both sides, between the classrooms and clock tower.
export const links = [
  [62.6, 70.82, -141.72, -138.13],
  [66.78, 70.82, -138.13, -135.1],
  [70.82, 75.1, -138.13, -134.65],
  [70.82, 79.5, -86.04, -82.36],
  [66.78, 70.82, -75.7, -71.8],
  [64.62, 66.95, -46.45, -21.55],
  [66.56, 70.24, 3.86, 18.23],
  [64.72, 66.56, 11.05, 14.76],
  [70.24, 78.5, 14.41, 18.09],
  [56.02, 70.24, 18.23, 21.76],
  [56.08, 59.92, 16.92, 18.23],
  [54.35, 62.21, 70.64, 74.53],
  [58.3, 62.21, 74.53, 75.4],
  [54.35, 58.02, 74.53, 81.96],
  [38.2, 58.02, 81.96, 85.72],
] as const;

// The other ends bear on existing piers, gables or the main corridor beam.
export const linkPiers: Point[] = [
  [67.28, -137.96],
  [70.24, -141.23],
  [74.51, -85.66],
  [74.51, -82.74],
  [67.05, 8.28],
  [69.75, 8.28],
  [69.75, 13.59],
  [74.15, 14.82],
  [74.15, 17.68],
  [56.45, 21.35],
  [63.67, 18.66],
  [63.67, 21.35],
  [69.74, 21.35],
  [54.76, 71.06],
  [54.76, 76.3],
  [54.76, 81.48],
  [54.76, 85.29],
  [48.72, 82.38],
  [48.72, 85.29],
  [43.67, 82.38],
  [43.67, 85.29],
  [38.64, 82.38],
  [38.64, 85.29],
];

export function pathLevel(x: number, z: number) {
  if (x > 120 && z > 58)
    for (const path of residencePaths)
      if (Math.abs(x - path.x) <= path.width / 2 && Math.abs(z - path.z) <= path.depth / 2)
        return linkLevel;
  if (x < 38.2 || x > 79.5 || z < -141.72 || z > 85.72) return;
  for (const w of walks)
    if (
      Math.abs(x - w.x) < 2.085 &&
      Math.abs(z - w.z - (w.step * w.bays) / 2) <= (Math.abs(w.step) * w.bays) / 2 + 0.5
    )
      return 0.13;
  const sill = westOpening?.sill;
  if (sill && Math.abs(x - sill.x) <= sill.width / 2 && Math.abs(z - sill.z) <= sill.length / 2)
    return sill.height;
  for (const [l, r, n, s] of links) if (x >= l && x <= r && z >= n && z <= s) return linkLevel;
}

// Only the parts added since layout 2 can displace a valid old save.
export function newShelter(x: number, z: number, altitude: number) {
  if (altitude > 5.4) return false;
  // Layout 2 had narrower eaves, column plinths and stone benches. Limit
  // relocation to those expanded edges, not the core of an existing wall.
  for (const w of walks) {
    const dx = Math.abs(x - w.x),
      run = (z - w.z) * Math.sign(w.step),
      pitch = Math.abs(w.step);
    if (dx > 2.95 || run < -0.93 || run > pitch * w.bays + 0.93) continue;
    if (altitude > 1.77 && (dx >= 2.86 || run < -0.76 || run > pitch * 11 + 0.76)) return true;
    // Match the old post centres before subtracting. Reordering the
    // subtraction can shift a saved point across the 0.615 m boundary.
    const side = x < w.x ? -1 : 1;
    const edge = Math.abs(x - (w.x + side * w.half));
    const nearest = Math.abs(z - (w.z + Math.round(run / pitch) * w.step));
    if (altitude < 4.02 && edge < 0.635 && nearest < 0.64 && (edge >= 0.615 || nearest >= 0.615))
      return true;
    if (
      altitude < 0.58 &&
      Math.abs(dx - w.half + 0.07) < 0.55 &&
      Math.abs(nearest - pitch / 2) < 1.551 &&
      (altitude >= 0.56 || Math.abs(nearest - pitch / 2) >= 1.52999)
    )
      return true;
  }
  for (const door of Object.values(sideDoors)) {
    if (x > door.x - 0.49 && x < door.x + 1.45 && Math.abs(Math.abs(z - door.z) - doorHalf) < 0.41)
      return true;
  }
  if (altitude > 3.82) return false;
  return (
    linkPiers.some(([u, v]) => Math.abs(x - u) < 0.66 && Math.abs(z - v) < 0.66) ||
    (altitude > 0 &&
      links.some(
        ([l, r, n, s]) => x >= l - 0.32 && x <= r + 0.32 && z >= n - 0.32 && z <= s + 0.32,
      ))
  );
}
