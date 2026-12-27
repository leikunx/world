import { base, frame, ivory, steel, stone, type Site } from "./frame";
import type { Floor } from "../walk-surfaces";

// The leading edge is shared by the collision index and the visible riser.
// At a seam WalkSurfaces chooses the higher nosing. Local -Z goes upstairs.
export function flight(
  s: Site,
  x: number,
  front: number,
  w: number,
  y: number,
  dy: number,
  f: Floor,
  count = 10,
  run = 0.32,
  railSide = 1,
  outerWall = 0,
) {
  const rise = dy / count,
    top = y + dy;
  const deck = s.floor.flight(s.c, x, front, w, run, count, base + top, rise, f);
  deck.hint = "沿梯上行 · 在平台转身换向";
  // On the exposed flight both ends of a tread die into masonry. Bury a
  // few mm in each cheek. The shorter riser tail stays above the soffit.
  const cx = x - outerWall / 2;
  const width = outerWall ? w - outerWall + 0.008 : w;
  const tail = outerWall ? 0.022 : 0.126;
  for (let j = 0; j < count; j++) {
    const z = front - (j + 0.5) * run,
      h = y + (j + 1) * rise;
    s.box(cx, z, width, run, h - rise - tail, h, stone);
    s.box(cx, z + run * 0.5, width, 0.045, h - 0.037, h + 0.003, "#c9c9c0");
  }
  const rake = Math.atan2(dy, run * count),
    d = run * count;
  const u = x + railSide * (w / 2 - 0.067);
  s.c.box(
    u,
    y + 0.91 + dy / 2 + rise / 2,
    front - d / 2,
    0.066,
    0.082,
    Math.hypot(d, dy),
    steel,
    0,
    0,
    rake,
  );
  for (let i = 0; i <= 4; i++) {
    const t = (i + 0.12) / 4.23,
      z = front - t * d,
      h = y + dy * t;
    s.box(u, z, 0.047, 0.047, h, h + 0.982, steel);
  }
}
export function staircase(
  s: Site,
  l: number,
  r: number,
  back: number,
  front: number,
  low: number,
  high: number,
  f: Floor,
  caption: string,
  coreTop: number | false = high + 0.88,
) {
  const mid = (l + r) * 0.5,
    coreWidth = 0.105,
    lane = (r - l - coreWidth) * 0.5,
    half = (high - low) * 0.5,
    n = Math.ceil(half / 0.197),
    run = Math.min(0.325, (front - back - 1.95) / n),
    turn = front - n * run;
  s.slab(l, r, back, turn, low + half, f, stone);
  s.zone(l, r, back, turn, low + half, caption + " · 半层平台");
  // The shared core ends at the turning platform and leaves both flights clear.
  if (coreTop !== false)
    s.wall(mid, (front + turn) / 2, coreWidth, front - turn, low, coreTop, ivory);
  flight(s, l + lane / 2, front, lane, low, half, f, n, run, 1);
  const current = s.axes;
  s.at(frame(current, r - lane / 2, turn, Math.PI));
  flight(s, 0, 0, lane, low + half, half, f, n, run, 1);
  s.at(current);
  s.label(
    caption,
    mid,
    back + 0.123,
    low + half + 1.57,
    Math.min(r - l - 1, 3.54),
    0.44,
    0,
    "#334f50",
    "#fff8e7",
  );
}
const stairRoofHeight = 3.13;
export const stairRoofCeiling = stairRoofHeight - 0.22;
export type StairSideWalls = {
  left: readonly [number, number];
  right: readonly [number, number];
  continuousBack?: boolean;
};

export function stairsAtTop(
  s: Site,
  l: number,
  r: number,
  back: number,
  front: number,
  y: number,
  sideWalls?: StairSideWalls,
) {
  const [outsideLeft, insideLeft] = sideWalls?.left ?? [l, l];
  const [insideRight, outsideRight] = sideWalls?.right ?? [r, r];
  const ceiling = y + stairRoofCeiling;
  if (!sideWalls) {
    s.wall(l + 0.08, (back + front) / 2, 0.16, front - back, y, ceiling);
    s.wall(r - 0.08, (back + front) / 2, 0.16, front - back, y, ceiling);
  }
  if (!sideWalls?.continuousBack)
    s.wall((insideLeft + insideRight) / 2, back + 0.08, insideRight - insideLeft, 0.16, y, ceiling);
  s.roof(outsideLeft - 0.1, outsideRight + 0.1, back - 0.12, front + 0.55, y + stairRoofHeight);
  s.span(insideLeft, insideRight, sideWalls ? front - 0.1 : front, y, ceiling, [
    [(l + 3 * r) / 4, 1.78],
  ]);
  s.rail(l, (l + r) / 2, front + 0.13, y, 0.54);
}
