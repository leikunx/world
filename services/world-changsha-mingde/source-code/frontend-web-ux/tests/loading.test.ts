import { test, expect } from "bun:test";
import { canPlan } from "../src/download";
test("background downloads require a visible page and a suitable connection", () => {
  expect(canPlan(false, true, undefined)).toBeTrue();
  expect(canPlan(true, true)).toBeFalse();
  expect(canPlan(false, false)).toBeFalse();
  expect(canPlan(false, true, { saveData: true })).toBeFalse();
  for (const effectiveType of ["slow-2g", "2g", "3g"])
    expect(canPlan(false, true, { effectiveType })).toBeFalse();
  expect(canPlan(false, true, { effectiveType: "4g", downlink: 0.4 })).toBeFalse();
  expect(canPlan(false, true, { effectiveType: "4g", downlink: 7 })).toBeTrue();
});
