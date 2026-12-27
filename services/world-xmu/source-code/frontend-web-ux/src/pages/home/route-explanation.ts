import { fengtingWestOpening } from "./fengting-path";
import type { Point } from "./game";
import { gates } from "./gates";
import { perimeterAccess } from "./perimeter-lines";
import { clippedRuns } from "./perimeter-plan";

type Boundary = Point & { yaw: number };
type LocalPoint = { u: number; v: number };

function localCoordinates({ x, z, yaw }: Boundary) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return (point: Point): LocalPoint => ({
    u: (point.x - x) * c - (point.z - z) * s,
    v: (point.x - x) * s + (point.z - z) * c,
  });
}

function crosses(a: LocalPoint, b: LocalPoint, halfWidth: number) {
  return a.v * b.v < 0 && Math.abs(a.u + ((b.u - a.u) * a.v) / (a.v - b.v)) < halfWidth;
}

function crossingLeg(start: Point, path: readonly Point[], opening: Boundary & { width: number }) {
  const local = localCoordinates(opening);
  let previous = local(start);
  let side = Math.sign(previous.v);
  let atOpening = false;
  const halfWidth = opening.width / 2;
  for (let i = 0; i < path.length; i++) {
    const next = local(path[i]!);
    // The walking graph's one long link runs underground through Furong.
    if (distance(path[i - 1] ?? start, path[i]!) > 80) {
      previous = next;
      side = Math.sign(next.v);
      atOpening = false;
      continue;
    }
    if (Math.abs(next.v) < 1e-6) {
      // A route waypoint can sit exactly in the threshold plane. Seeing
      // that point alone cannot tell us whether the walk ever crossed.
      atOpening ||= Math.abs(next.u) < halfWidth;
    } else {
      if (side * next.v < 0 && (atOpening || crosses(previous, next, halfWidth))) return i;
      side = Math.sign(next.v);
      atOpening = false;
    }
    previous = next;
  }
  return -1;
}

export function fengtingWestCrossing(start: Point, path: readonly Point[]) {
  return crossingLeg(start, path, fengtingWestOpening);
}

export function describeFengtingWalk(start: Point, path: readonly Point[]) {
  const leg = fengtingWestCrossing(start, path);
  if (leg < 0) return;
  const point = localCoordinates(fengtingWestOpening)(path[leg]!);
  return point.v < 0 ? "经西侧出口绕行" : "沿院外街巷，经西侧入口";
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
let wallRuns: ReturnType<typeof clippedRuns> | undefined;

export function describeWalkDetour(start: Point, path: readonly Point[]) {
  const end = path.at(-1);
  if (!end) return;
  const direct = distance(start, end);
  const length = path.reduce((sum, point, i) => sum + distance(path[i - 1] ?? start, point), 0);
  if (length < Math.max(direct + 50, direct * 1.6)) return;

  // Use the same clipped runs as the model so open gate frontages cannot
  // count as a wall. Special waterfront frontages can include steps and
  // open wickets, so leave those spans out of the explanation.
  wallRuns ??= clippedRuns().filter((run) => !run.frontage);
  if (
    !wallRuns.some((run) => {
      const local = localCoordinates(run);
      return crosses(local(start), local(end), run.length / 2);
    })
  )
    return;

  const used = [...gates, ...perimeterAccess]
    .map((opening) => ({ name: opening.name, leg: crossingLeg(start, path, opening) }))
    .filter(({ leg }) => leg >= 0)
    .sort((a, b) => a.leg - b.leg);
  if (used.length) return "隔着校界，经" + used.map(({ name }) => name).join("、");
}
