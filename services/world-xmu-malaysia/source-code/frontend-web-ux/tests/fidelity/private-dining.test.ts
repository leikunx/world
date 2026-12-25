import { test, expect } from "bun:test";
import { banquetRoom } from "../../src/indoor/banquet";
import { accessible } from "../../src/indoor/motion";

test("VT200 has individual light place mats and small red cards around a stone turntable", () => {
  const r = banquetRoom("184");
  const white = r.pieces.filter(
    (p) => p.finish === "linen" && p.form === "box" && p.y > 0.79 && p.y < 0.8 && p.w > 0.4,
  );
  const red = r.pieces.filter((p) => p.finish === "scarlet" && p.y > 0.79 && p.y < 0.82);
  expect(white).toHaveLength(8);
  expect(red).toHaveLength(white.length);
  const disc = r.pieces.find((p) => p.finish === "marble" && p.form === "drum" && p.y > 0.84);
  expect(disc).toBeDefined();
  for (const [i, p] of white.entries()) {
    const dist = Math.hypot(p.x - disc!.x, p.z - disc!.z);
    expect(dist - p.d / 2).toBeGreaterThan(disc!.w / 2);
    expect(red[i]!.w).toBeLessThan(p.w / 3);
    expect(Math.hypot(red[i]!.x - p.x, red[i]!.z - p.z)).toBeLessThan(p.w * 0.5);
    expect(red[i]!.y - red[i]!.h / 2).toBeCloseTo(p.y + p.h / 2, 4);
  }
});
test("the independent dining room keeps an open approach and a protected ring of armless seats", () => {
  const r = banquetRoom("184");
  const backs = r.pieces.filter(
    (p) => p.finish === "eggshell" && p.h > 0.48 && p.h < 0.7 && p.d < 0.18,
  );
  expect(backs).toHaveLength(8);
  for (const p of backs) {
    expect(accessible(r, p.x, p.z)).toBeNull();
    const radial = Math.atan2(p.x, p.z + 0.493);
    expect(accessible(r, 2.3 * Math.sin(radial), 2.3 * Math.cos(radial) - 0.493)).toBe(0);
  }
  expect(r.pieces.filter((p) => p.finish === "warm" && p.h > 2.6)).toHaveLength(4);
  expect(accessible(r, -2.39, -3.1)).toBe(0);
  expect(accessible(r, 0, -0.493)).toBeNull();
  expect(banquetRoom("183").stations[0]!.photo).toBe("VT199");
});
