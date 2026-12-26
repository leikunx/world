import { type Builder, pi } from "./kit";
import type { Wing } from "./site";

const porcelain = 0xf7eedc;
const halfSlot = 1;

// The west and east aerial views show two pitches rising toward a divided
// central recess. The same recess follows the lower roof beyond the east step.
export function libraryRoof(
  b: Builder,
  [, x, z, w, d]: Wing,
  annex: number,
  height: number,
  eastHeight: number,
  rise: number,
) {
  const west = x - w / 2;
  const east = x + w / 2;
  const step = east - annex;
  const radius = (d + 1.01) / 2;
  const pitchDepth = radius - halfSlot;

  for (const [start, end, h, ends] of [
    [west, step, height, [-1, 1]],
    [step, east, eastHeight, [1]],
  ] as const) {
    const cx = (start + end) / 2;
    const length = end - start;
    const eave = h + 0.42;
    const crest = eave + rise;

    b.box(0x876d59, cx, h - 0.16, z, length + 0.79, 0.21, d + 1.23);
    b.box(porcelain, cx, h + 0.03, z, length + 1.39, 0.41, d + 1.57);
    b.box(0x666961, cx, eave + 0.01, z, length + 0.62, 0.09, 2 * halfSlot);

    for (const side of [-1, 1]) {
      const lip = z + side * halfSlot;
      const cz = lip + (side * pitchDepth) / 2;
      const angle = side < 0 ? 0 : pi;
      b.add("gableSlope", 0x969498, cx, eave, cz, length + 0.62, rise, pitchDepth, angle, "roof");
      b.box(porcelain, cx, crest - 0.24, lip - side * 0.05, length + 0.65, 0.25, 0.14);
      for (const dir of ends) {
        const u = dir < 0 ? start : end;
        b.add("gableSlope", porcelain, u, eave - 0.04, cz, 0.7, rise, pitchDepth, angle);
        b.beam(
          "block",
          porcelain,
          [u + dir * 0.41, eave + 0.05, z + side * (radius + 0.015)],
          [u + dir * 0.41, crest + 0.04, lip],
          0.24,
          0.19,
        );
      }
    }

    // The transverse strips sit below the two crests and leave each bay recessed.
    const bays = Math.round(length / 6);
    for (let i = 1; i < bays; i++)
      b.box(porcelain, start + (i * length) / bays, crest - 0.43, z, 0.15, 0.17, 2 * halfSlot);

    for (const dir of ends) {
      const u = dir < 0 ? start : end;
      b.box(porcelain, u, eave - 0.04, z, 0.7, 0.82, 2 * halfSlot);
      if (dir < 0) b.box(0x414744, u - 0.36, eave + 0.26, z, 0.035, 0.44, 1.22);
    }
  }
}
