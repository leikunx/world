import type { Builder } from "./kit";

export function dacaiRoof(
  b: Builder,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  rise: number,
) {
  const eaves = height + 0.42;
  const crest = eaves + rise;
  const outer = (depth + 1.01) / 2;
  const halfSlot = depth * 0.045;
  const length = width + 0.62;
  const ivory = 0xf7eedc;
  b.box(0x876d59, x, height - 0.16, z, width + 0.79, 0.21, depth + 1.23);
  b.box(ivory, x, height + 0.03, z, width + 1.39, 0.41, depth + 1.57);

  // The narrow recess runs between two separate crests and opens at each gable.
  // Keep its floor backed by the cornice so the slot cannot expose the classrooms.
  const floor = eaves + 0.09;
  b.box(0x484b50, x, eaves - 0.05, z, width + 1.38, 0.14, 2 * halfSlot + 0.08);
  for (const side of [-1, 1]) {
    const middle = z + (side * (outer + halfSlot)) / 2;
    const inner = z + side * halfSlot;
    const yaw = side < 0 ? 0 : Math.PI;
    b.add("gableSlope", 0x969498, x, eaves, middle, length, rise, outer - halfSlot, yaw, "roof");
    b.box(0x55585e, x, floor - 0.02, inner + side * 0.025, length, crest - floor, 0.16);
    b.box(0xa4a6a8, x, crest - 0.055, inner + side * 0.045, width + 0.79, 0.17, 0.2);

    // The pale end walls follow each slope and stop at the recessed slot.
    for (const end of [-1, 1]) {
      const wallX = x + end * (width / 2 + 0.27);
      b.add(
        "gableSlope",
        0xe2e1dd,
        wallX,
        eaves - 0.015,
        middle,
        0.18,
        rise - 0.035,
        outer - halfSlot,
        yaw,
      );
      const trimX = x + end * (width / 2 + 0.39);
      b.beam(
        "block",
        ivory,
        [trimX, eaves + 0.015, z + side * outer],
        [trimX, crest - 0.035, inner + side * 0.055],
        0.17,
        0.135,
      );
    }
  }
}
