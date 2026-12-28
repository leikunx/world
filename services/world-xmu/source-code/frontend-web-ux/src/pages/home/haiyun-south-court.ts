import type { Campus } from "./campus";
import type { Outline, Pair } from "./geography";
import { GradedPaving } from "./graded-paving";

// Aerial color breaks east of E39, fitted to the game survey footprint.
// The eastern edge is partly shaded. This outline also meets the west paths.
export const haiyunSouthCourtOutline: [Pair, Pair, Pair, Pair] = [
  [1288.3, 604.8],
  [1308.8, 607.2],
  [1303.3, 642.1],
  [1283.1, 639.7],
];

function courtPoint([u, v]: Pair): Pair {
  const [nw, ne, se, sw] = haiyunSouthCourtOutline;
  const x = nw[0] + u * (ne[0] - nw[0]);
  const z = nw[1] + u * (ne[1] - nw[1]);
  const southX = sw[0] + u * (se[0] - sw[0]);
  const southZ = sw[1] + u * (se[1] - sw[1]);
  return [x + v * (southX - x), z + v * (southZ - z)];
}

const west = 0.155,
  east = 0.857,
  north = 0.095,
  south = 0.906;
const red = "#b88270",
  teal = "#73a79e",
  pale = "#b6ab99";
const lift = 0.024;
const patchHalfWidth = 0.131;
const circleHalfWidth = 0.099;

function endArc(base: number, depth: number): Outline {
  return Array.from({ length: 9 }, (_, i) => {
    const angle = (i * Math.PI) / 8;
    return [0.5 - patchHalfWidth * Math.cos(angle), base + depth * Math.sin(angle)];
  });
}

function middleArc(side: -1 | 1): Outline {
  return Array.from({ length: 11 }, (_, i) => {
    const angle = (i * Math.PI) / 10;
    return [0.5 + side * circleHalfWidth * Math.sin(angle), 0.5 - 0.056 * Math.cos(angle)];
  });
}

export function haiyunSouthCourt(c: Campus, shared?: GradedPaving) {
  if (c.scene.userData.recordLot) return;
  const paving = shared ?? new GradedPaving(c);
  const fill = (outline: Outline, color: string) =>
    paving.polygon(outline.map(courtPoint), lift, color);
  const slab = (u0: number, v0: number, u1: number, v1: number, color: string) => {
    const near = Math.min(v0, v1);
    const far = Math.max(v0, v1);
    const corners: Outline = [
      [u0, near],
      [u0, far],
      [u1, far],
      [u1, near],
    ];
    paving.quad(corners.map(courtPoint), lift, 0, color);
  };

  slab(0, 0, west, 1, red);
  slab(east, 0, 1, 1, red);
  slab(west, 0, east, north, red);
  slab(west, south, east, 1, red);

  // These faces share their paint seams and terrain height. The colored
  // circle stays distinct at elevation without a second surface above it.
  const left = middleArc(-1);
  const right = middleArc(1);
  const top = left[0]![1];
  const bottom = left.at(-1)![1];
  const paintEnd = (edge: number, base: number, depth: number, end: number) => {
    const arc = endArc(base, depth);
    const left = arc[0]![0];
    const right = arc.at(-1)![0];
    const arcEnd = base + 1.09 * depth;
    slab(west, edge, left, base, teal);
    slab(left, edge, right, base, red);
    slab(right, edge, east, base, teal);
    fill(arc, red);
    fill([[west, base], ...arc, [east, base], [east, arcEnd], [west, arcEnd]], teal);
    slab(west, arcEnd, east, end, teal);
  };
  paintEnd(north, 0.239, 0.056, top);
  paintEnd(south, 0.785, -0.055, bottom);
  const leftEdge = 0.39;
  const rightEdge = 0.61;
  slab(west, top, leftEdge, bottom, teal);
  slab(rightEdge, top, east, bottom, teal);
  fill([[leftEdge, top], ...left, [leftEdge, bottom]], teal);
  fill([[rightEdge, top], ...right, [rightEdge, bottom]], teal);
  fill([...left, ...right.slice(1, -1).reverse()], pale);

  (c.scene.userData.pavedAreas ??= []).push(haiyunSouthCourtOutline);
  if (!shared) paving.finish();
}
