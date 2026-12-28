import { edition } from "./edition";
import type { Frame } from "./fixtures";

// 023 · The first photo in 画廊 looks through the south gate. Only the
// southwest return is curved in way 470178181. The four mapped vertices
// are within 0.6 m of this quadrant. Dimensions are not surveyed.
export const artCorner = { x: 28.85, z: 52.85, radius: 15.3 };
export const artFront: Frame = [
  artCorner.x - artCorner.radius * Math.SQRT1_2,
  artCorner.z + artCorner.radius * Math.SQRT1_2,
  -Math.PI / 4,
];
export const rooftop = { x: 27.63, z: 49.24, w: 2.9, d: 3.25, top: 17.77 };
export const artDoors = { west: 21.2, east: 60.5 };
export const sideSlope = {
  x: 8.95,
  width: 1.8,
  start: 63.47,
  end: 54.57,
  rear: artCorner.z,
};
export const squareTrees = [
  { x: 5.91, z: 59.76, h: 5.97, r: 1.81 },
  { x: 20.96, z: 73.49, h: 6.94, r: 2.32 },
] as const;
export const squarePaving = { x: 12.06, z: 64.46, width: 33.58, depth: 23.22, top: 0.095 };
// The gap in the eastern canopy is the link to the covered walk. Locations
// are inferred from the crown cover on 2025-08-29, not numbered trees.
export const artsVerge = [
  { x: 33.29, z: 37.18, h: 7.76, r: 2.49 },
  { x: 37.0, z: 37.6, h: 8.46, r: 2.67 },
  { x: 40.55, z: 37.71, h: 7.73, r: 2.31 },
  { x: 44.57, z: 36.98, h: 8.54, r: 2.79 },
  { x: 48.16, z: 38.56, h: 8.29, r: 2.57 },
  { x: 52.53, z: 37.56, h: 7.42, r: 2.44 },
  { x: 47.3, z: 63.77, h: 7.54, r: 2.57 },
  { x: 51.36, z: 61.82, h: 7.13, r: 2.41 },
  { x: 50.37, z: 67.22, h: 7.78, r: 2.69 },
  { x: 47.51, z: 70.17, h: 6.63, r: 2.23 },
  { x: 53.12, z: 65.17, h: 7.05, r: 2.21 },
] as const;
export const bayAngle = Math.PI / 48;
export const chord = (r: number) => 2 * r * Math.tan(bayAngle / 2);
export const frontage = Array.from({ length: 24 }, (_, i) => {
  const yaw = (i + 0.5) * bayAngle - Math.PI / 2;
  return { yaw, index: i, glass: i < 10 || i >= 14 };
});
export const artRadius = (x: number, z: number) => Math.hypot(x - artCorner.x, z - artCorner.z);
export const mastRadius = artCorner.radius - 0.79;
export const frontPosts = [-1, 1].map((s) => {
  const yaw = -Math.PI / 4 + s * bayAngle * 3.28;
  return [
    artCorner.x + mastRadius * Math.sin(yaw),
    artCorner.z + mastRadius * Math.cos(yaw),
  ] as const;
});
export const streetDoor = artCorner.radius - 0.153;
export const doorHalfWidth = streetDoor * Math.tan(2 * bayAngle);
export const rampEdge = sideSlope.x + sideSlope.width / 2;
export const rimWidth = 2.83,
  rimDepth = 2.72,
  topSoil = 0.464;
type Solid = (
  x: number,
  z: number,
  w: number,
  d: number,
  hi: number,
  lo?: number,
  yaw?: number,
) => void;

export function squareSolids(put: Solid, ceiling: number, floor: number) {
  if (edition) return;
  const { x: ox, z: oz, radius: r } = artCorner;
  put(rooftop.x, rooftop.z, rooftop.w, rooftop.d, rooftop.top, 15.45);
  // An upper sector, open at ground level. No collision boxes across the
  // foot of the entrance or the adjacent exhibition doors.
  for (const { yaw, glass } of frontage) {
    const ax = Math.sin(yaw),
      az = Math.cos(yaw);
    if (glass) put(ox + ax * r, oz + az * r, chord(r), 0.133, ceiling, 0, yaw);
    put(ox + ax * (r - 0.93), oz + az * (r - 0.93), chord(r + 0.26), 2.5, 9.09, ceiling, yaw);
  }
  // Overlapping rows stop at the inside of the fascia. A rectangular
  // envelope over the full quadrant would obstruct open air over the stairs.
  for (let i = 0; i < 15; i++) {
    const w = Math.sqrt((r - 1.32) ** 2 - Math.min(r - 1.32, i + 0.01) ** 2);
    if (w > 0) put(ox - w / 2, oz + i + 0.5, w, 1, 9.09, ceiling);
  }
  const a = -Math.PI / 4,
    c = Math.SQRT1_2;
  put(ox - streetDoor * c, oz + streetDoor * c, 2 * doorHalfWidth, 0.28, ceiling, floor + 2.31, a);
  for (const sign of [-1, 1]) {
    const u = sign * doorHalfWidth,
      depth = streetDoor - 0.57;
    put(ox + (u - depth) * c, oz + (u + depth) * c, 0.153, 1.25, floor + 2.31, 0, a);
  }
  for (const [x, z] of frontPosts) put(x, z, 0.443, 0.443, ceiling);
  const { x, width, start, end, rear } = sideSlope;
  for (const sign of [-1, 1]) {
    const low = sign < 0 ? rear : end;
    put(x + (sign * width) / 2, (start + low) / 2, 0.062, start - low, 2.02);
  }
  put((rampEdge + 11.85) / 2, end, 11.85 - rampEdge, 0.055, 2.02);
  for (const site of squareTrees) put(site.x, site.z, rimWidth, rimDepth, topSoil + 0.07);
}
export function squareSurface(
  x: number,
  z: number,
  floor: number,
  landing: number,
  run: number,
  count: number,
  rise: number,
) {
  if (edition || x > artCorner.x || z < artCorner.z || z > artCorner.z + 19 || x < artCorner.x - 21)
    return;
  const { x: mid, width, start, end } = sideSlope;
  if (x >= mid - width / 2 && x <= (z <= end ? 12.18 : rampEdge) && z <= start)
    return z <= end ? floor : 0.095 + ((floor - 0.095) * (start - z)) / (start - end);
  const dr = artRadius(x, z) - artCorner.radius - landing;
  const n = Math.max(0, Math.ceil((dr - 1e-6) / run));
  if (n < count) return floor - rise * n;
}
