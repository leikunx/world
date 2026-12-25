import { expect, test } from "bun:test";
import { clinic } from "../../src/indoor/clinic";
import { accessible } from "../../src/indoor/motion";
import { rad } from "../../src/indoor/layout";

// The two ends of the aisle share a sign over the grey exit, two oak
// leaves and the four yellow seats. Check both bearings in the actual room.
test("VT115 and VT117: the grey pair and the end of the cases face the aisle", () => {
  const r = clinic("134");
  const doors = r.pieces.filter((p) => p.finish === "putty" && p.h > 2 && p.z < -10.3);
  expect(doors).toHaveLength(2);
  const x = (doors[0]!.x + doors[1]!.x) * 0.5;
  const edge = r.pieces.filter(
    (p) => p.finish === "lamp" && p.x < 0 && p.z < -4.05 && p.z > -6.56 && p.h > 1.3,
  );
  expect(Math.max(...edge.map((p) => p.x))).toBeGreaterThan(-2.03);
  for (const [id, heading, offset] of [
    ["134", 43.12, 51],
    ["136", 0, -12],
  ] as const) {
    const stand = clinic(id).stations[0]!;
    const bearing = stand.yaw + rad(heading) + Math.atan2(x - stand.x, stand.z - doors[0]!.z);
    expect(Math.abs(bearing - rad(offset))).toBeLessThan(rad(2.2));
  }
  expect(accessible(r, -0.831, -6.2)).toBe(0);
  expect(accessible(r, -0.542, -10.42)).toBeNull();
});
test("VT117: the four yellow chairs are beside the door, ahead of the silver row", () => {
  const r = clinic("136");
  const chairs = r.pieces.filter(
    (p) => p.finish === "sun" && p.form === "ball" && p.y < 0.5 && p.x < 2.2,
  );
  expect(chairs).toHaveLength(4);
  const seat = r.pieces.filter(
    (p) => p.finish === "silver" && p.y < 0.8 && p.y > 0.6 && p.x < 2.2 && p.w > 0.5,
  );
  expect(seat.length).toBeGreaterThanOrEqual(10);
  expect(Math.min(...seat.map((p) => p.z))).toBeGreaterThan(Math.max(...chairs.map((p) => p.z)));
  const door = r.pieces.find(
    (p) => p.x > 2 && p.x < 2.25 && p.z < 0 && p.finish === "oak" && p.h > 2,
  )!;
  const a = r.stations[0]!;
  expect(Math.abs(a.yaw + Math.atan2(door.x - a.x, a.z - door.z) - rad(67))).toBeLessThan(rad(4));
  expect(accessible(r, 1.821, -1.061)).toBeNull();
  expect(accessible(r, 1.821, 6.443)).toBeNull();
  expect(r.pieces.some((p) => p.finish === "greenCurtain" && p.y > 2.4 && p.x < -4.25)).toBe(true);
});
test("The two reception leaves have a glazed panel and a clear return to the original case", () => {
  const r = clinic("134");
  expect(r.pieces.filter((p) => p.finish === "oak" && p.h > 2 && p.x < -2 && p.z > 3)).toHaveLength(
    2,
  );
  expect(
    r.pieces.some((p) => p.finish === "glass" && p.x < -2 && p.z > 4 && p.z < 6.65 && p.h > 0.61),
  ).toBe(true);
  for (let i = 0; i < 250; i++) {
    expect(accessible(r, -0.831, 7.612 - i * 0.059)).toBe(0);
    expect(accessible(r, -0.831 - i * 0.0124, -7.125)).toBe(0);
  }
  expect(accessible(r, -4.461, -7.125)).toBeNull();
});
