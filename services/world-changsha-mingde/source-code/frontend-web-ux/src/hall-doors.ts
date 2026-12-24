import type { Facade } from "./kit";

// Recessed pair with both leaves turned inward. Keep the whole central
// span open from the threshold to the underside of the transom.
export function openLeaves(
  f: Facade,
  u: number,
  y: number,
  v: number,
  half: number,
  ceiling: number,
  sliding = false,
) {
  const dark = 0x544639,
    brass = 0xd7ad70;
  const soffit = y + 2.31;
  f("block", dark, u, soffit, v, half * 2 + 0.21, ceiling - soffit, 0.16);
  f(
    "block",
    0x8ba5aa,
    u,
    soffit + 0.08,
    v,
    half * 2 - 0.068,
    ceiling - soffit - 0.155,
    0.169,
    "glass",
  );
  // Recess the brass threshold into the level floor inside the doorway.
  f("block", brass, u, y - 0.008, v - 0.055, half * 2, 0.013, 0.1);
  for (const side of [-1, 1]) {
    const x = u + side * half;
    f("block", dark, x, y, v, 0.16, 2.31, 0.23);
    if (sliding) {
      const u = x + (side * half) / 2;
      f("block", dark, u, y, v - 0.19, half, 2.31, 0.093);
      f("block", 0x7b9699, u, y + 0.129, v - 0.19, half - 0.13, 2.078, 0.107, "glass");
      f("block", brass, x + side * 0.16, y + 0.78, v - 0.271, 0.056, 0.73, 0.056);
      continue;
    }
    f("block", dark, x, y, v - 0.565, 0.12, 2.31, 1.13);
    f("block", 0x7b9699, x, y + 0.129, v - 0.56, 0.13, 2.078, 0.99, "glass");
    f("block", brass, x - side * 0.087, y + 0.78, v - 0.962, 0.056, 0.73, 0.056);
    for (const top of [0.78, 1.47])
      f("block", brass, x - side * 0.05, y + top, v - 0.962, 0.125, 0.043, 0.044);
  }
}
