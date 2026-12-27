import { expect, test } from "bun:test";
import { selectReleaseCases } from "./release-case-selection.mjs";

const startup = () => {};
const walk = () => {};
const firstStairs = function savedStairs() {};
const secondStairs = function savedStairs() {};
const checks = [startup, firstStairs, walk, secondStairs];

test("runs the original suite by default", () => {
  expect(selectReleaseCases(checks, [])).toBe(checks);
});

test("selects exact names in suite order, including every case sharing a name", () => {
  expect(selectReleaseCases(checks, ["--only", "walk"])).toEqual([walk]);
  expect(selectReleaseCases(checks, ["--only", "walk,savedStairs,walk"])).toEqual([
    firstStairs,
    walk,
    secondStairs,
  ]);
});

test("rejects unknown names even when another name matches", () => {
  expect(() => selectReleaseCases(checks, ["--only", "walk,start"])).toThrow(
    "Unknown release case names start",
  );
});

for (const args of [
  ["--only"],
  ["--only", ""],
  ["--only", ","],
  ["--only", "walk,,startup"],
  ["--only", "walk,"],
  ["--only", ",walk"],
  ["--only", " walk"],
  ["--only", "walk, startup"],
  ["--only", "walk startup"],
  ["--only", "walk", "startup"],
  ["--only", "walk", "--only", "startup"],
  ["--only=walk"],
  ["--onyl", "walk"],
]) {
  test("rejects " + JSON.stringify(args), () => {
    expect(() => selectReleaseCases(checks, args)).toThrow();
  });
}
