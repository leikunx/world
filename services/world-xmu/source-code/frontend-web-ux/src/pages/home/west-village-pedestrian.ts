import type { Point } from "./game";
import { distanceToSegment, map, type Outline, type Pair } from "./geography";
import { qunxianPassage } from "./qunxian-passage";
import { transitNetwork } from "./transit-path";
import { waitingPoint } from "./transit-platform";

const pair = ({ x, z }: Point): Pair => [x, z];

// Use the platform's front edge beside the tactile strip and face the
// timetable on the back panel. The stop still serves the same coach routes.
const kerb = transitNetwork().stops.get("westBack")!;
export const westVillageStopApproach = waitingPoint(kerb);
const { point } = westVillageStopApproach;

const gateRoad: [Pair, Pair] = [pair(qunxianPassage[2]!), [-1177.5, -325.5]];
const northboundRoad: [Pair, Pair] = [
  [-1151.9, -535.5],
  [-1168, -537],
];
const sideRoad: [Pair, Pair] = [
  [-1166.2, -543.5],
  [-1166.2, -552],
];
const hillRoad: [Pair, Pair] = [
  [-1343, -642.1],
  [-1340, -667.6],
];
export const westVillageCrossings = [gateRoad, northboundRoad, sideRoad, hillRoad];

export const westVillagePedestrianPaths: readonly Outline[] = [
  // Keep to the campus-side verge until the open front of the shelter.
  [...gateRoad, [-1172.7, -348.8], [-1166, -409], [-1161.2, -452.6], [-1158.65, -476], pair(point)],
  // Cross before the north junction, skirt its west side, then follow
  // the verge to the crossing beside the existing hillside footpath.
  [
    pair(point),
    [-1158, -483.5],
    [-1157, -494],
    [-1154.7, -510],
    ...northboundRoad,
    ...sideRoad,
    [-1162.6, -578],
    [-1160.75, -608],
    [-1163, -618],
    [-1167.3, -625.5],
    [-1175, -629.5],
    [-1183.5, -630.1],
    [-1237, -631.4],
    [-1302.1, -632.5],
    ...hillRoad,
    [-1349.1, -669.9],
    [-1408.7, -716.8],
    [-1406.8, -725],
    [-1419.2, -731],
    [-1438.08, -767.33],
  ],
];

function legs(path: Outline) {
  return path.slice(1).map((b, i) => [path[i]!, b] as const);
}

const paths = westVillagePedestrianPaths.flatMap(legs);
// Check the published carriageway widths, including both halves of the
// divided road and the side streets that meet the walking line.
const roadIds = new Set([
  151338205, 151338223, 183695165, 183695166, 404449644, 436816941, 437444555, 472081158, 551716656,
  551716657, 551716658,
]);
const roads = map.roads
  .filter(([id]) => roadIds.has(id))
  .flatMap(([, width, , path]) =>
    legs(path).map(([a, b]) => {
      const margin = width / 2 + 0.34;
      return {
        a,
        b,
        margin,
        west: Math.min(a[0], b[0]) - margin,
        east: Math.max(a[0], b[0]) + margin,
        north: Math.min(a[1], b[1]) - margin,
        south: Math.max(a[1], b[1]) + margin,
      };
    }),
  );

function onRoad(x: number, z: number) {
  return (
    roads.some(
      (r) =>
        x >= r.west &&
        x <= r.east &&
        z >= r.north &&
        z <= r.south &&
        distanceToSegment(x, z, r.a, r.b) <= r.margin,
    ) && paths.some(([a, b]) => distanceToSegment(x, z, a, b) < 22)
  );
}

function roadUse(from: Point, to: Point, checkCrossing = false) {
  if (
    Math.max(from.x, to.x) < -1475 ||
    Math.min(from.x, to.x) > -1136 ||
    Math.max(from.z, to.z) < -771 ||
    Math.min(from.z, to.z) > -308
  )
    return { metres: 0, crossing: false };
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  if (!length) return { metres: 0, crossing: false };
  const samples = Math.ceil(length / 1.25);
  let exposed = 0;
  let crossing: (typeof westVillageCrossings)[number] | undefined;
  for (let i = 0; i < samples; i++) {
    const t = (i + 0.5) / samples;
    const x = from.x + t * (to.x - from.x);
    const z = from.z + t * (to.z - from.z);
    // The gate apron and courtyard are already handled by the gate path.
    if (z > -308 || !onRoad(x, z)) continue;
    if (checkCrossing) {
      if (!exposed)
        crossing = westVillageCrossings.find(([a, b]) => distanceToSegment(x, z, a, b) < 1.15);
      else if (crossing && distanceToSegment(x, z, ...crossing) >= 1.15) crossing = undefined;
    }
    exposed++;
  }
  return { metres: (length * exposed) / samples, crossing: !!crossing };
}

export function westVillageRoadExposure(from: Point, to: Point) {
  return roadUse(from, to).metres;
}

export function westVillageCrossingAhead(from: Point, to: Point) {
  return roadUse(from, to, true).crossing;
}
