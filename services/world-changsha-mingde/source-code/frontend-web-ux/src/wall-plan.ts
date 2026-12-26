// Y13-05 records the silhouettes, not the count or the order of the people.
// Retain the surveyed run and the 18 anonymous studies from the earlier design.
import { bridge, memorialWall } from "./fixtures";
import { originalPlan } from "./edition";

const [[eastX, eastZ], [westX, westZ]] = memorialWall;
export const wallLength = Math.hypot(eastX - westX, eastZ - westZ);
export const wallBays = 18;
export const bay = (wallLength - 3.46) / wallBays;
export const panelWidth = 1.225;
export const wallMargin = 0.21;
export const bustScale = originalPlan ? 1 : 0.83;
export const bustLift = originalPlan ? 0 : 0.54;
export const plaqueBottom = 0.49;
export const plaqueHeight = 0.304;

// The road and the stone edge run straight past the oblique wall, between
// the covered-walk junction and the pavilion turn. Heights are estimates.
export const wallRoad = {
  west: 71.5,
  east: 103.5,
  north: bridge.z - 1.96,
  south: bridge.z + 1.96,
  top: 0.104,
  curbWidth: 0.18,
  curbTop: 0.247,
  walkNorth: -105.95,
  walkTop: 0.226,
};

// 光26 and the northern aerial show the same straight edges on both sides
// of the gallery. The west end reaches the sports-side lane verge. The
// pavement meets the bridge approach at the east end without a cross strip.
export const wallCrossing = {
  west: 0.33,
  east: wallRoad.west,
  north: wallRoad.north,
  south: wallRoad.south,
};
export const wallBridgeApproach = {
  west: wallRoad.east,
  east: bridge.start,
  north: wallRoad.north,
  south: wallRoad.south,
};

export const wallPortal = {
  north: wallRoad.north - 0.73,
  south: wallRoad.south + 0.73,
  width: 0.78,
  beamBottom: 4.26,
  beamTop: 5.24,
};

// The gallery floor meets the drive at a low curb. At the two longitudinal
// junctions the raised edge stops short of the adjoining pavement.
export const wallCrossingRamp = { west: 66.715, east: 70.885 };
export const wallOuterCurb = {
  west: wallCrossing.west + 0.8,
  east: wallBridgeApproach.east - 0.58,
  top: 0.218,
  rampTop: 0.146,
};

export function wallRoadSurface(x: number, z: number) {
  const { west, east, north, south, top, curbWidth, curbTop, walkNorth, walkTop } = wallRoad;
  if (x < wallCrossing.west || x > wallBridgeApproach.east) return;
  if (z >= north && z <= south) return top;
  if (x >= west && x <= east && z < north && z >= walkNorth)
    return z >= north - curbWidth ? curbTop : walkTop;
  return wallOuterCurbSurface(x, z);
}

export function wallOuterCurbSurface(x: number, z: number) {
  if (x < wallOuterCurb.west || x > wallOuterCurb.east) return;
  const { north, south, west, east, curbWidth } = wallRoad;
  if (x >= west && x <= east && z < north) return;
  const ramp = x >= wallCrossingRamp.west && x <= wallCrossingRamp.east;
  if ((z < north && z >= north - curbWidth) || (z > south && z <= south + curbWidth))
    return ramp ? wallOuterCurb.rampTop : wallOuterCurb.top;
}
