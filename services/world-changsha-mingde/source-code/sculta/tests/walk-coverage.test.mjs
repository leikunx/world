import { expect, test } from "bun:test";
import { inspectWalkingViews } from "./walk-coverage.mjs";

const survey = new Map([
  ["034-06", { 位置: [110, 2.05, 7.6], 眼高: 1.7 }],
  ["035-06", { 位置: [20, 4, 10], 眼高: 1.7, 楼层偏移: 2 }],
]);
const raised = { id: "034-06", stand: true, surface: 1.423 };
const seen = { "035-06": {} };

test("a rejected eye is diagnosed separately and cannot stand in for an actual frame", () => {
  const report = inspectWalkingViews(survey, seen, { n: 1, rejected: [raised] });
  expect(report.absent).toEqual([]);
  expect(report.rejected[0].delta).toBeCloseTo(1.073, 6);
  const blocked = { id: "035-06", stand: false, surface: 0.3 };
  const both = inspectWalkingViews(survey, {}, { n: 0, rejected: [raised, blocked] });
  expect(both.rejected[1].delta).toBeCloseTo(0, 8);
  expect(both.rejected[1].stand).toBe(false);
  expect(inspectWalkingViews(survey, seen, { n: 1 }).absent).toEqual(["034-06"]);
  expect(inspectWalkingViews(survey, { ...seen, "034-06": {} }, { n: 2 })).toEqual({
    absent: [],
    rejected: [],
  });
});

test("duplicate, unknown, invalid or in-tolerance rejection records cannot hide missing frames", () => {
  for (const rejected of [
    [raised, raised],
    [{ ...raised, id: "035-06" }],
    [{ ...raised, id: "000-04" }],
    [{ ...raised, surface: null }],
    [{ ...raised, stand: 0 }],
    [{ ...raised, surface: 0.36 }],
  ]) {
    expect(() => inspectWalkingViews(survey, seen, { n: 1, rejected })).toThrow();
  }
  expect(() => inspectWalkingViews(survey, seen, { n: 2, rejected: [raised] })).toThrow();
  expect(() => inspectWalkingViews(survey, { xxx: {} }, { n: 1 })).toThrow();
});
