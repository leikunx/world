import type { Point } from "./game";
import { gatePoint, gates, qunxianSideAxis } from "./gates";

type LocalPoint = [u: number, v: number];
const gate = gates.find((entry) => entry.id === "qunxian")!;

// From the street apron, bend toward the plaza around the flower pots,
// then follow the side opening past the end of the queue barriers.
export { qunxianSideAxis };
const sideOpening: LocalPoint[] = [
  [11, 22],
  [10.48, 20.17],
  [8.67, 14.3],
  [8.66, 12.68],
  [qunxianSideAxis, 7.4],
  [qunxianSideAxis, -11],
];
export const qunxianPassage = sideOpening.map(([u, v]) => gatePoint(gate, u, v));

function approach(point: Point, look: Point) {
  const yaw = Math.atan2(look.x - point.x, point.z - look.z);
  const awayYaw = Math.atan2(point.x - look.x, look.z - point.z);
  return { point, look, yaw, awayYaw };
}
export const qunxianGateApproach = {
  street: approach(qunxianPassage[0]!, qunxianPassage[2]!),
  inside: approach(qunxianPassage.at(-1)!, qunxianPassage.at(-2)!),
};
