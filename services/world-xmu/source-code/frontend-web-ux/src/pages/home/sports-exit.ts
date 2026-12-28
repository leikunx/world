import type { Point } from "./game";
import { sportsLocal, sportsPoint } from "./haiyun-sports-grade";

type Clear = (from: Point, to: Point, starting: boolean) => boolean;

function fieldPoint(u: number, v: number): Point {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}

// In the game the two screen sections at v=92.2 leave a basketball-side opening.
export const sportsOpening = {
  inside: fieldPoint(61, 90.2),
  outside: fieldPoint(61, 94.2),
};

function fieldSide({ x, z }: Point) {
  const [u, v] = sportsLocal(x, z);
  if (u >= 6.35 && u <= 77.6 && v >= 3.5 && v < 92.2) return "field";
  if (u >= 25 && u <= 71 && v >= 92.2 && v <= 140) return "basketball";
}

// This short leg connects the practice field and the basketball approach.
// Each leg uses the live walking survey, including the fence and ground height.
export function sportsGatePath(from: Point, to: Point, clear: Clear) {
  const start = fieldSide(from);
  const end = fieldSide(to);
  if (!start || !end || start === end) return;
  const { inside, outside } = sportsOpening;
  const via = start === "field" ? [inside, outside] : [outside, inside];
  const path: Point[] = [];
  let previous = from;
  for (const point of [...via, to]) {
    if (Math.hypot(point.x - previous.x, point.z - previous.z) < 0.001) continue;
    if (!clear(previous, point, path.length === 0)) return;
    path.push(point);
    previous = point;
  }
  return path;
}

export function sportsExitPath(from: Point, clear: Clear) {
  return sportsGatePath(from, sportsOpening.outside, clear);
}
