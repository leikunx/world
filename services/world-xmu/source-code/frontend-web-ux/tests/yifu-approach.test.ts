import { expect, test } from "bun:test";
import { type WalkTarget } from "../src/pages/home/game";
import { edgeDistance, furong, waterHeight } from "../src/pages/home/geography";
import { frameAt } from "../src/pages/home/lot-kit";
import { yifuApproach, yifuFront, yifuWalk } from "../src/pages/home/yifu-approach";

const lake = { x: -635.2, z: -317.6 };
const { key, name, x, z, yaw } = yifuFront;
const { walk, look, pitch } = yifuWalk(key)!;
const at = frameAt(x, z, yaw);
const point = ([x, z]: [number, number]) => ({ x, z });
const stop: WalkTarget = { ...point(walk), entrance: point(look), pitch, key, name };

test("only the exterior apron identifies the Yifu lobby", () => {
  expect(yifuApproach(stop.x, stop.z)).toBe(key);
  expect(yifuApproach(...at(2.55, 1))).toBe(key);
  expect(yifuApproach(-619.72, -407.44)).toBeUndefined();
  expect(yifuApproach(...at(0, -0.01))).toBeUndefined();
  expect(yifuApproach(...at(0, -3))).toBeUndefined();
  expect(yifuApproach(...at(0, -12))).toBeUndefined();
  expect(yifuApproach(...at(0, 16))).toBeUndefined();
  expect(yifuApproach(...at(6, 8))).toBeUndefined();
  expect(yifuWalk("p389974")).toBeUndefined();
  expect(yifuWalk("p422817")).toBeUndefined();
  expect(waterHeight(lake.x, lake.z)).toBeUndefined();
  expect(edgeDistance(furong, lake.x, lake.z)).toBeLessThan(2);
});
