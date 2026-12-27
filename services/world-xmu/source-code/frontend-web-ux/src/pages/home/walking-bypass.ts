import { distance, type Game, type Point } from "./game";
import { distanceToSegment, type Outline } from "./geography";
import type { WalkPoint } from "./walking-exit";

const footRadius = 0.34;
export const bypassRadius = 0.43;
const sampleStep = 0.18;
const maxRun = 52;
const maxExtra = 22;
const widths = [1.55, 2.15, 3.05, 4.3, 5.8, 7.1, 8.45, 10.1];

type Clear = (from: Point, to: Point, starting: boolean) => boolean;
type Rejoin = { point: Point; next: number; run: number; direction: Point };
type Bypass = { points: Point[]; next: number; score: number };

function interpolate(from: Point, to: Point, t: number) {
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
}

function firstCoach(
  g: Game,
  from: Point,
  to: Point,
  extent: number,
  radius: number,
  starting: boolean,
) {
  if (!g.busAt) return;
  const length = distance(from, to);
  if (length < 0.001) return;
  const reach = Math.min(extent, length);
  const steps = Math.ceil(reach / sampleStep);
  for (let i = 1; i <= steps; i++) {
    const d = (i / steps) * reach;
    const point = interpolate(from, to, d / length);
    const r = starting ? Math.min(radius, footRadius + d * 0.27) : radius;
    if (g.busAt(point.x, point.z, r, 0)) return point;
  }
}

export function coachAhead(g: Game, from: Point, to: Point) {
  return firstCoach(g, from, to, 2.6, footRadius, true);
}

export function bypassLeg(g: Game, from: Point, to: Point, starting = false) {
  const length = distance(from, to);
  const steps = Math.max(1, Math.ceil(length / 0.65));
  if (g.loadedAt) {
    for (let i = 1; i <= steps; i++)
      if (!g.loadedAt(interpolate(from, to, i / steps))) return false;
  }
  const r = starting ? footRadius : bypassRadius;
  return (
    !g.busAt?.(from.x, from.z, r, 0) && !firstCoach(g, from, to, length, bypassRadius, starting)
  );
}

function unit(from: Point, to: Point) {
  const run = distance(from, to);
  return { x: (to.x - from.x) / run, z: (to.z - from.z) / run };
}

function offset(p: Point, axis: Point, across: number, along = 0) {
  return { x: p.x - axis.z * across + axis.x * along, z: p.z + axis.x * across + axis.z * along };
}

function* rejoinPoints(from: Point, line: readonly WalkPoint[], index: number) {
  let prev = from;
  let run = 0;
  for (let i = index; i < line.length; i++) {
    const to = line[i]!;
    if (to.floor || run >= maxRun) return;
    const length = distance(prev, to);
    if (length < 0.001) continue;
    const direction = unit(prev, to);
    const step = length / Math.ceil(length / 2.5);
    for (let d = step; d < length - 0.05 && run + d <= maxRun; d += step) {
      if (run + d >= 3.2)
        yield { point: interpolate(prev, to, d / length), next: i, run: run + d, direction };
    }
    run += length;
    if ((run >= 3.2 || i === line.length - 1) && run <= maxRun)
      yield { point: to, next: i + 1, run, direction };
    prev = to;
  }
}

function exitClear(g: Game, line: readonly WalkPoint[], { point, next }: Rejoin) {
  let from = point;
  let reach = 4;
  for (let i = next; i < line.length && reach > 0; i++) {
    const to = line[i]!;
    const length = distance(from, to);
    if (to.floor || firstCoach(g, from, to, reach, bypassRadius, false)) return false;
    from = to;
    reach -= length;
  }
  return true;
}

