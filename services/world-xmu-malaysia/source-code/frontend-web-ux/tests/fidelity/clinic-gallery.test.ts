import { test, expect } from "bun:test";
import { clinic } from "../../src/indoor/clinic";
import { spawn, accessible } from "../../src/indoor/motion";
import { rad } from "../../src/indoor/layout";
test("at the desk two full illuminated herb bays are visible across the open leaf", () => {
  const r = clinic("135"),
    eye = r.stations[0]!;
  const walk = spawn(r);
  expect(walk.x).toBe(5.137);
  expect(walk.z).toBe(-4.813);
  expect(accessible(r, eye.x, eye.z)).toBe(0);
  const edges = r.pieces.filter(
    (p) => p.x < -4.176 && p.finish === "lamp" && p.h > 1.7 && p.z < -7,
  );
  expect(edges).toHaveLength(3);
  for (const edge of edges) {
    const direction = eye.yaw + Math.atan2(edge.x - eye.x, eye.z - edge.z) - rad(151);
    expect(Math.abs(Math.atan2(Math.sin(direction), Math.cos(direction)))).toBeLessThan(rad(45));
    for (let i = 0; i <= 120; i++) {
      const t = i / 120,
        x = eye.x + t * (edge.x - eye.x),
        z = eye.z + t * (edge.z - eye.z);
      if (x < -4.08) continue;
      const occluded = r.stops.some((b) => {
        if (b.top < 1.36 || b.bottom > 1.36) return false;
        const dx = x - b.x,
          dz = z - b.z,
          c = Math.cos(b.yaw),
          s = Math.sin(b.yaw);
        return b.round
          ? Math.hypot(dx, dz) < b.w / 2
          : Math.abs(c * dx - s * dz) < b.w / 2 && Math.abs(s * dx + c * dz) < b.d / 2;
      });
      expect(occluded).toBe(false);
    }
  }
});
test("VT115: the lit end of the first case is visible beyond the jamb before the exit", () => {
  const r = clinic("134"),
    eye = r.stations[0]!;
  const ends = r.pieces.filter(
    (p) => p.finish === "lamp" && p.h > 1.7 && p.z > -5.8 && p.z < -4.21,
  );
  const end = Math.max(...ends.map((p) => p.x));
  expect(end).toBeGreaterThan(-1.6);
  expect(end).toBeLessThan(-1.285);
  expect(eye.x - end).toBeGreaterThan(0.39);
  expect(
    r.pieces.filter(
      (p) => p.finish === "steel" && p.y > 1.0 && p.x >= 3.2 && p.z > -5.16 && p.h > 0.54,
    ),
  ).toHaveLength(4);
});
test("VT115: the counter window, central wood leaf and exit line up from the published lens", () => {
  const r = clinic("134"),
    p = r.stations[0]!,
    start = spawn(r);
  expect([start.x, start.z]).toEqual([-0.831, 7.612]);
  expect(accessible(r, p.x, p.z)).toBe(0);
  const az = (x: number, z: number) => p.yaw + rad(43.12) + Math.atan2(x - p.x, p.z - z);
  expect(Math.abs(az(-2.059, 7.611) - rad(-76))).toBeLessThan(rad(6));
  expect(Math.abs(az(-2.217, 4.312) - rad(14))).toBeLessThan(rad(5));
  expect(Math.abs(az(-0.544, -10.43) - rad(51))).toBeLessThan(rad(2.2));
});
test("VT115: illuminated shelves turn at the projecting end of the glass cabinet", () => {
  const r = clinic("134");
  const end = r.pieces.filter((p) => p.z >= -4.49 && p.z < -4.03 && p.x > -2.25 && p.x < -1.49);
  expect(
    end.filter((p) => p.finish === "glass" && p.w > 0.23 && p.h > 0.36 && p.d < 0.04),
  ).toHaveLength(4);
  expect(
    end.filter((p) => p.finish === "lamp" && p.w > 0.2 && p.h < 0.04).length,
  ).toBeGreaterThanOrEqual(4);
  for (const piece of end.filter((p) => p.finish === "glass"))
    expect(accessible(r, piece.x, piece.z)).toBeNull();
});
