import { offset, track } from "./fixtures";
import { deckTop, fieldCoords, gateV, gym, stairOuter, terraceOuter } from "./field-plan";
import { line, pathWidth, type Point } from "./site";

export const gymWalkWay = "470178227";

const [roadX, roadZ] = line(Number(gymWalkWay))[0]!;
const east = roadX - pathWidth("residential") / 2 + 0.12;
const cheek = gym.x + gym.half + gym.cheek;
const north = 3.07;
const south = gym.start + 0.008;
const centre = (north + south) / 2;
const width = south - north;
const grade = 0.095;
const approachTop = deckTop - 0.002;
const rampEast = -54.52;
const rampWest = -56.12;
const bend = -56.7;

// The aerial views show a continuous court-side edge, with more room at
// the road mouth. Close against the stair toe once past its east cheek.
export const gymEastPaving = {
  x: (east + cheek) / 2,
  z: (north + roadZ + 0.82) / 2,
  length: east - cheek,
  width: roadZ + 0.82 - north,
  top: grade,
};

// 263978c919b3 and 9d549851724e show paving between the west road and
// the red-edged court at the gym turn. Keep the slab under the court,
// asphalt and crosswalk edges so their existing profiles stay visible.
const courtApproachWest = line(470178155)[4]![0] - 0.15;
const courtApproachEast = east + 1;
const courtApproachNorth = -29;
const courtApproachSouth = north + 0.03;
export const gymCourtApproach = {
  x: (courtApproachWest + courtApproachEast) / 2,
  z: (courtApproachNorth + courtApproachSouth) / 2,
  length: courtApproachEast - courtApproachWest,
  width: courtApproachSouth - courtApproachNorth,
  top: 0.063,
};

export const gymNorthWalk = [
  [east, centre],
  [bend, centre],
  offset(track, stairOuter - 0.35, gateV),
] as const satisfies readonly Point[];

export const gymPavingDepth = 0.1;

function straight(left: number, right: number, leftTop: number, rightTop = leftTop) {
  const roll = Math.atan2(rightTop - leftTop, right - left);
  return {
    x: (left + right) / 2,
    z: centre,
    length: Math.hypot(right - left, rightTop - leftTop),
    width,
    top: (leftTop + rightTop) / 2,
    angle: 0,
    roll,
  };
}

const [landingX, landingZ] = gymNorthWalk[2];
export const gymStairPaving = [
  straight(rampEast, cheek, grade),
  straight(rampWest, rampEast, approachTop, grade),
  // Extend the straight edge through the inside of the turn. The lower
  // adjoining section avoids coincident faces at the shared corner.
  straight(bend - width / 2, rampWest, approachTop),
  {
    x: (bend + landingX) / 2,
    z: (centre + landingZ) / 2,
    length: Math.hypot(landingX - bend, landingZ - centre),
    width,
    top: approachTop - 0.002,
    angle: -Math.atan2(landingZ - centre, landingX - bend),
    roll: 0,
  },
] as const;

// The surrounding terrace keeps its existing support and saves. Only the
// shallow grade change in the new paving needs its own walking surface.
function rampHeight(x: number) {
  return grade + ((rampEast - x) / (rampEast - rampWest)) * (approachTop - grade);
}

export function gymWalkSurface(x: number, z: number) {
  if (x < rampWest || x > rampEast || z < north || z > south) return;
  return rampHeight(x);
}

export function gymWalkBootRegion(
  west: number,
  east: number,
  front: number,
  back: number,
  streetLevel: number,
) {
  // At gym.start the gym's first physical tread has priority over the paving.
  if (west < rampWest || front < north || back >= gym.start) return;
  if (east <= rampEast) return { maximum: rampHeight(west), height: rampHeight };
  // East of the ramp the footprint is also east of the rotated field
  // terrace. The west approach, where the terrace can win, uses groundSurface.
  if (fieldCoords(rampEast, front)[0] <= terraceOuter) return;
  if (west > rampEast) return streetLevel;
  return {
    maximum: Math.max(rampHeight(west), streetLevel),
    height: (x: number) => (x <= rampEast ? rampHeight(x) : streetLevel),
  };
}
