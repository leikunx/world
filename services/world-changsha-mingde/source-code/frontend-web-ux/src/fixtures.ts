// Positions and rotations shared by the Sculta assemblies and the walk.
// A facade faces local +Z. Angles are rotations around the vertical Y axis.
import { edition } from "./edition";
import { boundary, line, type Point } from "./site";

export type Frame = readonly [x: number, z: number, yaw: number];
// The north walk is in the open. The south one passes the facade of
// Sizhen Hall (first solid at z=1.005 m). Leave room for a walking capsule.
export const libraryCrossing = (direction: number) => (direction < 0 ? -67.98 : -1.87);
// Each post sits in the gap before the round bed. Keep the planters on
// the axis of the library, with the south crown trimmed back by Sizhen Hall.
export function libraryBeds(direction: number) {
  const spacing = 6.04;
  return [1, 2].map((i) => {
    const z = -34 + direction * (15 + i * spacing);
    return {
      x: 80.34,
      z,
      radius: 2.08,
      crown: direction > 0 && i === 2 ? 1.82 : 2.3,
      postX: 81.52,
      postZ: z - direction * (spacing / 2),
    };
  });
}
// The south post is also offset laterally to clear the last planter.
export function libraryEndPost(direction: number) {
  return {
    x: direction > 0 ? 82.74 : 81.52,
    z: libraryCrossing(direction) - direction * 3.21,
    width: 1.2,
    depth: 1.1,
    bottom: 0.08,
    top: 1.29,
  };
}
// 001, 光26 40 s and 庆23 image 0. Keep the opening on the centreline.
// The removable rail lengths and positions on the apron are estimates.
export const eastRails = edition
  ? []
  : [-1, 1].map((side) => ({
      x: 166.75,
      z: -34 + side * 5.83,
      span: 2.82,
      depth: 0.36,
      top: 1.09,
    }));

// Both Baicheng carvings face the street, turned slightly toward each other.
export function lionPlinth(side: number) {
  const frame: Frame = [159.25, -34 + side * 9.83, Math.PI / 2 + side * 0.18];
  return { frame, scale: 0.96, base: 0.1 };
}
// Visual estimates from the Shuxiang Road forecourt visit. Keep the
// ground, carving, walk collision, selection and plan in the same frame.
export const forecourtStones = [
  {
    id: "motto-stone",
    shape: "mottoRock",
    frame: [138.1, -50.73, 0.055],
    bottom: 0.337,
    width: 4.24,
    height: 1.78,
    depth: 1.03,
    tint: 0xd4cdbf,
  },
  {
    id: "history-stone",
    shape: "historyRock",
    frame: [81.73, -48.48, Math.PI / 2],
    bottom: 0.085,
    width: 2.82,
    height: 2.48,
    depth: 1.17,
    tint: 0xcab39d,
  },
  {
    id: "virtue-stone",
    shape: "virtueRock",
    frame: [81.73, -19.48, Math.PI / 2],
    bottom: 0.085,
    width: 3.52,
    height: 1.74,
    depth: 1.21,
    tint: 0xd09254,
  },
] as const;
export type ForecourtStone = (typeof forecourtStones)[number];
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
  // The southwest corner belongs to the curved two-level entrance.
  ...(edition ? [[21.6, 55, 13, 11, 11] as const] : []),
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

// The two surveyed sections run north to south in the boundary polygon.
// Positive local Z then faces the inside of the campus.
export const versePath = [...line(470178211)].reverse();
export function isVerseSection(a: Point, b: Point) {
  return versePath.some(([x, z], i) => {
    const next = versePath[i + 1];
    return next && x === a[0] && z === a[1] && next[0] === b[0] && next[1] === b[1];
  });
}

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
