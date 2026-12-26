import { laterBend } from "./edition";
import { gap, survey, pathWidth, type Point } from "./site";
import { wallCrossing, wallRoad } from "./wall-plan";

// 053. The flag line runs north to south. The centre pole is taller and
// the northern pole is bare in 光26. Dimensions in metres are D estimates.
export const middleCourt = "乐诚堂中翼";
export const plinth = { x: 8.07, z: -33.38, w: 2.02, d: 5.48, y: 0.63 };
export const masts = laterBend
  ? [-1, 0, 1].map((side) => ({
      x: plinth.x + 0.07,
      z: plinth.z + side * 1.46,
      height: 13.29 - 0.66 * Math.abs(side),
      side,
    }))
  : [];
export const planters = laterBend
  ? [
      { x: 6.76, z: -40.08, w: 1.44, d: 5.66 },
      { x: 6.35, z: -33.38, w: 1.09, d: 6.34 },
      // The southern bed terminates before the cross path into the court.
      { x: 6.76, z: -27.52, w: 1.44, d: 3.98 },
    ]
  : [];

// 056. Follow the survey at each bend, leaving gaps for the two courts,
// the field access and the routes from the gym and the north gallery.
const way = survey.find((s) => s.id === "470178147")!;
const half = pathWidth(way.kind) / 2;
export function westLane(z: number, shift = 0): Point {
  const i = way.p.findIndex((p) => p[1] >= z);
  const a = way.p[i - 1]!,
    b = way.p[i]!;
  return [a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) + shift, z];
}
export const westSegments = (a: number, b: number, shift: number) => {
  const points = [
    westLane(a, shift),
    ...way.p.filter(([, z]) => z > a && z < b).map(([, z]) => westLane(z, shift)),
    westLane(b, shift),
  ];
  return points.slice(1).map((end, i) => [points[i]!, end] as const);
};
export const kerbWidth = 0.28,
  kerbTop = 0.188;

// e50a70cacbff shows the gallery road opening into the west lane. Span
// the verge from just inside the surveyed pavement to the existing asphalt.
export const westLaneJoin = {
  west:
    Math.min(westLane(wallCrossing.north, half)[0], westLane(wallCrossing.south, half)[0]) - 0.1,
  east: wallCrossing.west,
  north: wallCrossing.north,
  south: wallCrossing.south,
  asphaltTop: 0.078, // Surveyed residential mesh in grounds().
  floorTop: 0.095, // Existing walking floor along the west lane.
  crossingTop: wallRoad.top,
};

export function westLaneJoinSurface(x: number, z: number) {
  const { west, east, north, south, floorTop, crossingTop } = westLaneJoin;
  if (!laterBend || x < west || x > east || z < north || z > south) return;
  return floorTop + ((x - west) / (east - west)) * (crossingTop - floorTop);
}

export const courtKerbs = laterBend
  ? [
      ...westSegments(-103, -70, -half - 0.13),
      ...westSegments(-63, -55, -half - 0.13),
      ...westSegments(-51, -45, -half - 0.13),
      ...westSegments(-23, -17, -half - 0.13),
      ...westSegments(-13.5, -2, -half - 0.13),
      // Builder.path extends 0.02 m past each end.
      ...westSegments(westLaneJoin.south + 0.03, -81, half + 0.13),
      ...westSegments(-79, -67.8, half + 0.13),
      ...westSegments(-0.35, 15.2, half + 0.13),
    ]
  : [];
export const yellowStripe = laterBend ? westSegments(-113, 30, 1.48) : [];

export function onCourtKerb(x: number, z: number) {
  if (x < -10.3 || x > 0.15 || z < -103.15 || z > 15.35) return false;
  for (const [a, b] of courtKerbs) {
    if (z >= a[1] - 0.02 && z <= b[1] + 0.02 && gap(x, z, a, b) <= kerbWidth / 2) return true;
  }
  return false;
}
