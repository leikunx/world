import { gym as g } from "./field-plan";

// 日26 112/194 s and 跑23 13.39 s: a planted strip and a grey service
// frontage below the brick panel. The screened ground-floor plan is unknown.
// The three narrow breaks are gameplay access, aligned to the existing
// interior aisles. They do not locate three real doors.
export const endCanopies = [-1, 1].map((s) => ({
  x: g.x + s * (g.span / 2 - 1.24),
  z: g.frame - 0.76,
}));
const side = 8.1;
const middleGap = 1.92;
const sideGap = 1.28;
export const courtHead = 5.67;
// Lower edge over the outside recess. The taller inner soffit keeps the
// three simulated routes open where the floor rises toward the hall.
export const courtLintel = 4.53;
export const courtGrilleTop = 3.63;
export const courtFace = g.frame + 0.04;
export const shutterDepth = 0.32;
export const courtShutters = [-1, 1].flatMap((s) =>
  (
    [
      [middleGap, side - sideGap],
      [side + sideGap, g.glass / 2],
    ] as const
  ).map(([start, end]) => ({
    x: g.x + (s * (start + end)) / 2,
    w: end - start,
  })),
);

// Keep the flat cross-landing accessible between the two runs.
// Each near planting rests on the terraced support above the lower risers.
export const courtVerge = [
  { x: g.x - 5.4, w: 2.56, z: g.start + 1.43, d: 1.22, top: 1.73 },
  { x: g.x - 10.72, w: 2.53, z: g.start + 1.13, d: 1.88, top: 1.78 },
  { x: g.x + 3.82, w: 3.75, z: g.start + 0.594, d: 0.734, top: 1.18 },
  { x: g.x + 10.72, w: 2.53, z: g.start + 1.42, d: 1.49, top: 1.78 },
];
// Fence at the edge of the court, with breaks to reach the cross-walk.
// The visible run and colour are from 日26/跑23. The breaks are provisional.
export const courtRails = [
  // The track landing also meets this edge from the northwest.
  [-10.25, -9.17],
  [-4.72, -0.98],
  [0.98, 7.04],
  [9.16, 14.6],
].map(([a, b]) => ({ x: g.x + (a! + b!) / 2, w: b! - a!, z: 1.87, d: 0.084, top: 1.82 }));

// Trunks on the court side of the cross-walk, outside its clear width.
// The tree at the west basket is already present in the original planting.
export const courtTrees = [
  { x: g.x - 4.07, z: 2.49, h: 5.73, r: 1.92 },
  { x: g.x + 4.96, z: 2.43, h: 6.57, r: 2.21 },
  { x: g.x + 9.7, z: 2.26, h: 5.22, r: 1.89 },
].map((t, i) => ({ ...t, y: 0.1, seed: 81270 + i, tone: 0.43 + i * 0.041, courtTree: true }));
type Solid = (x: number, z: number, width: number, depth: number, hi: number, lo?: number) => void;
export function courtFrontSolids(solid: Solid) {
  for (const { x, w, z, d, top } of courtVerge) solid(x, z, w, d, top + 0.43);
  for (const { x, w } of courtShutters) solid(x, courtFace, w, shutterDepth, courtHead);
  solid(g.x, courtFace, g.glass, shutterDepth, g.lintel, courtLintel);
  for (const { x, w, z, d, top } of courtRails) solid(x, z, w, d, top);
  // The two small canopies project beyond the returns. Include their rims.
  for (const { x, z } of endCanopies) solid(x, z, 2.94, 1.92, 3.54, 3.34);
}
