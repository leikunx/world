import { revisedGround } from "./edition";
import type { Builder } from "./kit";
import { clearHeight, levelY, slab, type School, wall } from "./school-plan";

const concrete = 0xaca9a4,
  brick = 0xb46853,
  glass = 0x7c898c,
  reveal = 0x504b47,
  sill = 0xbab8b1;

const eave = 18.975,
  eaveOffset = 7.1,
  northRidgeOffset = -0.285,
  southRidgeOffset = 1.995,
  northRise = 2.605,
  southRise = 1.395;

// From the court, the roof and the opening are both offset to the right
// of centre (光26, 26.5 s). Build the window through the partition and
// finish the back so that it works from a desk as well as from the court.
export function middleEnd(b: Builder, p: School) {
  const x = p.left,
    z = (p.face + p.rear) / 2;
  const opening = z + 0.86;
  const a = opening - 1.16,
    c = opening + 1.16;
  function panel(start: number, end: number, y: number, h: number) {
    const mid = (start + end) / 2;
    b.box(brick, x, y, mid, wall, h, end - start, 0, "brick");
    b.box(0xfbf8ef, x + wall / 2 + 0.006, y, mid, 0.012, h, end - start);
  }
  for (let k = 0; k < p.n; k++) {
    const y = levelY(k);
    // Keep the ground-floor ends of both open galleries passable.
    const lo = k ? p.face : p.front - wall,
      hi = k ? p.rear : p.back + wall;
    panel(lo, a, y, clearHeight);
    panel(c, hi, y, clearHeight);
    panel(a, c, y, 1.13);
    panel(a, c, y + 2.82, clearHeight - 2.82);
    b.box(reveal, x + 0.015, y + 1.13, opening, 0.108, 1.69, 2.32);
    b.box(glass, x + 0.015, y + 1.2, opening, 2.18, 1.56, 0.125, -Math.PI / 2, "glass");
    b.box(sill, x - 0.041, y + 1.077, opening, 0.37, 0.092, 2.45);
    b.box(concrete, x - 0.042, y + clearHeight, z, 0.376, slab, 13.64);
    if (!b.low) {
      b.box(0x73706d, x - 0.235, y + clearHeight - 0.052, z, 0.11, 0.052, 13.25);
      for (const dz of [-0.54, 0, 0.54])
        b.box(0x625f5b, x + 0.01, y + 1.154, opening + dz, 0.17, 1.64, 0.044);
      b.box(0x736d67, x + 0.005, y + 2.43, opening, 0.17, 0.052, 2.29);
    }
  }
  for (const dz of [-6.73, -0.3, 2.02, 6.73]) {
    b.box(concrete, x - 0.115, 0.08, z + dz, 0.39, 18.49, 0.395);
    if (!b.low) b.box(0x93918e, x - 0.304, 0.14, z + dz, 0.028, 18.34, 0.242);
  }
  // Long unlit display. The sources establish no legible message.
  b.box(0x544a43, x - 0.413, 3.72, z, 0.233, 1.08, 13.29);
  b.box(0x282327, x - 0.547, 3.77, z, 0.064, 0.97, 13.14);
  b.box(0x847567, x - 0.45, 4.81, z, 0.383, 0.05, 13.35);
  if (!b.low)
    for (let j = -6; j <= 6; j++) b.box(0x403739, x - 0.585, 3.8, z + j * 1.003, 0.02, 0.91, 0.014);
}

