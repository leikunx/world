import { stationSouthApron } from "./haiyun-gate-location";
import type { Point, WalkTarget } from "./game";
import { frameAt } from "./lot-kit";

// Use the game structures' frames without loading their renderers in the directory.
const westGate = { x: 987.9, z: 477.9, yaw: -Math.PI / 2 - 0.11 };
const lowWing = { x: 1014, z: 380, yaw: -0.092 };
const gatePoint = frameAt(westGate.x, westGate.z, westGate.yaw);
const arcadePoint = frameAt(lowWing.x, lowWing.z, lowWing.yaw);
function point([x, z]: [number, number]) {
  return { x, z };
}

export const softwareParkWestGate = {
  ...point(gatePoint(-4.65, -2)),
  key: "software-park-west-gate",
  name: "厦门软件园一期西门",
  lookAt: point(gatePoint(-4.65, -9)),
  arrivalHint: "已到西门内侧 · 西侧低楼门廊在园内",
} satisfies WalkTarget;

export const softwareParkArcade = {
  ...point(arcadePoint(8.3, 41.75)),
  key: "software-park-west-arcade",
  name: "软件园西侧低楼门廊",
  lookAt: point(arcadePoint(3, 45.3)),
  arrivalHint: "已到西侧低楼的有顶门廊",
} satisfies WalkTarget;

// The road bends between the station and the west portal. Its inner side
// connects to the low wing's south apron across the park forecourt.
const westGateBend = { x: 974.797, z: 478.05 };
const arcadeApron = point(arcadePoint(8.3, 45.3));
const stationKey = "p389913";
type WalkClear = (from: Point, to: Point, starting: boolean) => boolean;

function insideArcade({ x, z }: Point) {
  const dx = x - lowWing.x;
  const dz = z - lowWing.z;
  const cos = Math.cos(lowWing.yaw);
  const sin = Math.sin(lowWing.yaw);
  const u = dx * cos - dz * sin;
  const v = dx * sin + dz * cos;
  return Math.abs(u) <= 11 && v >= 39.6 && v <= 43.5;
}

export function softwareParkWalkingPath(
  from: Point,
  to: Point & { key?: string },
  clear: WalkClear,
): Point[] | undefined {
  const gate = to.key === softwareParkWestGate.key;
  const arcade = to.key === softwareParkArcade.key;
  const station = to.key === stationKey;
  if (!gate && !arcade && !station) return;

  const gateDepth =
    (from.x - westGate.x) * Math.sin(westGate.yaw) + (from.z - westGate.z) * Math.cos(westGate.yaw);
  const roadside = gateDepth > 0 && from.x >= 966 && from.z >= 445 && from.z <= 493;
  const park = gateDepth < 0 && from.x <= 1070 && from.z >= 410 && from.z <= 495;
  let path: Point[];
  if (roadside && (gate || arcade)) {
    path = from.z < stationSouthApron.z ? [stationSouthApron, westGateBend] : [westGateBend];
    if (arcade) path.push(softwareParkWestGate, arcadeApron);
    path.push(to);
  } else if (park && arcade && !insideArcade(from)) path = [arcadeApron, to];
  else if (park && station) path = [softwareParkWestGate, westGateBend, stationSouthApron, to];
  else return;

  const legs: Point[] = [];
  let previous = from;
  for (const next of path) {
    if (next !== to && Math.hypot(next.x - previous.x, next.z - previous.z) < 0.15) continue;
    if (!clear(previous, next, previous === from)) return;
    legs.push(next);
    previous = next;
  }
  return legs;
}

// The west portal has a narrow return beside the curb. A direct sightline
// from the arcade to the roadside bend cuts across that lip before the post.
export function cutsSoftwarePortal(from: Point, to: Point) {
  if (
    (from.x < 985 && to.x < 985) ||
    (from.x > 991 && to.x > 991) ||
    (from.z < 465 && to.z < 465) ||
    (from.z > 491 && to.z > 491)
  )
    return false;
  const c = Math.cos(westGate.yaw),
    s = Math.sin(westGate.yaw);
  const a = (from.x - westGate.x) * s + (from.z - westGate.z) * c;
  const b = (to.x - westGate.x) * s + (to.z - westGate.z) * c;
  if (a < 0 === b < 0) return false;
  const fraction = a / (a - b);
  const across =
    (from.x - westGate.x + (to.x - from.x) * fraction) * c -
    (from.z - westGate.z + (to.z - from.z) * fraction) * s;
  return Math.abs(across) > 5.05 && Math.abs(across) < 9.5;
}
