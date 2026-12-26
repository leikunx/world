import { expect, test } from "bun:test";
import { laterBend } from "../src/edition";
import { local } from "../src/site";
import { placeWhite } from "../src/white-layout";

test("the white gym follows both slopes and the same ridge as free flight", () => {
  const roof: { z: number; depth: number; top: number }[] = [];
  placeWhite({}, (key, _color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) => {
    if (key !== "slab") return;
    const [u, v] = local([x, z]);
    if (Math.abs(u + 49.2) < 0.3 && w > 60 && Math.abs(v - 36) < 17 && y > 14)
      roof.push({ z: v, depth: d, top: y + h / 2 });
  });
  const at = (z: number) =>
    Math.max(...roof.filter((b) => Math.abs(b.z - z) < b.depth / 2 + 1e-8).map((b) => b.top));
  if (!laterBend) {
    expect(at(36)).toBeCloseTo(18.48, 5);
    return;
  }
  expect(at(36)).toBeCloseTo(16.834, 5);
  for (const sign of [-1, 1]) {
    const shoulder = at(36 + sign * 8),
      eave = at(36 + sign * 16);
    expect(shoulder).toBeLessThan(at(36));
    expect(eave).toBeLessThan(shoulder);
    expect(eave).toBeGreaterThan(15.3);
    expect(eave).toBeLessThan(15.7);
  }
});
