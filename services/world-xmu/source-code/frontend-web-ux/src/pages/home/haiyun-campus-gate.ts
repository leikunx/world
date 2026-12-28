import type { Place } from "./campus-index";
import { teachingGate } from "./east-plan";
import type { Point, WalkTarget } from "./game";
import { gatePoint } from "./gates";
import { transitNetwork } from "./transit-path";
import { waitingPoint } from "./transit-platform";

const gateKey = "b392913";
const stationKey = "p389913";
const gateHint = "岗亭旁人行通道";
const gateAccess = {
  label: gateHint,
  hint: "在红砖岗亭外的铺地会合，沿旁边的开口步行进门，可见分流台阶。",
};

export const haiyunCampusGate = {
  ...gatePoint(teachingGate, 1.75, 5.6),
  key: gateKey,
  name: "海韵园校门",
  entrance: gatePoint(teachingGate, 2.4, -3),
  pitch: -0.07,
  surface: "ground",
  arrivalHint: gateHint,
} satisfies WalkTarget;

export function haiyunCampusGateTarget(key: string) {
  if (key === gateKey) return haiyunCampusGate;
}

export function haiyunCampusGateAddress(place: Place): Place | undefined {
  if (place.key !== gateKey) return;
  const { x, z, entrance, pitch } = haiyunCampusGate;
  return {
    ...place,
    walk: [x, z],
    look: [entrance.x, entrance.z],
    pitch,
    aliases: [
      ...new Set([...(place.aliases ?? []), "142", "海韵园东侧主门", "海韵园正门", "海韵园大门"]),
    ],
    access: gateAccess,
    view: "?gate=haiyun",
    related: { key: stationKey, label: "查看曾厝垵西路站" },
  };
}

const cos = Math.cos(teachingGate.yaw);
const sin = Math.sin(teachingGate.yaw);
function gateLocal({ x, z }: Point) {
  const dx = x - teachingGate.x;
  const dz = z - teachingGate.z;
  return { u: dx * cos - dz * sin, v: dx * sin + dz * cos };
}

export const haiyunCampusCrossing = {
  campus: gatePoint(teachingGate, 0, 11),
  station: gatePoint(teachingGate, 0, 23),
};

// Follow the painted crossing between its two aprons. A short direct route
// from the station otherwise crosses the road well north of the stripes.
export function haiyunCampusCrossingPath(
  from: Point,
  to: Point & { key?: string },
  clear: (a: Point, b: Point, starting: boolean) => boolean,
): Point[] | null | undefined {
  const { u, v } = gateLocal(from);
  if (Math.abs(u) > 26 || v < -14 || v > 34) return;

  let path: Point[];
  if (to.key === gateKey && v >= 19.5)
    path = [haiyunCampusCrossing.station, haiyunCampusCrossing.campus, to];
  else if (to.key === stationKey && v <= 11.5)
    path = [haiyunCampusCrossing.campus, haiyunCampusCrossing.station, to];
  else return;

  const legs: Point[] = [];
  let previous = from;
  for (const [index, point] of path.entries()) {
    if (index === 0 && point.x === from.x && point.z === from.z) continue;
    const starting = previous === from;
    if (!clear(previous, point, starting)) {
      const leavingShelter = starting && point === haiyunCampusCrossing.station;
      const reachingShelter = previous === haiyunCampusCrossing.station && to.key === stationKey;
      if (!leavingShelter && !reachingShelter) return null;
      // Follow the open face of the shelter before turning onto the crosswalk.
      const southEnd = waitingPoint(transitNetwork().stops.get("zeng")!, -1).point;
      if (!clear(previous, southEnd, starting) || !clear(southEnd, point, false)) return null;
      legs.push(southEnd);
    }
    legs.push(point);
    previous = point;
  }
  return legs;
}

// A route look-ahead may shorten a turn but must still use the striped part
// of the road, including room for the player's collision capsule.
export function cutsHaiyunCampusCrossing(from: Point, to: Point) {
  const a = gateLocal(from);
  const b = gateLocal(to);
  for (const v of [13, 16.2, 19]) {
    if (a.v < v === b.v < v) continue;
    const u = Math.abs(a.u + ((v - a.v) / (b.v - a.v)) * (b.u - a.u));
    if (u > 2.2 && u <= 26) return true;
  }
  return false;
}
