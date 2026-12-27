import type { Point } from "./game";
import { distanceToSegment, type Outline, type Pair } from "./geography";

// Outside the arriving coach's swept footprint, at the end of the flag
// sign that meets the west verge. Keep the waiting position on its front.
export const dananWaitingPoint: Point = { x: -775.4, z: -539.65 };
// A player inside the loop can still hail without crossing the berth.
export const dananInsideWaitingPoint: Point = { x: -770, z: -539.4 };

export const dananWestApproach: Point = { x: -803, z: -546 };
export const dananGateApproach: Point = { x: -750.65, z: -518.2 };

const pair = ({ x, z }: Point): Pair => [x, z];

export const dananPedestrianPaths: readonly Outline[] = [
  // West verge and signed path towards the temple. No crossing of the berth.
  [
    [-814, -550],
    pair(dananWestApproach),
    [-794, -544],
    [-784.4, -545],
    [-780, -542.1],
    [-777.2, -539.8],
    pair(dananWaitingPoint),
  ],
  [
    [-784.4, -563.5],
    [-787.5, -553],
    [-784.4, -545],
  ],
  [
    [-780.5, -527.5],
    [-779.3, -532.8],
    [-780.5, -535.5],
    [-781.5, -540.5],
    [-780, -542.1],
  ],
  // On the gate side of the coach entry, past the line of lamp posts.
  [
    [-809.5, -530],
    [-800.2, -526],
    [-789, -521.55],
    [-782, -520.1],
    [-773, -520.1],
    [-764, -519.9],
    [-754.8, -520],
    pair(dananGateApproach),
  ],
  [[-809.5, -530], [-810.5, -536.2], [-809, -544.8], pair(dananWestApproach)],
  [
    [-800.2, -526],
    [-797.5, -527],
    [-797, -538],
    [-794, -544],
  ],
  [
    [-789, -521.55],
    [-787, -528.5],
    [-780.5, -535.5],
  ],
  [
    [-782, -520.1],
    [-780.5, -527.5],
  ],
  [pair(dananGateApproach), [-750, -515.5], [-751.2, -512.6], [-746.7, -509.9]],
  // Inside the apron, keep to the clear side of both the tree and rail.
  [
    [-767, -540],
    [-768, -535],
    [-762, -533],
    [-755, -531],
    [-752.3, -529.6],
    [-750, -527.33],
    [-748, -527.95],
  ],
  // A coach can occupy the north side of the tree. Retreat through the gap
  // on its south side before turning back along the interior aisle.
  [
    [-749.85, -530.6],
    [-752.3, -529.6],
  ],
  [
    [-768, -535],
    [-769.3, -536.4],
    pair(dananInsideWaitingPoint),
    [-772, -539],
    pair(dananWaitingPoint),
  ],
  // Short crossings of the coach entry. Each must be checked against live traffic.
  [
    [-768, -535],
    [-768, -533],
    [-767.5, -528.6],
    [-767.5, -522.8],
    [-764, -519.9],
  ],
  [
    [-762, -533],
    [-758.5, -529],
    [-758.5, -523],
    [-754.8, -520],
  ],
  [
    [-752.3, -529.6],
    [-752.3, -527.4],
    [-752.3, -522.75],
    [-754.8, -520],
  ],
  [[-748, -527.95], [-745.8, -527.1], [-745.7, -524], [-748.25, -522.4], pair(dananGateApproach)],
];

export function nearDananBusYard(x: number, z: number) {
  return x >= -817 && x <= -735 && z >= -564 && z <= -518;
}

// Two rails from danan-bus.ts, including the feet on the ground. They
// cross painted stalls, not the walkable sides of the approach.
const railYaw = -0.392;
const railCos = Math.cos(railYaw);
const railSin = Math.sin(railYaw);
export function dananRailBlocks(x: number, z: number, radius: number) {
  if (x < -757 - radius || x > -742 + radius || z < -547 - radius || z > -530 + radius)
    return false;
  const dx = x + 757;
  const dz = z + 542;
  const across = dx * railCos - dz * railSin;
  const along = dx * railSin + dz * railCos;
  const end = Math.max(3.675 - across, across - 12.905, 0);
  const side = Math.max(Math.min(Math.abs(along + 6.43), Math.abs(along - 6.87)) - 0.159, 0);
  return end * end + side * side < radius * radius;
}

// The moving coach approach fans out into two lanes at the west mouth.
// A short crossing can be used when clear; a route along the queue is costly.
const coachLane: Outline = [
  [-814, -536.8],
  [-789.45, -525.71],
  [-773, -524.6],
  [-764, -525.2],
  [-756, -525.2],
  [-748.8, -525.7],
  [-745, -531],
  [-741.3, -545.3],
  [-741.8, -549.5],
  [-756.8, -555.2],
  [-763.8, -556.6],
  [-768.8, -549.7],
  [-774.3, -535.1],
  [-778.8, -523.6],
  [-787.73, -529.51],
  [-814, -541.4],
];

function withinLane(a: Pair, b: Pair, u: Pair, v: Pair, margin: number) {
  const x = b[0] - a[0],
    z = b[1] - a[1];
  const dx = v[0] - u[0],
    dz = v[1] - u[1];
  const determinant = x * dz - z * dx;
  if (determinant) {
    const ox = u[0] - a[0],
      oz = u[1] - a[1];
    const t = (ox * dz - oz * dx) / determinant;
    const s = (ox * z - oz * x) / determinant;
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1) return true;
  }
  return (
    distanceToSegment(a[0], a[1], u, v) < margin ||
    distanceToSegment(b[0], b[1], u, v) < margin ||
    distanceToSegment(u[0], u[1], a, b) < margin ||
    distanceToSegment(v[0], v[1], a, b) < margin
  );
}

export function crossesDananBusYard(from: Point, to: Point) {
  if (
    Math.max(from.x, to.x) < -817 ||
    Math.min(from.x, to.x) > -735 ||
    Math.max(from.z, to.z) < -564 ||
    Math.min(from.z, to.z) > -518
  )
    return false;
  const a = pair(from);
  const b = pair(to);
  for (let i = 1; i < coachLane.length; i++)
    if (withinLane(a, b, coachLane[i - 1]!, coachLane[i]!, 2.4)) return true;
  return false;
}
