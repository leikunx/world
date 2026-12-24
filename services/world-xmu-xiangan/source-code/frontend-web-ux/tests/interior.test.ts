import { venueAt } from "../venue";
import { expect, test } from "bun:test";
import { interior } from "../interior";
for (const id of ["library", "arena"] as const)
  test(id + " walk each flight both ways and clear both landings", () => {
    const m = interior(id);
    for (const s of m.stairs)
      for (const dir of [1, -1]) {
        let y = (s.level + (dir === 1 ? 0 : 1)) * m.rise;
        for (let i = -6; i <= 106; i++) {
          const t = dir === 1 ? i / 100 : 1 - i / 100;
          const x = m.center(s, Math.max(0, Math.min(1, t))),
            z = s.z + s.length * (0.5 - t);
          const next = m.step(x, z, y);
          if (next == null || Math.abs(next - y) > 0.2)
            throw Error(JSON.stringify({ s, dir, i, x, z, y, next }));
          y = next;
        }
        expect(y).toBeCloseTo((s.level + (dir === 1 ? 1 : 0)) * m.rise);
      }
    expect(m.step(0, 0, m.rise * (m.gym ? 1 : 2))).toBeNull();
    expect(m.step(0, 0, m.rise * (m.gym ? 0 : 1))).not.toBeNull();
  });

test("both library entrances and the arena forecourt retain pedestrian access only", () => {
  for (const [x, z, venue] of [
    [-66, 155, "library"],
    [-78, 5, "library"],
    [-141, -488, "arena"],
    [50, -95, undefined],
  ] as const) {
    expect(venueAt({ x, z, yaw: 0, mode: "walk" })).toBe(venue);
    for (const mode of ["fly", "car", "bike"] as const)
      expect(venueAt({ x, z, yaw: 0, mode })).toBeUndefined();
  }
});
