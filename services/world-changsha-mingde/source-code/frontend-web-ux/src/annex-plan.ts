import { offset, type Frame } from "./fixtures";
import type { Point } from "./site";

export const westRoof = 14.68;
export const base = 4.18;
export const trackWallDepth = 0.42;
export const wings = [
  { frame: [-128.81, 32.33, -0.374], w: 14.28, d: 11.66, height: westRoof, bays: 4 },
  { frame: [-115.53, 35.74, -0.283], w: 14.67, d: 13.91, height: 10.54, bays: 5 },
  { frame: [-101.06, 38.41, -0.134], w: 16.79, d: 20.12, height: 10.54, bays: 6 },
] as const;

export const portalCore = -0.66;
export const portalBack = 2.09;
export const portalFront = -wings[0].d / 2;
export const portalPlinthFront = -5.42;
export const portalLeft = -wings[0].w / 2;
export const portalRight = wings[0].w / 2;
export const portalRear = wings[0].d / 2;

export function annexLocal([cx, cz, yaw]: Frame, x: number, z: number): Point {
  const dx = x - cx,
    dz = z - cz;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

function corner(a: Point, b: Point, c: Point, d: Point): Point {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const ex = d[0] - c[0],
    ez = d[1] - c[1];
  const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / (dx * ez - dz * ex);
  return [a[0] + t * dx, a[1] + t * dz];
}

const [tower, middle, east] = wings;
const midLeft = offset(middle.frame, -middle.w / 2, -middle.d / 2);
const midRight = offset(middle.frame, middle.w / 2, -middle.d / 2);
const eastLeft = offset(east.frame, -east.w / 2, -east.d / 2);

// The track-side excavation meets the footprint of each bay, with the
// short returns at the seams. The street-side roof outlines stay in place.
export const annexRim: Point[] = [
  offset(east.frame, east.w / 2, -east.d / 2),
  eastLeft,
  corner(midLeft, midRight, eastLeft, offset(east.frame, -east.w / 2, east.d / 2)),
  midLeft,
  corner(
    midLeft,
    offset(middle.frame, -middle.w / 2, middle.d / 2),
    offset(tower.frame, portalCore, portalPlinthFront),
    offset(tower.frame, portalRight, portalPlinthFront),
  ),
];

export const annexReturns = [
  [annexRim[1]!, annexRim[2]!],
  [annexRim[3]!, annexRim[4]!],
] as const;

// Keep the soil face inside the wall thickness. On the facade plane it
// competes with the masonry for depth, especially at a low track camera.
export function annexEarthRim(shoulder: Point, porch: Point) {
  const inset = 0.08;
  const walls = annexRim.slice(1).map((b, i): [Point, Point] => {
    const a = annexRim[i]!;
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const scale = inset / Math.hypot(dx, dz);
    return [
      [a[0] + dz * scale, a[1] - dx * scale],
      [b[0] + dz * scale, b[1] - dx * scale],
    ];
  });
  const edges: [Point, Point][] = [
    [shoulder, annexRim[0]!],
    ...walls,
    [annexRim[annexRim.length - 1]!, porch],
  ];
  return edges.slice(1).map(([a, b], i) => corner(...edges[i]!, a, b));
}

const risers = 7;
const rise = 0.165;
const tread = 0.27;
const landing = 0.58;
const stairStart = portalCore - (risers - 1) * tread - landing;
export const portalSteps = Array.from({ length: risers }, (_, i) => ({
  from: stairStart + i * tread,
  to: i === risers - 1 ? portalCore : stairStart + (i + 1) * tread,
  rise: (i + 1) * rise,
}));
export const stairLeft = -5.56;
export const stairRight = portalBack;
export const stairTop = risers * rise;
export const portalGuardWidth = 0.072;
export const portalGuardHeight = 0.94;
export type PortalPoint = [x: number, y: number, z: number];

export function portalStairGuard(
  pitch: number,
): [PortalPoint, PortalPoint, PortalPoint, PortalPoint] {
  const v = stairLeft - 0.075;
  const first = portalSteps[0]!;
  const last = portalSteps[portalSteps.length - 1]!;
  const landing = last.to - 0.25;
  const top = pitch + last.rise;
  return [
    [first.from + 0.07, pitch + first.rise, v],
    [last.from + 0.1, top, v],
    [landing, top, v],
    [landing, top, v - 0.375],
  ];
}

export function annexStepRise(x: number, z: number) {
  const [u, v] = annexLocal(tower.frame, x, z);
  if (v < stairLeft || v > stairRight || u < stairStart || u > portalCore) return 0;
  return portalSteps.find((step) => u < step.to)?.rise ?? stairTop;
}
