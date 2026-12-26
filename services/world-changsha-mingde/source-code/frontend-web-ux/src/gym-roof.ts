import type { Builder } from "./kit";
import type { GymSolid } from "./gym-plan";

// Both roof planes meet at a narrow ridge. The east and west edges run
// straight across the gables in the daytime aerials. Pitch is estimated.
const depth = 16.29;
const rise = 1.23;
const eave = 15.35;
const x = -49.2;
const z = 36;
const width = 74.1;
const sheet = 0.16;
const pitch = Math.atan2(rise, depth);
const ridge = { bottom: eave + rise + 0.144, height: 0.11, depth: 0.36 };

export function gymRoof(b: Builder) {
  for (const side of [-1, 1]) {
    b.add(
      "block",
      0x538fcb,
      x,
      eave + rise / 2,
      z + (side * depth) / 2,
      width,
      sheet,
      Math.hypot(rise, depth),
      0,
      "roof",
      side * pitch,
    );
    // Close the two end gables under the folded roof.
    b.add(
      "gable",
      0xbac4c8,
      x + side * (width / 2 - 0.14),
      eave - 0.03,
      z,
      0.28,
      rise + 0.04,
      depth * 2,
    );
  }
  b.box(0xc4ced1, x, ridge.bottom, z, width, ridge.height, ridge.depth);
}

export function gymRoofSolids(solid: GymSolid, ceiling: number) {
  const extent = depth + (sheet / 2) * Math.sin(pitch);
  const count = Math.ceil(extent);
  const run = extent / count;
  const peak = eave + rise + (sheet / 2) * (1 + 1 / Math.cos(pitch));
  for (const side of [-1, 1]) {
    // The collision grid uses boxes. Sample the taller end of each strip
    // so flyers can clear the slope without clipping through it.
    for (let i = 0; i < count; i++) {
      const top = peak - i * run * Math.tan(pitch);
      solid(x, z + side * (i + 0.5) * run, width, run, top, ceiling);
    }
    // The fascia in sports.ts projects just past each sloped panel.
    solid(x, z + side * (15.915 + 0.31), 73.92, 0.32, 15.06, ceiling);
  }
  solid(x, z, width, ridge.depth, ridge.bottom + ridge.height, ceiling);
}
