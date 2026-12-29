import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { auditGround, compareStages, checkSource } from "./spatial-ground.mjs";
import data from "../../../data/survey/spatial/ground-source.json";

test("完整游戏地形按厘米还原，保留零高，未测误差为空", () => {
  const report = auditGround();
  expect(report.count).toBe((data.source.grid.cols + 1) * (data.source.grid.rows + 1));
  expect(report.decoded.zeroCount).toBe(128105);
  expect(report.rangeM).toEqual([0, 205.51]);
  expect(report.field.verticalErrorM).toBeNull();
  for (const { changed, aboveCm, largest } of report.pairs) {
    expect(changed).toBeLessThanOrEqual(report.count);
    expect(aboveCm).toBeLessThanOrEqual(changed);
    expect(largest === null).toBe(changed === 0);
  }
});

test("上游产品与处理脚本能在原记录核对，拒绝混用测量字段、粒度和版本", () => {
  const base = new URL("../../../", import.meta.url);
  const bytes = readFileSync(new URL(data.source.path, base));
  const notes = readFileSync(new URL(data.upstream.record, base), "utf8");
  expect(notes).toContain(data.upstream.locator);
  for (const { source, terms } of data.upstream.products) {
    expect(notes).toContain(source);
    expect(notes).toContain(terms);
  }
  for (const file of data.upstream.pipeline)
    expect(readFileSync(new URL(file, base), "utf8").length).toBeGreaterThan(0);
  for (const mutate of [
    (d) => {
      d.field.surveyed = true;
    },
    (d) => {
      d.field.verticalErrorM = 0;
    },
    (d) => {
      d.zeroY = "EGM2008";
    },
    (d) => {
      d.source.grid.step = 0.2;
    },
    (d) => {
      d.source.grade = "A";
    },
    (d) => {
      d.stages.reverse();
    },
  ]) {
    const other = structuredClone(data);
    mutate(other);
    expect(() => checkSource(other, bytes)).toThrow();
  }
  const copy = Buffer.from(bytes);
  copy[0] ^= 1;
  expect(() => checkSource(data, copy)).toThrow("source mismatch");
});

test("相反修正可以抵消，不能把各阶段变化数相加", () => {
  const spec = { x: -2, z: 0, step: 2, cols: 1, rows: 1 };
  const readers = {
    decoded: () => 0,
    adjusted: (x) => x,
    grid: (x) => x,
    terrain: (_x, z) => (z === 2 ? -3 : 0),
  };
  const { count, pairs } = compareStages(spec, readers);
  expect(count).toBe(4);
  expect(pairs.map((x) => x.changed)).toEqual([2, 0, 3, 2]);
  expect(pairs[3].largest).toEqual({ xz: [-2, 2], deltaM: -3 });
  expect(() => compareStages(spec, { ...readers, grid: () => null })).toThrow("Missing height");
  expect(() => compareStages({ ...spec, step: 0 }, readers)).toThrow("Invalid grid");
});
