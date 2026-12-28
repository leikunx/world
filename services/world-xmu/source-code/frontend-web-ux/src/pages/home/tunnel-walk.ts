import type { Point } from "./game";
import { boreLength, borePoint, boreStation } from "./mural-space";
import { inPassage } from "./relief";
import { furongWaterBench, furongWaterRestBlocked } from "./tunnel-bench-plan";
import type { WalkPoint } from "./walking-exit";

export type WalkSurfacePoint = WalkPoint & { surface?: "ground" | "bore" };
type BoreWalkPoint = WalkSurfacePoint & { surface: "bore" };

export function isBoreWalkPoint(point: number | WalkSurfacePoint): point is BoreWalkPoint {
  return typeof point !== "number" && point.surface === "bore";
}

export function boreDestinationClear({ x, z }: Point) {
  return inPassage(x, z, -0.5) && !furongWaterRestBlocked(x, z, 0.45);
}

export function walkWithinBore(from: Point, to: BoreWalkPoint): BoreWalkPoint[] {
  const start = boreStation(from.x, from.z);
  const end = boreStation(to.x, to.z);
  const { station, width } = furongWaterBench;
  const clearance = width / 2 + 0.5;
  if (Math.max(start, end) < station - clearance || Math.min(start, end) > station + clearance)
    return [to];

  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (furongWaterRestBlocked(from.x + dx * t, from.z + dz * t, 0.45)) {
      // A visitor who approached the west bench can move toward the open
      // centre of the bore before continuing along its length.
      const [x, , z] = borePoint(Math.max(0.5, Math.min(boreLength - 0.5, start)), 0, 0);
      return [{ x, z, surface: "bore" }, to];
    }
  }
  return [to];
}
