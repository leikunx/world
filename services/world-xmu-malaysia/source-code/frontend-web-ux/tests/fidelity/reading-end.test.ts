import { test, expect } from "bun:test";
import { commons } from "../../src/indoor/commons";
import { accessible } from "../../src/indoor/motion";
const hall = commons("071");

test("the west and southeast stack ends face the shared desks without closing the cross aisle", () => {
  // VT034, 036, 038. The eastern bookcase at the north end stops earlier.
  for (const [s, t] of [
    [-1, -1],
    [1, 1],
    [1, -1],
  ] as const) {
    const ends = hall.pieces.filter(
      (p) =>
        p.x * s > 20.9 &&
        p.x * s < 21.71 &&
        p.z * t > 22.2 &&
        p.z * t < 24.53 &&
        p.finish.startsWith("spines"),
    );
    expect(ends.length).toBeGreaterThan(12);
    const signs = hall.pieces.filter(
      (p) => p.text?.includes("BOOKS") && p.x * s > 20.9 && p.z * t > 22,
    );
    expect(signs).toHaveLength(1);
    expect(accessible(hall, s * 21.26, t * 23.1)).toBeNull();
    for (let z = 21; z <= 25.01; z += 0.05) expect(accessible(hall, 22.075 * s, t * z)).toBe(0);
    for (let x = 19.1; x <= 23.9; x += 0.05) expect(accessible(hall, x * s, t * 24.977)).toBe(0);
  }
});
