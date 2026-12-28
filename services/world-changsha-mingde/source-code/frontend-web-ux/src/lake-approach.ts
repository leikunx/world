import { revisedGround } from "./edition";
import { arbor, offset } from "./fixtures";
import { chengSouth, chengdeEntryPlan, chengdeTerrace } from "./school-plan";
import type { Point } from "./site";

export const chengdeGalleryLane = chengSouth.face + 1.25;
const pavilionExit = offset([...arbor, (3 * Math.PI) / 4], 0, 4.5);

// From the pavilion, use the lake-side edge to reach the cross slope around
// the lower steps, then turn into the ramp between the two upper rails.
export function chengdeApproach(ramp: boolean, current = revisedGround): Point[] {
  const { foot, landing, west, east, divider } = chengdeEntryPlan(current);
  const x = (divider + (ramp ? east : west)) / 2;
  const south = foot + 0.68;
  const mid = chengdeTerrace.stairsNorth - 1.75;
  const side = chengdeTerrace.sideEast - 0.45;
  const approach: Point[] = current
    ? ramp
      ? [pavilionExit, [side, south], [side, mid], [x, mid]]
      : [
          [arbor[0], south],
          [arbor[0], mid],
          [x, mid],
        ]
    : [pavilionExit, [110.2, south], [x, south]];
  return [...approach, [x, landing], [x, chengdeGalleryLane]];
}
