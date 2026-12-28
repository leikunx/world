import { revisedGround } from "./edition";
import { arbor, bridge } from "./fixtures";
import { plinthRadius, railOffset } from "./lake-plan";
import { chengdeEntry as entry, chengdeTerrace as terrace, eastLanding } from "./school-plan";
import { findPlace, type Place } from "./site";

// The library's map pin is closer than the lake pin at the west end of
// the bridge. Use the walkable bays for the HUD and keep one stamp.
export const lakeStation = findPlace("lake")!;
function mark(id: string, name: string, x: number, z: number, heading: number, pitch = 0): Place {
  return { ...lakeStation, id, name, x, z, pin: [x, 1, z], heading, pitch };
}
const crossing = mark("lake-bridge", "太白桥", bridge.start, bridge.z, -90, 3);
const doorway = mark("lake-door", "楚辞亭", ...arbor, 0, 8);
const pavilion = mark("lake-pavilion", "楚辞亭", ...arbor, 45);
const steps = mark(
  "chengde-steps",
  "成德楼石阶",
  (entry.west + entry.divider) / 2,
  entry.summit,
  0,
  -8,
);
const ramp = mark(
  "chengde-ramp",
  "成德楼坡道",
  (entry.divider + entry.east) / 2,
  entry.summit,
  0,
  -6,
);
const landing = mark("chengde-apron", "成德楼平台", entry.divider, eastLanding.south, 0);
export function lakeLocation(x: number, z: number) {
  if (z > bridge.z + railOffset || z < eastLanding.south || x < arbor[0] - plinthRadius) return;
  // Leave the original lake viewpoint and the view back to the east bank intact.
  if (Math.abs(z - bridge.z) <= railOffset && x >= bridge.start && x < lakeStation.x - 2)
    return crossing;
  if (revisedGround && x >= entry.west && z > entry.upperFoot && z <= entry.foot + 1) {
    if (x <= terrace.stairsEast) return z > terrace.stairsNorth ? steps : landing;
    if (x <= terrace.sideEast && z <= terrace.stairsNorth) return ramp;
  }
  if (x >= entry.west && x <= entry.east && z <= entry.foot + 1) {
    if (z < entry.summit) return landing;
    return x < entry.divider ? steps : ramp;
  }
  if (Math.abs(x - arbor[0]) <= plinthRadius && z >= entry.foot)
    return z > arbor[1] + 1 ? doorway : pavilion;
}
