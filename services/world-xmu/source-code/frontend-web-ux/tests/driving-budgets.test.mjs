import { expect, test } from "bun:test";
import { AssertionError } from "node:assert";
import { readFileSync } from "node:fs";
import { checkDesktopMaterials, checkTouchInitial, checkTouchTotal } from "./driving-budgets.mjs";

for (const [metric, limit, check] of [
  ["initial", 700000, checkTouchInitial],
  ["bytes", 2100000, checkTouchTotal],
  ["materialTime", 13000, checkDesktopMaterials],
]) {
  test(`Siming driving checks ${metric} strictly on each round`, () => {
    const round = (value) => check({ entered: 1700, [metric]: value });
    round(limit - 1);
    expect(() => round(limit)).toThrow(AssertionError);
    round(limit - 1);
    expect(() => round(limit + 1)).toThrow(AssertionError);
  });
}

test("touch needs a measured transfer and desktop materials must follow entry", () => {
  expect(() => checkTouchInitial({ initial: 0 })).toThrow(AssertionError);
  expect(() => checkDesktopMaterials({ entered: 1700, materialTime: 1700 })).toThrow(
    AssertionError,
  );
});

test("only the Siming driving probes import the driving budgets", () => {
  const parser = new Bun.Transpiler({ loader: "js" });
  function usesDrivingBudgets(file) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    return parser.scanImports(source).some(({ path }) => path === "./driving-budgets.mjs");
  }
  expect(usesDrivingBudgets("./cold-load.mjs")).toBe(true);
  expect(usesDrivingBudgets("./desktop-load.mjs")).toBe(true);
  expect(usesDrivingBudgets("./campus-load.mjs")).toBe(false);
  expect(usesDrivingBudgets("./campus-cold.mjs")).toBe(false);
  expect(usesDrivingBudgets("./live-load.mjs")).toBe(false);
});
