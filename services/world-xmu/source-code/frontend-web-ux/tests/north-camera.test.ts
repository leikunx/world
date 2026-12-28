import { expect, test } from "bun:test";
import { northCameraSight } from "../src/pages/home/north-camera";
import { clippedRuns } from "../src/pages/home/perimeter-plan";

const gate = clippedRuns().find((run) => run.frontage?.finish === "drive")!;
const c = Math.cos(gate.yaw);
const s = Math.sin(gate.yaw);

test("386 sight plane follows the closed model gate and leaves other streets unaffected", () => {
  const bounds = northCameraSight(gate.x, gate.z)!;
  expect(bounds).toHaveLength(1);
  expect(bounds[0]!.x).toBeCloseTo(gate.x, 9);
  expect(bounds[0]!.z).toBeCloseTo(gate.z, 9);
  expect(bounds[0]!.c).toBeCloseTo(c, 9);
  expect(bounds[0]!.s).toBeCloseTo(s, 9);
  expect(bounds[0]!.halfWidth).toBeCloseTo(gate.length / 2 + 0.04, 9);
  expect(northCameraSight(1067.86, -150.79)).toBeUndefined();
  expect(northCameraSight(902, -249.5)).toBeUndefined();
});
