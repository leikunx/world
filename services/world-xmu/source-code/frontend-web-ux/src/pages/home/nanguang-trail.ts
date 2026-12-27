import type { Place } from "./campus-index";
import type { Point } from "./game";
import { distanceToSegment, map, type Pair } from "./geography";
import { groveName } from "./nanguang-plan";

const [, stairWidth, , stair] = map.roads.find(([id]) => id === 301007738)!;
const upper = stair[0]!;
const bend = stair[1]!;
const lower = stair[2]!;
const lowerPath = map.roads.find(([id]) => id === 152570627)![3];
const branch = lowerPath.findIndex(([x, z]) => Math.hypot(x - lower[0], z - lower[1]) < 1);
const lowerJunction = lowerPath[branch]!;
const lowerWest = lowerPath[branch - 1]!;
const lowerEast = lowerPath[branch + 1]!;
const grove = { name: groveName, en: "Nanguang Grove" };
const footArea = { name: `${groveName} · 坡脚`, en: "Nanguang Grove · Foot of Steps" };
const bendArea = { name: `${groveName} · 转弯处`, en: "Nanguang Grove · Bend" };
const topArea = { name: `${groveName} · 坡顶`, en: "Nanguang Grove · Top of Steps" };

// Stand on the lower branch and the stair side of the upper junction.
// Both points use the existing paving and face their own flight.
const foot: Pair = [-611.78, -60.9];
const top: Pair = [-585.85, 0.85];
const origin = { label: "OSM", url: "https://www.openstreetmap.org/way/301007738" };
const meetingPlace = {
  kind: "校园风光",
  look: bend,
  noStamp: true,
  origin,
};
export const nanguangTrailPlaces: Place[] = [
  {
    ...meetingPlace,
    key: "nanguang-trail-foot",
    name: footArea.name,
    x: foot[0],
    z: foot[1],
    walk: foot,
    aliases: ["南光石阶坡脚", "南光石阶下口", "南光林间石阶坡脚会合点"],
    access: { label: "坡脚会合点", hint: "在红楼背后的铺面分路口会合。沿石阶上行到转弯处。" },
  },
  {
    ...meetingPlace,
    key: "nanguang-trail-top",
    name: topArea.name,
    x: top[0],
    z: top[1],
    walk: top,
    aliases: ["南光石阶坡顶", "南光石阶上口", "南光林间石阶坡顶会合点"],
    access: { label: "坡顶会合点", hint: "在上方路口的阶侧铺面会合。沿石阶下行到转弯处。" },
  },
];

function onTrail(x: number, z: number, margin: number) {
  const limit = stairWidth / 2 + margin;
  return (
    distanceToSegment(x, z, lower, bend) <= limit || distanceToSegment(x, z, bend, upper) <= limit
  );
}

export function nanguangTrailArea(x: number, z: number) {
  if (x < lower[0] - 8 || x > upper[0] + 5 || z < lower[1] - 2 || z > upper[1] + 5) return;
  const onSteps = onTrail(x, z, 0.5);
  const footGap = Math.hypot(x - lower[0], z - lower[1]);
  if (
    (onSteps && footGap <= 4) ||
    (footGap <= 7 &&
      (distanceToSegment(x, z, lowerWest, lowerJunction) <= 1.3 ||
        distanceToSegment(x, z, lowerJunction, lowerEast) <= 1.3))
  )
    return footArea;

  const topGap = Math.hypot(x - upper[0], z - upper[1]);
  if (topGap <= 4 || (onSteps && topGap <= 8)) return topArea;
  if (!onSteps) return;
  return Math.hypot(x - bend[0], z - bend[1]) <= 2.4 ? bendArea : grove;
}

// Keep look-ahead from pulling a guided walk onto the grass between flights.
// Ordinary movement and approaches from off the steps keep their existing clearance.
export function skipsNanguangStairBend(from: Point, to: Point) {
  const [x, z] = bend;
  if ((from.z - z) * (to.z - z) >= 0) return false;
  if (!onTrail(from.x, from.z, 0.45) || !onTrail(to.x, to.z, 0.45)) return false;
  const crossing = from.x + ((to.x - from.x) * (z - from.z)) / (to.z - from.z);
  return Math.abs(crossing - x) > stairWidth / 4;
}
