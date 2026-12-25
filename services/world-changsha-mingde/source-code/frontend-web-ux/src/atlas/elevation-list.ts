import { artFront } from "../arts-square-plan";
import { beforeStand, laterBend, edition } from "../edition";
// Archived elevations. The primary elevation is the main entry (for the stand, the field
// side). Angles in the local survey frame, measured from positive Z.
import { artsEntry, memorialWall, southGate, track } from "../fixtures";

const east = Math.PI / 2,
  north = Math.PI;
const [[eastX, eastZ], [westX, westZ]] = memorialWall;
export const fronts = new Map<string, number>([
  ["gate", east],
  ["clock", east],
  ["library", 0],
  ["sizhen", north],
  ["chuci", 0],
  ["academicians", -Math.atan2(eastZ - westZ, eastX - westX)],
  ["chengde", east],
  ["dacai", 0],
  ["international", 0],
  ...(beforeStand ? [] : [["podium", east + track[2]] as const]),
  ...(laterBend ? [["track-annex", (-17 * Math.PI) / 180] as const] : []),
  ["gym", north],
  ["arts", artsEntry[2]],
  ["south", southGate[2]],
  ["dining", north],
  ["dorm-north", -east],
  ["dorm-middle", north],
  ["dorm-south", north],
  ["staff", north],
  ["book", east],
  ["north-wing", north],
  ["south-wing", north],
  ["middle-wing", north],
  ["chengde-north-wing", north],
  ["chengde-south-wing", north],
]);

// The archived five-view set for 023 faces the teaching entrance. Keep it
// reproducible, but show the southwest entrance in the current campus.
export function elevationYaw(id: string) {
  return id === "arts" && !edition ? artFront[2] : fronts.get(id);
}
