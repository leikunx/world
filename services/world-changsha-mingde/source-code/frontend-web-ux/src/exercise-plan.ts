import { pitchY } from "./field-plan";
import { shafts, frameLegs, beams, stepRise } from "./apron";
import { beforeStand, laterBend } from "./edition";
import { deckSolids, stepSurface } from "./exercise-deck";
// Recalled at the south end of the west stand. Locations within the open
// patch, the finish and the heights are reconstruction estimates in metres.
export const singles = {
  posts: [-146.28, -144.27, -142.26],
  z: laterBend ? 25.08 : 23.1,
  heights: [2.39, 1.89],
} as const;
export const parallel = {
  rails: [-137.25, -136.63],
  z: 26.94,
  support: 1.04,
  half: 1.67,
  height: 1.3,
} as const;
export const rubberTop = laterBend ? pitchY + 2 * stepRise : 0.098;
const pads = [
  [-144.27, singles.z, 5.97, 3.84],
  [-136.94, parallel.z, 2.82, 4.64],
] as const;
export const mats = laterBend ? [] : beforeStand ? [pads[0]] : pads;
export function exerciseSurface(x: number, z: number) {
  if (beforeStand && x > -140 && z >= 26) return stepSurface(x, z);
  if (x < -148 || x > -134 || z < 20 || z > 30) return;
  for (const [cx, cz, w, d] of mats)
    if (Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2) return rubberTop;
}
export function exerciseSolids(
  solid: (
    x: number,
    z: number,
    w: number,
    d: number,
    hi: number,
    lo?: number,
    yaw?: number,
  ) => void,
) {
  const s = singles,
    p = parallel;
  if (laterBend) {
    for (const [x, z, h] of [...shafts, ...frameLegs])
      solid(x, z, 0.15, 0.15, rubberTop + h + 0.03, rubberTop);
    for (const [x, z, a, b, h] of beams)
      solid(
        (x + a) / 2,
        (z + b) / 2,
        Math.hypot(a - x, b - z),
        0.1,
        rubberTop + h + 0.05,
        rubberTop + h - 0.05,
        -Math.atan2(b - z, a - x),
      );
  }
  s.posts.forEach((x, i) =>
    solid(
      x,
      s.z,
      0.158,
      0.158,
      rubberTop + s.heights[i === 2 ? 1 : 0] + 0.165,
      Math.min(0, rubberTop),
    ),
  );
  s.heights.forEach((h, i) =>
    solid(
      (s.posts[i]! + s.posts[i + 1]!) / 2,
      s.z,
      2.01,
      0.042,
      rubberTop + h + 0.021,
      rubberTop + h - 0.021,
    ),
  );
  if (beforeStand) return deckSolids(solid);
  for (const x of p.rails) {
    for (const side of [-1, 1])
      solid(x, p.z + side * p.support, 0.147, 0.147, rubberTop + p.height, Math.min(0, rubberTop));
    solid(x, p.z, 0.061, 2 * p.half, rubberTop + p.height + 0.036, rubberTop + p.height - 0.037);
  }
}
