import { revisedGround } from "./edition";
import type { Builder } from "./kit";

export const diningRoofOutline = {
  west: 22.56,
  east: 57.44,
  north: 87.64,
  south: 132.36,
  terraceNorth: 100.62,
  terraceSouth: 121.12,
  terraceEast: 54.55,
  southWest: 29.42,
};
export const diningWestBeam = { x: 26.1, width: 6.71 };
const cap = 0xa99587,
  brick = 0xa66b56,
  southRoof = 0x41454b,
  roofInset = 0.205;

// The high south roof reaches the west end of the short building's north
// eave in 507a and f2b9. The turn follows survey way 470178178. The size of
// the roof is estimated and its lower floors are obscured in these views.
const southExtension = { west: 32.97, south: 140.05 };

export function diningSouthRoofExtension(box: Builder["box"], h: number) {
  const { east, south: north } = diningRoofOutline;
  const { west, south } = southExtension;
  const x = (west + east) / 2,
    z = (north + south) / 2,
    w = east - west,
    d = south - north;
  const base = h + 0.06,
    top = base + 2.1;
  box(brick, x, base, z, w, 2.1, d, 0, "brick");
  box(southRoof, x, top, z - roofInset, w - 2 * roofInset, 0.12, d, 0, "roof");
  box(cap, x, top, south - 0.12, w, 0.34, 0.24);
  for (const side of [west + 0.12, east - 0.12])
    box(cap, side, top, z - 0.12, 0.24, 0.34, d - 0.24);
}

// 025 · The covered walk identifies the north end in 507a. The views from
// the north (868a) and west (24ba) also show the lower terrace and west frame.
export function diningRoofDeck(box: Builder["box"], h: number) {
  const { west, east, north, south, terraceNorth, terraceSouth, terraceEast } = diningRoofOutline;
  const terraceZ = (terraceNorth + terraceSouth) / 2;
  const terraceDepth = terraceSouth - terraceNorth;
  // The two ends reach the dormitory side. The center steps down and
  // back from it above the existing dining hall walls.
  box(0x837265, (west + east) / 2, h - 0.19, (north + south) / 2, east - west, 0.25, south - north);
  box(
    0x7d7d80,
    (west + terraceEast) / 2,
    h + 0.06,
    terraceZ,
    terraceEast - west,
    0.35,
    terraceDepth + 0.06,
    0,
    "stone",
  );
  box(0x8f796b, terraceEast - 0.16, h + 0.37, terraceZ, 0.32, 0.43, terraceDepth + 0.06);
  box(cap, terraceEast - 0.16, h + 0.78, terraceZ, 0.4, 0.1, terraceDepth + 0.08);
}

export function diningRoof(b: Builder, h: number) {
  const { west, east, north, south, terraceNorth, terraceSouth, southWest } = diningRoofOutline;
  const frame = 0x8e5d4c;
  const roofBase = h + 0.06;
  const endWallTop = roofBase + 2.1;
  const returnDepth = 4.4;
  const returnSouth = south - 4.3;
  const returnNorth = returnSouth - returnDepth;

  function parapet(x: number, start: number, end: number) {
    b.box(cap, x, endWallTop, (start + end) / 2, 0.24, 0.34, end - start);
  }

  diningRoofDeck(b.box.bind(b), h);
  if (revisedGround) diningSouthRoofExtension(b.box.bind(b), h);

  for (const [x, start, end, tint] of [
    [west, north, terraceNorth, 0x46484e],
    [southWest, terraceSouth, south, southRoof],
  ] as const) {
    const w = east - x,
      d = end - start,
      cx = (x + east) / 2,
      cz = (start + end) / 2;
    b.box(brick, cx, roofBase, cz, w, endWallTop - roofBase, d, 0, "brick");
    b.box(tint, cx, endWallTop, cz, w - 2 * roofInset, 0.12, d - 2 * roofInset, 0, "roof");
    const extended = revisedGround && x === southWest;
    const endCap = extended ? southExtension.west : east;
    b.box(cap, cx, endWallTop, start + 0.12, w, 0.34, 0.24);
    b.box(cap, (x + endCap) / 2, endWallTop, end - 0.12, endCap - x, 0.34, 0.24);
    parapet(east - 0.12, start + 0.24, extended ? end : end - 0.24);
    if (x === west) parapet(west + 0.12, start + 0.24, end - 0.24);
    else {
      parapet(southWest + 0.12, start + 0.24, returnNorth);
      parapet(southWest + 0.12, returnSouth, end - 0.24);
    }
  }

  // All three aerial views show a short raised return toward the car park.
  // Its outside edge steps north at the southwest corner of the high roof.
  const returnWidth = southWest - west;
  const returnX = (west + southWest) / 2;
  const returnZ = (returnNorth + returnSouth) / 2;
  b.box(
    brick,
    returnX,
    roofBase,
    returnZ,
    returnWidth,
    endWallTop - roofBase,
    returnDepth,
    0,
    "brick",
  );
  b.box(
    southRoof,
    returnX + roofInset,
    endWallTop,
    returnZ,
    returnWidth,
    0.12,
    returnDepth - 2 * roofInset,
    0,
    "roof",
  );
  for (const z of [returnNorth + 0.12, returnSouth - 0.12])
    b.box(cap, returnX + 0.12, endWallTop, z, returnWidth + 0.24, 0.34, 0.24);
  parapet(west + 0.12, returnNorth + 0.24, returnSouth - 0.24);

  // Short open crossbeams over the parking side. The aerial views do
  // not resolve the use of the terrace or the objects standing on it.
  const westParapetZ = (terraceNorth + south) / 2,
    westParapetDepth = south - terraceNorth;
  b.box(brick, west + 0.2, roofBase, westParapetZ, 0.4, 0.58, westParapetDepth, 0, "brick");
  b.box(cap, west + 0.2, h + 0.62, westParapetZ, 0.47, 0.11, westParapetDepth);
  b.box(cap, 26.04, roofBase, 132.14, 6.56, 0.52, 0.43);
  for (const x of [22.91, 29.29]) b.box(frame, x, h + 2.06, 111.83, 0.33, 0.32, 21.06);
  for (let i = 0; i < 7; i++) {
    const z = 101.54 + i * 3.43;
    for (const x of [22.91, 29.29]) b.box(frame, x, roofBase, z, 0.28, 2.02, 0.27);
    b.box(frame, diningWestBeam.x, h + 2.37, z, diningWestBeam.width, 0.19, 0.28);
  }
}
