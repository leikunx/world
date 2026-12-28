import { revisedGround } from "./edition";
import type { Builder } from "./kit";
import {
  masts,
  planters,
  plinth,
  courtKerbs,
  flagReliefParts,
  kerbWidth,
  kerbTop,
  westLaneJoin,
  westSegments,
  yellowStripe,
} from "./west-court-plan";

// The June video sees two hanging flags below their finials. The wind
// direction, folds and pole heights are illustrative. No crest is legible.
function hangingFlag(b: Builder, x: number, y: number, z: number, blue: boolean) {
  const strips = b.low ? 5 : 11;
  const colors = blue ? [0x285cb4, 0x4578cd, 0x3d6ebc] : [0xbd1828, 0xd42730, 0xd51f2b];
  const point = (t: number) => {
    const u = t + 0.015;
    return [
      x - 0.11 * u - 0.17 * Math.sin(7.8 * u),
      y - 1.08 * u,
      z + 0.07 + 0.87 * u + 0.057 * Math.sin(8 * u),
    ] as const;
  };
  for (let i = 0; i < strips; i++) {
    const [x1, y1, z1] = point(i / strips),
      [x2, y2, z2] = point((i + 1) / strips);
    const length = Math.hypot(x2 - x1, z2 - z1);
    b.box(
      colors[Math.floor((i * 6) / strips) % 3]!,
      (x1 + x2) / 2,
      (y1 + y2) / 2 - 1.28,
      (z1 + z2) / 2,
      length + 0.022,
      1.28,
      0.045,
      -Math.atan2(z2 - z1, x2 - x1),
    );
  }
}

export function flagStand(b: Builder) {
  if (!masts.length) return;
  const { x, y, z, w, d } = plinth;
  b.box(0x908d87, x, 0.055, z, w, 0.16, d, 0, "paving");
  b.box(0xb0a89b, x, 0.213, z, w - 0.21, y - 0.292, d - 0.24, 0, "paving");
  b.box(0xd3d0c5, x, y - 0.08, z, w - 0.095, 0.08, d - 0.11);
  for (const pole of masts) {
    const { x, z, height, side } = pole;
    b.add("column", 0x70777d, x, y, z, 0.39, 0.13, 0.39);
    b.add("column", 0x979a9c, x, y + 0.12, z, 0.165, 0.56, 0.165);
    b.add("column", 0xd0d1cf, x, y + 0.68, z, 0.104, height - y - 0.68, 0.104);
    b.add("column", 0xc1aa73, x, height, z, 0.151, 0.135, 0.151);
    if (side >= 0) hangingFlag(b, x, height - 0.29, z, side === 1);
  }
  for (const bed of planters) {
    const { x, z, w, d } = bed;
    const middleBed = revisedGround && z === plinth.z;
    const hedgeX = x + (middleBed ? w * 0.16 : 0);
    b.box(revisedGround ? 0x596260 : 0x868781, x, 0.058, z, w, 0.223, d);
    b.box(0x565544, x, 0.264, z, w - 0.13, 0.053, d - 0.16);
    b.box(0x475936, hedgeX, 0.313, z, middleBed ? w * 0.57 : w - 0.21, 0.39, d - 0.24);
    // The middle bed has a low clipped face in front of the taller hedge.
    // Keep both layers inside the existing planter footprint.
    if (middleBed) b.box(0x4d6948, x - w * 0.2, 0.315, z, w * 0.46, 0.248, d - 0.18);
    const n = Math.round(d / 0.65);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const side = Math.sin(k * 7.3);
      b.add(
        "bead",
        k % 2 ? 0x54733b : 0x607f3c,
        hedgeX + 0.05 * side,
        0.45,
        z + (u - 0.5) * (d - 0.2),
        middleBed ? w * 0.57 : w - 0.14,
        0.48 + 0.055 * side,
        0.91,
      );
    }
  }
  for (const { color, x, y, z, w, h, d, yaw } of flagReliefParts)
    b.box(color, x, y, z, w, h, d, yaw);
}
export function westCourt(b: Builder) {
  if (!masts.length) return;
  const { west, east, north, south, asphaltTop, crossingTop } = westLaneJoin;
  const run = east - west;
  const rise = crossingTop - asphaltTop;
  const grade = Math.atan2(rise, run);
  const depth = 0.04;
  // Place the upper face against the surveyed asphalt and the gallery road.
  b.add(
    "block",
    0x888785,
    (west + east) / 2 + (Math.sin(grade) * depth) / 2,
    (asphaltTop + crossingTop) / 2 - ((1 + Math.cos(grade)) * depth) / 2,
    (north + south) / 2,
    Math.hypot(run, rise),
    depth,
    south - north,
    0,
    "asphalt",
    0,
    grade,
  );
  for (const [a, c] of yellowStripe) b.path(0xe5b442, a, c, 0.118, 0.094, 0.013, "mark");
  for (const [a, c] of westSegments(-111.5, 28, -3.55))
    b.path(0xe4e3db, a, c, 0.107, 0.092, 0.012, "mark");
  for (const [a, c] of courtKerbs) b.path(0xd3d0c6, a, c, kerbWidth, kerbTop, 0.19);
  // The textured strip is lower than the short cross paths, keeping the
  // existing turn-offs and their access to the two galleries intact.
  for (const [a, c] of westSegments(-45, -21.4, -5.074))
    b.path(0xbcb5a8, a, c, 2.63, 0.052, 0.072, "paving");
  for (const [a, c] of westSegments(-44.85, -21.51, 4.88))
    b.path(0xbcb6ad, a, c, 2.25, 0.054, 0.073, "paving");
  b.box(0xd1c8b5, 6.56, 0.002, -33.15, 12.45, 0.052, 20.84, 0, "flagstone");
  const terrace = b.beginFeature("middle-wing");
  flagStand(b);
  terrace();
}