function connectPavement(line: Outline, from: Point, limit: number) {
  let distanceToPavement = limit;
  let best: { point: Point; position: number } | undefined;
  for (let i = 1; i < line.length; i++) {
    const [x, z] = line[i - 1]!;
    const [u, v] = line[i]!;
    const dx = u - x;
    const dz = v - z;
    const extent = dx * dx + dz * dz;
    if (!extent) continue;
    const t = Math.max(0, Math.min(1, ((from.x - x) * dx + (from.z - z) * dz) / extent));
    const point = { x: x + dx * t, z: z + dz * t };
    const gap = distance(from, point);
    if (gap >= distanceToPavement) continue;
    distanceToPavement = gap;
    best = { point, position: i - 1 + t };
  }
  return best;
}

function pavementPath(
  pavement: Outline,
  start: NonNullable<ReturnType<typeof connectPavement>>,
  end: NonNullable<ReturnType<typeof connectPavement>>,
) {
  const points = [start.point];
  const low = Math.floor(Math.min(start.position, end.position)) + 1;
  const high = Math.ceil(Math.max(start.position, end.position));
  const turns = pavement.slice(low, high).map(([x, z]) => ({ x, z }));
  points.push(...(start.position > end.position ? turns.reverse() : turns), end.point);
  return points;
}

function paved(point: Point, pavements: readonly Outline[]) {
  return pavements.some((lane) =>
    lane.some((p, i) => i && distanceToSegment(point.x, point.z, lane[i - 1]!, p) < 1),
  );
}

// This search can only replace a short prefix of the remaining route. It
// yields between candidates so rendering and vehicle updates keep running.
export function* walkingBypass(
  g: Game,
  from: Point,
  line: readonly WalkPoint[],
  index: number,
  clear: Clear,
  pavements: readonly Outline[],
): Generator<void, Bypass | undefined> {
  const aim = line[index];
  if (!g.busAt || !aim || distance(from, aim) < 0.001) return;
  const axis = unit(from, aim);
  const starts = [];
  for (const width of widths) {
    for (const sign of [-1, 1]) {
      const across = width * sign;
      for (const retreat of [0, -Math.min(width * 0.5, 2.8)]) {
        const point = offset(from, axis, across, retreat);
        if (clear(from, point, true))
          starts.push({ point, across, paved: paved(point, pavements) });
        yield;
      }
    }
  }
  const corridors = pavements.flatMap((pavement) => {
    const start = connectPavement(pavement, from, 11);
    return start && clear(from, start.point, true) ? [{ pavement, start }] : [];
  });
  let best: Bypass | undefined;
  function consider(turns: Point[], goal: Rejoin, preference: number) {
    const points: Point[] = [];
    let length = 0;
    let previous = from;
    for (const next of [...turns, goal.point]) {
      const gap = distance(previous, next);
      if (gap < 0.12 && next !== goal.point) continue;
      length += gap;
      points.push(next);
      previous = next;
    }
    const extra = length - goal.run;
    const score = Math.max(0, extra) + goal.run * 0.12 - preference;
    if (extra > maxExtra || (best && score >= best.score)) return;
    previous = from;
    for (const next of points) {
      if (!clear(previous, next, previous === from)) return;
      previous = next;
    }
    best = { points, next: goal.next, score };
  }
  for (const goal of rejoinPoints(from, line, index)) {
    yield;
    if (g.busAt(goal.point.x, goal.point.z, bypassRadius, 0) || !exitClear(g, line, goal)) continue;
    for (const { pavement, start } of corridors) {
      const end = connectPavement(pavement, goal.point, 6);
      if (end) consider(pavementPath(pavement, start, end), goal, 4);
      yield;
    }
    for (const { point, across, paved } of starts) {
      const preference = paved ? 2 : 0;
      consider([point], goal, preference);
      const exit = offset(goal.point, goal.direction, across);
      consider([point, exit], goal, preference);
      if (Math.abs(axis.x * goal.direction.z - axis.z * goal.direction.x) > 0.1)
        consider([point, offset(goal.point, axis, across)], goal, preference);
      yield;
    }
  }
  return best;
}
