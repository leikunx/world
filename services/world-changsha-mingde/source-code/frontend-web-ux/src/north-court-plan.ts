import { revisedGround, laterBend } from "./edition";
import { gallery } from "./gallery-plan";
import { northGarden, type Point } from "./site";
import { schools } from "./school-plan";

const northWing = schools.find(({ name }) => name === "乐诚堂北翼")!;
export const northCourtZ = -53.9;

// ad330a4c531a and 76f289611266 show the paved area outside the north
// gallery and the cross aisle west of the central bed. The apron meets
// the existing gallery tread and courtyard paving at their edges.
export const northCourtApproach = {
  west: 21.9,
  east: 27.3,
  north: northWing.rear + gallery.step,
  courtEdge: northCourtZ - 11,
  south: northCourtZ - 2,
  top: 0.114,
};

export function crossesNorthCourt(z: number, side: number) {
  return laterBend && z === northCourtZ && side === -1;
}

export function courtyardBenches(z: number, side: number, beforeArcade = false) {
  return !beforeArcade && crossesNorthCourt(z, side) ? [14, 44] : [14, 25, 44];
}

export function previousNorthCourtPavingAt(x: number, z: number) {
  const { west, east, north, south, top } = northCourtApproach;
  if (laterBend && x >= west && x <= east && z >= north && z <= south) return top;
}

type Bounds = { west: number; east: number; north: number; south: number };
type Plot = Bounds & { height: number };

// MD-XZ-1. Independent affine fits of ad330a4c531a and 220e037cd47f
// place the central bed north of the west bed. The south edge of the
// latter and the eastern tree borders are partly occluded.
export const northCourtBeds: readonly Plot[] = [
  { west: 10, east: 28, north: -58, south: -42, height: 0.49 },
  { west: 31.5, east: 48, north: -64, south: -48, height: 0.49 },
];
const northCourtBorders: readonly Plot[] = [
  // Leave the north connector landing and its lateral walk clear. The
  // exact edge against the building is obscured in both aerial views.
  { west: 51.2, east: 59, north: -64.8, south: -53, height: 0.49 },
  { west: 51.2, east: 59, north: -48, south: -42.9, height: 0.49 },
];
export const northCourtPlanting = [...northCourtBeds, ...northCourtBorders];
// The aerial edge fits X 67–70.5 and Z −54.7 to −51.5 at the pier end.
// Use the northern part of this range to keep the east-west portico
// and the covered trip to the canteen clear of the planting strip.
export const northCourtEastEdge = { west: 59, east: 68, north: -56.9, south: -54.6 };
const pierClearance = [
  { west: 64.05, east: 64.99 },
  { west: 66.66, east: 67.64 },
];
const pierSouth = -56.16;
export const northCourtEastBed: readonly Plot[] = [
  { ...northCourtEastEdge, north: pierSouth, height: 0.49 },
  ...[...pierClearance.map(({ west }) => west), northCourtEastEdge.east].map((east, i) => ({
    west: i === 0 ? northCourtEastEdge.west : pierClearance[i - 1]!.east,
    east,
    north: northCourtEastEdge.north,
    south: pierSouth,
    height: 0.49,
  })),
];
export const northCourtTop = northCourtApproach.top;
export const northCourtSoil = 0.265;
export const northCourtBounds: Bounds = {
  west: 1,
  east: 69,
  north: northCourtApproach.north,
  south: schools.find(({ name }) => name === "乐诚堂中翼")!.face - gallery.step,
};
// The approach meets the existing west road at its eastern edge. The
// observed western stair elevations are not available in this model.
const westMouth: Bounds = { west: -1.1, east: 1, north: -67.55, south: -65 };
export function inCourtBounds(x: number, z: number, bounds: Bounds, inset = 0) {
  return (
    x >= bounds.west + inset &&
    x <= bounds.east - inset &&
    z >= bounds.north + inset &&
    z <= bounds.south - inset
  );
}

function pavingAround(ground: Bounds, planting: readonly Bounds[]): Bounds[] {
  const rows = [
    ...new Set([
      ground.north,
      ground.south,
      ...planting.flatMap(({ north, south }) => [north, south]),
    ]),
  ].sort((a, b) => a - b);
  return rows.slice(1).flatMap((south, i) => {
    const north = rows[i]!;
    const reserved = planting
      .filter((plot) => plot.north <= north && plot.south >= south)
      .sort((a, b) => a.west - b.west);
    return [...reserved.map(({ west }) => west), ground.east].flatMap((east, j) => {
      const west = j === 0 ? ground.west : reserved[j - 1]!.east;
      return east > west ? [{ west, east, north, south }] : [];
    });
  });
}

export const northCourtPaving: readonly Bounds[] = [
  westMouth,
  ...pavingAround(northCourtBounds, northCourtPlanting).flatMap((slab) => {
    const cuts = northCourtEastBed
      .map(({ west, east, north, south }) => ({
        west: Math.max(west, slab.west),
        east: Math.min(east, slab.east),
        north: Math.max(north, slab.north),
        south: Math.min(south, slab.south),
      }))
      .filter(({ west, east, north, south }) => west < east && north < south);
    return cuts.length ? pavingAround(slab, cuts) : [slab];
  }),
];
export function northCourtPavingAt(x: number, z: number) {
  if (revisedGround && (inCourtBounds(x, z, northCourtBounds) || inCourtBounds(x, z, westMouth)))
    return northCourtTop;
}

// Player guide from the ground-floor arcade to the road on the west.
export const northCourtGuidePoints: readonly Point[] = [
  [23, -71],
  [23, -67.1],
  northGarden,
  [8, -66],
  [-4.75, -66],
];
