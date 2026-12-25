import { expect, test } from "bun:test";
import { onStairs, pedestrianOnly } from "../south-axis";
import { touchesStage } from "../vehicle-footprint";

test("a tangent front bumper contacts the stage between its corners", () => {
  for (const mode of ["car", "bike"]) {
    const length = mode === "car" ? 2.07 : 1.02;
    for (let i = 0; i < 96; i++) {
      const a = i * Math.PI / 48;
      const x = 151 + 24 * Math.cos(a), z = -173 + 19.5 * Math.sin(a);
      const yaw = Math.atan2(Math.cos(a) / 24, -Math.sin(a) / 19.5);
      const hit = (d: number) => touchesStage(x + d * Math.sin(yaw), z - d * Math.cos(yaw), yaw, mode);
      expect(hit(length)).toBe(true);
      expect(hit(length + 0.001)).toBe(false);
    }
  }
});

test("vehicles cannot enter the oval timber stage from either pier", () => {
  for (let i = 0; i < 96; i++) {
    const a = i * Math.PI / 48;
    for (const inset of [0.01, 0.46]) {
      expect(pedestrianOnly(151 + (24 - inset) * Math.cos(a),
        -173 + (19.5 - inset) * Math.sin(a))).toBe(true);
    }
  }
  expect(pedestrianOnly(151, -173)).toBe(true);
  for (const side of [-1, 1])
    expect(pedestrianOnly(151 + side * 25, -173)).toBe(false);
});

test("vehicle exclusion follows the five fan steps and leaves both ends open", () => {
  for (let i = 0; i < 5; i++) {
    const r = 23 + i * 0.8;
    for (const a of [0.3, 0.8, Math.PI / 2, Math.PI - 0.3]) {
      expect(onStairs(151 + r * Math.cos(a), -173 - r * Math.sin(a))).toBe(true);
    }
    for (const a of [0.2, Math.PI - 0.2]) {
      expect(onStairs(151 + r * Math.cos(a), -173 - r * Math.sin(a))).toBe(false);
    }
  }
  expect(onStairs(151, -205)).toBe(false);
  expect(onStairs(151, -195)).toBe(false);
  for (let i = 0; i < 8; i++) {
    const z = -173 - 68.25 - i * 0.5;
    expect(onStairs(151, z)).toBe(true);
    for (const dx of [-12, 12]) expect(onStairs(151 + dx, z)).toBe(false);
  }
});
test("pool stair flight cannot be skipped by a 45cm vehicle substep", () => {
  for (const x of [-9, 0, 9]) {
    for (let offset = 0; offset < 0.45; offset += 0.01)
      expect(onStairs(x, -488.65 - offset)).toBe(true);
  }
  expect(onStairs(9.5, -489)).toBe(false);
  expect(onStairs(0, -488.5)).toBe(false);
  expect(onStairs(-67, 180)).toBe(true);
});
