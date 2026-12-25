import { expect, test } from "bun:test";
import { gap } from "../src/site";
import { nearLane, spans } from "../src/district/plan";

test("the lane index agrees with all street segments at setbacks, end caps and grid seams", () => {
  // Samples on a 48 m cell edge include both neighbouring cells and negative
  // coordinates. Use the original segment distance as the independent oracle.
  for (const clearance of [0.9, 3, 7] as const) {
    const check = (x: number, z: number) => {
      const occupied = spans.some(({ a, b, road }) => gap(x, z, a, b) < road.width / 2 + clearance);
      expect(nearLane(x, z, clearance), [x, z, clearance].join(",")).toBe(occupied);
    };
    for (let i = 0; i < spans.length; i += 7) {
      const { a, b, x, z, road, angle } = spans[i]!;
      const limit = road.width / 2 + clearance;
      for (const offset of [limit - 1e-5, limit + 1e-5]) {
        check(x + offset * Math.sin(angle), z + offset * Math.cos(angle));
        check(a[0] - offset * Math.cos(angle), a[1] + offset * Math.sin(angle));
        check(b[0] + offset * Math.cos(angle), b[1] - offset * Math.sin(angle));
      }
      check(Math.round(x / 48) * 48, z);
      check(x, Math.round(z / 48) * 48);
    }
  }
});
