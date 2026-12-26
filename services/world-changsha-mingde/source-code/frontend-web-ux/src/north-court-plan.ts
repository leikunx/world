import { laterBend } from "./edition";
import { gallery } from "./gallery-plan";
import { yards } from "./plantings";
import { schools } from "./school-plan";

const northWing = schools.find(({ name }) => name === "乐诚堂北翼")!;
const court = yards[0]!;

// ad330a4c531a and 76f289611266 show the paved area outside the north
// gallery and the cross aisle west of the central bed. The apron meets
// the existing gallery tread and courtyard paving at their edges.
export const northCourtApproach = {
  west: 21.9,
  east: 27.3,
  north: northWing.rear + gallery.step,
  courtEdge: court - 11,
  south: court - 2,
  top: 0.114,
};

export function crossesNorthCourt(z: number, side: number) {
  return laterBend && z === court && side === -1;
}

export function courtyardBenches(z: number, side: number) {
  return crossesNorthCourt(z, side) ? [14, 44] : [14, 25, 44];
}

export function northCourtPavingAt(x: number, z: number) {
  const { west, east, north, south, top } = northCourtApproach;
  if (laterBend && x >= west && x <= east && z >= north && z <= south) return top;
}
