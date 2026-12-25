import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { decision, loadCampus, summarize, thresholds } from "./score.mjs";
import { restore } from "./replay.mjs";

const row = (地点, 编号, 维度 = "结构", 等级 = "A") => ({
  地点,
  编号,
  维度,
  等级,
  来源: "test",
  预期: "test",
});
const observed = ({ 地点, 编号 }, 状态 = "通过") => ({
  地点,
  编号,
  状态,
  证据: "frame.png",
  说明: "核对实际画面",
});
test("places and dimensions have equal weight independent of the number of assertions", () => {
  const cases = [
    row("001", "A"),
    row("001", "B"),
    row("001", "C", "空间"),
    row("002", "D", "结构", "E"),
    row("002", "F", "结构", "C"),
  ];
  const pass = [observed(cases[0]), observed(cases[2]), observed(cases[4])];
  const { summary, details } = summarize(cases, pass);
  expect(details.map((d) => d.已证实分)).toEqual([75, 0]);
  expect(summary.已证实分).toBe(37.5);
  expect(summary.正式综合分).toBeNull();
  expect(summary.现实.覆盖率).toBe(50);
  expect(summary.模型.已测通过率).toBe(100);
  expect(summary.现有等级理论上限).toBe(50);
  const complete = summarize(cases.slice(0, 3), [...pass.slice(0, 2), observed(cases[1], "失败")]);
  expect(complete.summary.正式综合分).toBe(75);
});
test("unverified sources, invalid thresholds and duplicated observations cannot confer credit", () => {
  const a = { ...row("001", "A"), 下限: 0.9, 判法: "固定格" };
  const e = row("001", "未知", "交互", "E");
  const ok = { ...observed(a), 实测: 0.9 };
  expect(() => summarize([a], [{ ...ok, 实测: 0.89999 }])).toThrow();
  expect(() => summarize([a], [{ ...ok, 实测: 1.001 }])).toThrow();
  expect(() => summarize([a], [{ ...ok, 证据: "" }])).toThrow();
  expect(() => summarize([a], [ok, ok])).toThrow();
  expect(() => summarize([a], [observed(e)])).toThrow();
  expect(() => summarize([e], [observed(e)])).toThrow();
  expect(() => summarize([e], [observed(e, "失败")])).toThrow();
  expect(() => summarize([a], [{ ...ok, 等级: "A" }])).toThrow();
  expect(() => summarize([a], [{ ...ok, 状态: "不适用" }])).toThrow();
});
const ready = { changed: true, corePassed: true, checksPassed: true };
test("baseline, crossing multiple milestones, delayed publication and later regressions", () => {
  expect(decision({ current: [76, 1], ...ready })).toMatchObject({ 可发布: null, 跨档: [] });
  expect(decision({ baseline: [76, 1], current: [79, 1], ...ready })).toMatchObject({
    可发布: null,
    跨档: [],
  });
  const jump = { baseline: [76, 1], peak: [898, 10], released: 87, current: [922, 10], ...ready };
  expect(decision(jump)).toMatchObject({ 跨档: [90, 91, 92], 待发布: 92, 可发布: 92 });
  for (const flag of Object.keys(ready)) {
    expect(decision({ ...jump, [flag]: false })).toMatchObject({
      跨档: [90, 91, 92],
      待发布: 92,
      可发布: null,
    });
  }
  expect(decision({ ...jump, peak: [922, 10], current: [921, 10] })).toMatchObject({
    跨档: [],
    可发布: 92,
  });
  expect(decision({ ...jump, peak: [922, 10], released: 92, current: [912, 10] })).toMatchObject({
    跨档: [],
    可发布: null,
  });
  expect(() => decision({ ...jump, released: 93 })).toThrow();
  expect(() => decision({ ...jump, peak: [70, 1] })).toThrow();
});
test("all 25 gates use exact ratios, including decimal milestones displayed rounded", () => {
  expect(thresholds).toEqual([
    60, 70, 75, 80, 85, 87, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.1, 99.2, 99.3, 99.4, 99.5,
    99.6, 99.7, 99.8, 99.9,
  ]);
  for (const threshold of thresholds) {
    const v = BigInt(Math.round(threshold * 10)) * 100000000000000000000n;
    const score = (n) => [String(n), "1000000000000000000000"];
    const baseline = score(v - 1n);
    expect(decision({ baseline, current: baseline, ...ready }).可发布).toBeNull();
    expect(decision({ baseline, current: score(v), ...ready })).toMatchObject({
      跨档: [threshold],
      可发布: threshold,
    });
  }
});
test("recompute the archived production score without unlicensed reference pixels", () => {
  const run = JSON.parse(
    readFileSync(new URL("../../../../not-code/验收/首测/观测.json", import.meta.url)),
  );
  const live = loadCampus({ verifyMedia: false, dataset: run.dataset });
  const { observations } = restore(run, live);
  const { summary, details } = summarize(live.cases, observations);
  expect(run.version).toBe("e87827ce0e7e3e1a7900f09af0abc2865b90c09d");
  expect(summary.地点数).toBe(242);
  expect(summary.现实).toMatchObject({ 适用: 2001, 通过: 525, 失败: 54, 未验证: 1422 });
  expect(summary.模型).toMatchObject({ 适用: 211, 通过: 211 });
  expect(summary.正式综合分).toBeNull();
  expect(summary.已证实分).toBeCloseTo(6878 / 363, 11);
  expect(details.every((p) => Object.keys(p.维度).length === 5)).toBe(true);
  expect(run.routes.flatMap((t) => t.路段)).toHaveLength(118);
  expect(run.routes.filter((t) => t.核心)).toHaveLength(4);
  expect(run.search.filter((s) => !s.matched).map((s) => s.q)).toEqual(["B1", "b1"]);
  expect(() => restore({ ...run, dataset: "wrong" }, live)).toThrow();
}, 45000);
