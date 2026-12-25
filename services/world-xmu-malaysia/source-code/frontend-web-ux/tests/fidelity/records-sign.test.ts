import { expect, test } from "bun:test";
import { activityPorch } from "../../src/indoor/activity-porch";
import { accessible } from "../../src/indoor/motion";
import { rad } from "../../src/indoor/layout";
test("VT213 records office lettering is on the closed door, to the left of the chair row", () => {
  const r = activityPorch("196"),
    station = r.stations[0]!;
  const signs = r.pieces.filter((p) => p.text === "FILE &\nRECORDS\nOFFICE");
  expect(signs).toHaveLength(1);
  const a = signs[0]!;
  const bearing = station.yaw + Math.atan2(a.x - station.x, station.z - a.z);
  expect(Math.abs(bearing - rad(-110))).toBeLessThan(rad(2));
  expect(
    r.pieces.some(
      (p) =>
        p.finish === "putty" &&
        p.h > 2 &&
        Math.abs(p.z - a.z) < 0.01 &&
        a.x - p.x > 0.035 &&
        a.x - p.x < 0.05,
    ),
  ).toBe(true);
  expect(a.yaw).toBeCloseTo(Math.PI / 2, 5);
  expect(accessible(r, -8.573, a.z)).toBe(0);
  expect(accessible(r, a.x, a.z)).toBeNull();
});
