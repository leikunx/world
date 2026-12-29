import { expect, test } from "bun:test";
import { footpaths, nearPath } from "../footpaths";

test("east campus paths include the whole approach box, even along a diagonal", () => {
  const lane = footpaths.find(({ x, z }) => x === 141 && z === -264)!;
  expect(lane).toMatchObject({ u: 163, v: -225, count: 3 });
  expect(lane.length).toBeCloseTo(Math.hypot(22, 39), 10);
  expect(lane.yaw).toBeCloseTo(Math.atan2(22, -39), 10);
  expect(nearPath({ x: 163, z: -264 }, 0)).toBe(true);
  expect(nearPath({ x: 288, z: -389 }, 125)).toBe(true);
  expect(nearPath({ x: 288.001, z: -389 }, 125)).toBe(false);
  expect(nearPath({ x: 288, z: -389.001 }, 125)).toBe(false);
});

test("the north–south and east–west lanes keep their signed headings", () => {
  expect(footpaths.find((lane) => lane.z === 162)?.yaw).toBe(Math.PI);
  expect(footpaths.find((lane) => lane.x === -201)?.yaw).toBe(-Math.PI / 2);
  expect(nearPath({ x: -693, z: 12 }, 125)).toBe(true);
  expect(nearPath({ x: -693, z: 12 }, 124.999)).toBe(false);
});
