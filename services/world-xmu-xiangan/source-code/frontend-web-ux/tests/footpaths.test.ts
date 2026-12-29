import { expect, test } from "bun:test";
import { footpaths, nearPath } from "../footpaths";

test("the eastern path admits walkers at the outside corner of its approach", () => {
  const lane = footpaths.find(({ x, z }) => x === 407 && z === -156)!;
  expect(lane).toMatchObject({ u: 512, v: -156, count: 4, length: 105 });
  expect(lane.yaw).toBe(Math.PI / 2);
  expect(nearPath({ x: 637, z: -31 }, 125)).toBe(true);
  expect(nearPath({ x: 637.001, z: -31 }, 125)).toBe(false);
  expect(nearPath({ x: 637, z: -30.999 }, 125)).toBe(false);
});

test("the plaza keeps its fractional origins and the diagonal lane faces northwest", () => {
  const lane = footpaths.find(({ x, z }) => x === -60 && z === 295)!;
  expect(lane.length).toBeCloseTo(Math.hypot(8, 62), 10);
  expect(lane.yaw).toBeCloseTo(Math.atan2(-8, 62), 10);
  expect(nearPath({ x: -55.8, z: 336 }, 0)).toBe(true);
  expect(nearPath({ x: -55.801, z: 336 }, 0)).toBe(false);
});