// The oblique aerial (24ba3fa3bc09) shows a continuous north slope and
// a separate short southwest slope. The lower strip covers the classrooms
// up to the south gallery, whose existing eave continues past the short roof.
export function middleWingRoof(b: Builder, p: School) {
  const z = (p.face + p.rear) / 2;
  const west = p.left - 0.22,
    east = p.right + 0.31,
    shortLength = 8.1,
    shortEast = west + shortLength;
  const north = z - eaveOffset,
    south = z + eaveOffset,
    northRidge = z + northRidgeOffset,
    southRidge = z + southRidgeOffset;
  const deckEdge = p.back + wall;
  const x = (west + east) / 2,
    shortX = (west + shortEast) / 2,
    length = east - west;
  const slopeBase = eave + 0.015,
    corniceBase = levelY(p.n) - 0.04,
    corniceHeight = slopeBase - corniceBase;
  const roof = 0x969498;

  b.box(concrete, x, corniceBase, (north + deckEdge) / 2, length, corniceHeight, deckEdge - north);
  b.box(
    concrete,
    shortX,
    corniceBase,
    (deckEdge + south) / 2,
    shortLength,
    corniceHeight,
    south - deckEdge,
  );
  b.box(
    0x646568,
    x,
    eave - 0.1,
    (northRidge + deckEdge) / 2,
    length,
    0.13,
    deckEdge - northRidge,
    0,
    "roof",
  );
  b.add(
    "gableSlope",
    roof,
    x,
    slopeBase,
    (north + northRidge) / 2,
    length,
    northRise,
    northRidge - north,
    0,
    "roof",
  );
  b.add(
    "gableSlope",
    roof,
    shortX,
    slopeBase,
    (southRidge + south) / 2,
    shortLength,
    southRise,
    south - southRidge,
    Math.PI,
    "roof",
  );
  b.box(sill, x, eave + northRise - 0.27, northRidge + 0.09, length, 0.19, 0.22);
  b.add(
    "gableSlope",
    concrete,
    shortEast - 0.06,
    eave,
    (southRidge + south) / 2,
    0.18,
    southRise - 0.01,
    south - southRidge,
    Math.PI,
  );
}

// The masonry below the notch joins both roof ends. The north edge rises
// above the vent cap and the south end is visibly lower (98d7a3b985bb).
export function splitGable(b: Builder, p: School) {
  const x = p.left,
    z = (p.face + p.rear) / 2;
  const north = z - eaveOffset,
    south = z + eaveOffset;
  const a = z + northRidgeOffset,
    c = z + southRidgeOffset;
  b.box(concrete, x - 0.12, 18.515, z, 0.39, 0.47, 14.2);
  for (const [i, j, side, rise, apex] of [
    [north, a, -1, northRise, 21.6],
    [south, c, 1, revisedGround ? southRise : northRise, revisedGround ? 20.39 : 21.6],
  ] as const) {
    b.add(
      "gableSlope",
      concrete,
      x - 0.12,
      eave,
      (i + j) / 2,
      0.39,
      rise,
      Math.abs(j - i),
      side < 0 ? 0 : Math.PI,
    );
    b.beam("block", sill, [x - 0.12, 18.99, i], [x - 0.12, apex, j], 0.48, 0.118);
    b.box(sill, x - 0.12, 19.61, j, 0.46, revisedGround && side === 1 ? 0.82 : 2.03, 0.129);
  }
  b.box(concrete, x - 0.12, 18.979, z + 0.855, 0.39, 0.671, 2.28);
  b.box(0x8b8e88, x + 0.08, 19.61, z + 0.855, 0.83, 0.134, 2.35);
  if (revisedGround) {
    const chimneyX = x + 0.19;
    const chimneyZ = z + 0.855;
    b.box(0xe3e0d5, chimneyX, 19.37, chimneyZ, 0.568, 1.61, 0.494);
    b.box(0x41454a, chimneyX, 20.98, chimneyZ, 0.349, 0.18, 0.323);
    for (const dx of [-0.236, 0.236])
      for (const dz of [-0.199, 0.199])
        b.box(0xe3e0d5, chimneyX + dx, 20.98, chimneyZ + dz, 0.096, 0.18, 0.096);
    b.box(0xe3e0d5, chimneyX + 0.236, 20.98, chimneyZ, 0.096, 0.18, 0.302);
    b.box(0xf1f0e7, chimneyX, 21.16, chimneyZ, 0.649, 0.095, 0.56);
  } else {
    b.box(0xe3e0d5, x + 0.19, 19.72, z + 0.855, 0.568, 1.79, 0.494);
    b.box(0xf1f0e7, x + 0.19, 21.5, z + 0.855, 0.649, 0.12, 0.56);
  }
  // A shallow recessed roof covers the west bay behind the notch.
  b.box(0x89878a, x + 1.06, 18.5, z, 2.18, 0.46, 14.02, 0, "roof");
  b.box(sill, x + 0.77, 18.456, z, 2.56, 0.19, 14.24);
}
