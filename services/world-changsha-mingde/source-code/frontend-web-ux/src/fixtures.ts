// Positions and rotations shared by the Sculta assemblies and the walk.
// A facade faces local +Z. Angles are rotations around the vertical Y axis.
import { boundary, line, type Point } from "./site";

export type Frame = readonly [x: number, z: number, yaw: number];
export const southGate: Frame = [-25.38, 109.46, -0.704];
export const track: Frame = [-106.6, -64.2, -0.041];
export const basketball: Frame = [-34.35, -61.6, -0.032];
export const artsEntry: Frame = [35.47, 45.21, Math.PI * 0.775];
export const arbor: Point = [108.45, -110.12];

export function offset([x, z, angle]: Frame, u: number, v: number): Point {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [x + c * u + s * v, z - s * u + c * v];
}

// Both paths under the residential links stay open at ground level.
export const residenceLinks = [
  [141, 67, 5, 17.2, 20.3],
  [124, 106, 4, 21.3, 20.3],
] as const;

export const connections = [
  ...residenceLinks,
  [21.6, 55, 13, 11, 11],
  [61.6, -63.2, 7.4, 10.2, 19.1],
  [60.5, -5.6, 9.4, 10.2, 19.1],
] as const;

// A pair of bents carries each connector. Place them inboard of the
// existing columns and leave the transverse gallery thresholds open.
export function linkSupports([x, z, w, d]: (typeof connections)[number]) {
  const posts: Point[] = [];
  for (const a of [-1, 1])
    for (const c of [-1, 1]) posts.push([x + a * (w / 2 - 0.392), z + c * (d / 2 - 0.972)]);
  return posts;
}

export const laneLights = [
  ...Array.from({ length: 8 }, (_, i) => [-0.59, -121 + i * 18, false] as const),
  ...[12, 32, 50, 74, 97, 118, 137].map((x) => [x, 28, true] as const),
];

const [east, west] = line(470178210);
export const memorialWall: [Point, Point] = [east!, [west![0] + 2.45, west![1]]];

export const bridge = {
  start: 111,
  end: 145.5,
  z: -101.6,
  top(x: number) {
    return 0.15 + 0.78 * Math.sin(((x - 111) * Math.PI) / 34.5);
  },
};

// Ends of the boundary walls leave openings only at the gate ways.
// The east gatehouses continue the northern wall along Shuxiang Road.
export const perimeter: [Point, Point][] = [];
const nearSouth = ([x, z]: Point) => Math.hypot(x - southGate[0], z - southGate[1]) < 9;
for (let i = 1; i < boundary.length; i++) {
  const p = boundary[i - 1]!,
    q = boundary[i]!;
  if (nearSouth(p) && nearSouth(q)) continue;
  if (p[0] > 140 && p[1] < -54 && q[1] > -54) perimeter.push([p, [154.6, -52.6]]);
  else if (!(p[0] > 140 && p[1] < -14 && q[1] > -54 && q[1] < -15)) perimeter.push([p, q]);
}
