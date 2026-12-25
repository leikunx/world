import { test, expect } from "bun:test";
import { upper } from "../../src/indoor/upper";
import { accessible } from "../../src/indoor/motion";
const r = upper("088");
test("VT050 and VT053 both see the gold crescent and star between two pairs of open shelves", () => {
  const badges = r.pieces.filter((p) => p.finish === "goldCloth" && p.form === "drum" && p.x < -22);
  expect(badges).toHaveLength(2);
  for (const lens of [r.stations[3]!, upper("090").stations[0]!]) {
    for (const badge of badges) {
      expect(badge.y).toBeGreaterThan(1.27);
      for (const o of r.stops) {
        if (o.x > -10.48 || o.x < -19 || o.top < 1.32 || Math.abs(o.z) > 2.28) continue;
        const t = (o.x - lens.x) / (badge.x - lens.x);
        const z = lens.z + (badge.z - lens.z) * t;
        expect(Math.abs(o.z - z)).toBeGreaterThan(o.w / 2 + 0.027);
      }
    }
  }
  for (const z of [0, 1.94]) {
    const ends = r.pieces.filter(
      (p) =>
        p.finish === "veneer" && Math.abs(p.z - z) < 0.031 && p.h > 1.95 && p.x < -11 && p.x > -19,
    );
    expect(ends).toHaveLength(4);
    expect(accessible(r, -15.07, z)).toBe(0);
    for (const end of ends) expect(accessible(r, end.x, z)).toBeNull();
  }
});
test("the medical recess is beside a leaning, solid post with a darker reveal", () => {
  const pier = r.pieces.find(
    (p) => p.form === "drum" && p.x < -11 && p.z < -7 && p.z > -8.84 && p.h > 3.57 && p.w > 0.74,
  )!;
  expect(pier).toBeDefined();
  expect(Math.abs(pier.pitch)).toBeGreaterThan(0.104);
  for (const y of [0.2, 0.83, 1.5]) {
    const z = pier.z + (y - pier.y) * Math.tan(pier.pitch);
    expect(accessible(r, pier.x, z)).toBeNull();
  }
  expect(
    r.pieces.some(
      (p) => p.x < -14 && p.z < -8 && p.z > -10.3 && p.h > 2.32 && p.finish === "#b6ae87",
    ),
  ).toBe(true);
  for (let x = -11.99; x > -14.58; x -= 0.04) expect(accessible(r, x, -9.19)).toBe(0);
});
