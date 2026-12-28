import type { Point } from "./game";
import { distanceToSegment, type Outline, type Pair } from "./geography";
import { slopeAlong } from "./relief";
import { residenceArrival } from "./residence-arrivals";

function arrival(key: string) {
  const { walk, look } = residenceArrival(key)!;
  return { walk: [walk[0]!, walk[1]!] satisfies Pair, look };
}

const furongEight = arrival("b389931");
const furongNine = arrival("b389938");
const furongEleven = arrival("b389942");
const shijingOne = arrival("b389997");
const shijingTwo = arrival("b389999");
const shijingThree = arrival("b390001");
const shijingFourFive = arrival("b390004");
const shijingSix = arrival("b390006");
const shijingSeven = arrival("b390008");

const eastRoad: Pair = [-217.35, -108.62];
const outsideOpening: Pair = [-206, -78.5];
const insideOpening: Pair = [-207, -73.2];
const furongFork: Pair = [-223, -68];
const westCourt: Pair = [-229, -25];
const eastCourt: Pair = [-151, -38];
const eastTurn: Pair = [-127.5, 10.5];
const southeastFork: Pair = [-127.5, -1.5];
const furongNineFront: Pair = [-228, -40.5];

type Path = { width: number; line: Outline };

// These modeled pedestrian connections use open ground between the existing
// residence fronts and walls. The approach from Furong East Road uses the
// north fence opening east of Furong 11. The stair gate farther west stays closed.
export const residencePaths: Path[] = [
  {
    width: 2.2,
    line: [
      eastRoad,
      [-205.5, -85.5],
      [-205.5, -81],
      outsideOpening,
      insideOpening,
      furongFork,
      furongEight.walk,
    ],
  },
  { width: 2, line: [outsideOpening, furongEleven.walk] },
  {
    width: 1.8,
    line: [
      furongFork,
      [-238.5, -55.5],
      [-240, -51],
      [-240, -42],
      [-237, -43.5],
      [-237, -42],
      [-235.5, -42],
      [-235.5, -40.5],
      furongNineFront,
      [-208.5, -40.5],
      furongNine.walk,
    ],
  },
  { width: 2.2, line: [furongNine.walk, shijingOne.walk] },
  { width: 2.2, line: [shijingOne.walk, westCourt, shijingTwo.walk, shijingThree.walk, eastCourt] },
  { width: 2, line: [furongNineFront, westCourt] },
  {
    width: 1.8,
    line: [
      shijingSeven.walk,
      [-150, -55.5],
      [-150, -54],
      [-147, -55.5],
      [-147, -49.5],
      [-150.7, -42],
      eastCourt,
    ],
  },
  {
    width: 1.75,
    line: [
      eastCourt,
      [-144, -36],
      [-132, -34.5],
      [-127.5, -19.5],
      southeastFork,
      eastTurn,
      shijingSix.walk,
    ],
  },
  {
    width: 2,
    line: [
      westCourt,
      [-229.5, -22.5],
      [-228, -22.5],
      [-228, -4.5],
      [-207, -4.5],
      [-189.8, -1.65],
      shijingFourFive.walk,
    ],
  },
  {
    width: 1.75,
    line: [southeastFork, [-130, -3.7], [-133.5, -4.5], shijingFourFive.walk],
  },
];

// The ground approaches end at the existing steps. Directory guidance stops
// outside each stair, leaving space to face the door and climb it by hand.
export const residenceDoorPaths: Path[] = [
  furongEight,
  furongNine,
  furongEleven,
  shijingOne,
  shijingTwo,
  shijingThree,
  shijingFourFive,
  shijingSix,
  shijingSeven,
].map(({ walk: [x, z], look }) => {
  const [dx, dz] = [look[0]! - x, look[1]! - z];
  const scale = 4 / Math.hypot(dx, dz);
  return {
    width: 2,
    line: [
      [x, z],
      [x + scale * dx, z + scale * dz],
    ],
  };
});

const edges = [...residencePaths, ...residenceDoorPaths].flatMap(({ width, line }) =>
  line.slice(1).map((b, i) => ({
    a: line[i]!,
    b,
    radius: width / 2,
    xmin: Math.min(line[i]![0], b[0]) - width / 2,
    xmax: Math.max(line[i]![0], b[0]) + width / 2,
    zmin: Math.min(line[i]![1], b[1]) - width / 2,
    zmax: Math.max(line[i]![1], b[1]) + width / 2,
  })),
);

function pavingOffset({ x, z }: Point, reach: number) {
  if (x < -277 - reach || x > -125 + reach || z < -114 - reach || z > 27 + reach) return Infinity;
  let offset = Infinity;
  for (const { a, b, radius, xmin, xmax, zmin, zmax } of edges) {
    if (x < xmin - reach || x > xmax + reach || z < zmin - reach || z > zmax + reach) continue;
    offset = Math.min(offset, distanceToSegment(x, z, a, b) - radius);
  }
  return offset;
}

export function onResidencePaving(p: Point, margin = 0) {
  return pavingOffset(p, Math.max(margin, 0)) <= margin;
}

const joinReach = 4;

export function nearResidencePaving(p: Point) {
  return onResidencePaving(p, joinReach);
}

export function keepsResidencePaving(from: Point, to: Point) {
  if (!onResidencePaving(to)) return true;
  const startOffset = pavingOffset(from, joinReach);
  if (startOffset > joinReach) return true;
  // Players may begin on the grass or by a neighboring facade. Allow a
  // short join proportional to that gap, then stay on the paved walk.
  const join = startOffset > -0.1 ? (startOffset + 0.1) * 1.65 + 1.1 : 0;
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.001) return true;
  const samples = Math.ceil(length / 0.4);
  const heading = Math.atan2(dx, -dz);
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const x = from.x + dx * t,
      z = from.z + dz * t;
    if (
      (i > 0 && i < samples && length * t > join && !onResidencePaving({ x, z }, -0.23)) ||
      ((join === 0 || length * t > join + 0.45) && Math.abs(slopeAlong(x, z, heading)) > 0.27)
    )
      return false;
  }
  return true;
}
