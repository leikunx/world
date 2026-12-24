import { expect, test } from "bun:test";
import { join } from "node:path";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { addendum, overlay, supplementalViews, editionFor } from "./addendum";
import { assess, base } from "./assessment";
import { dataset } from "./dataset";
import { crossing, key, score } from "./score";

const candidate = join(base, "../073ac3e554aa");

test("withdrawals and additional references never change the roster or let missing evidence pass", () => {
  const data = dataset();
  const layer = addendum(data);
  const fixed = (e: (typeof data.expected)[number]) => ({
    key: key(e),
    expected: e.预期,
    critical: e.关键,
    dimension: e.维度,
  });
  expect(layer.expected.map(fixed)).toEqual(data.expected.map(fixed));
  expect(layer.changes.filter((r) => r.处理 === "撤回")).toHaveLength(7);
  expect(layer.changes.filter((r) => r.处理 === "补证")).toHaveLength(2);
  for (const r of layer.changes) {
    const row = layer.expected.find((e) => key(e) === r.固定项)!;
    const withdrawal = r.处理 === "撤回";
    expect(row.等级).toBe(withdrawal ? "E" : "A");
    if (withdrawal)
      expect(() =>
        score(layer.expected, [
          { 地点: row.地点, 编号: row.编号, 状态: "通过", 观测: "重用旧判定", 证据: "invalid" },
        ]),
      ).toThrow("不可验收");
  }
  const modified = () => ({
    版本: layer.id,
    冻结版: data.version,
    清单: data.roster,
    条目: structuredClone(layer.changes),
  });
  const wrongGrade = modified();
  wrongGrade.条目[0]!.原等级 = "B";
  expect(() => overlay(data, wrongGrade)).toThrow();
  const wrongPhoto = modified();
  wrongPhoto.条目[0]!.参照[0]!.sha256 = "1".repeat(64);
  expect(() => overlay(data, wrongPhoto)).toThrow();
  const updated = modified();
  updated.条目[0]!.原判据 = "另选较易题目";
  expect(() => overlay(data, updated)).toThrow();
  const duplicate = modified();
  duplicate.条目.push(duplicate.条目[0]!);
  expect(() => overlay(data, duplicate)).toThrow("重复修订");
}, 30000);

test("the two evidence versions and first measured improvement are independently reproducible", () => {
  const earlier = assess(join(base, "../afe801074ef6"));
  const same = assess(join(base, "../afe801074ef6-v2"));
  const result = assess(candidate);
  expect(earlier.版本).toBe(same.版本);
  expect(earlier.全校.通过).toBe(724);
  expect(same.全校.通过).toBe(722);
  expect(same.关键阻断).toEqual(["006/交互02", "R03"]);
  expect(result.清单).toEqual(earlier.清单);
  expect(result.证据摘要).toEqual(same.证据摘要);
  expect(result.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1163,
    已测: 1143,
    通过: 925,
    失败: 218,
    未验证: 237,
    模型: { 通过: 660, 应验: 690 },
  });
  expect(result.全校.保守分).toBeCloseTo(92500 / 1380, 12);
  expect(result.关键阻断).toEqual([]);
  expect(result.路线.filter((r) => r.状态 === "通过").map((r) => r.编号)).toEqual([
    "R01",
    "R02",
    "R03",
  ]);
  expect(crossing(result, null, true)).toEqual({ 跨过档位: [60], 候选档位: 60 });
  expect(crossing({ ...result, 关键阻断: ["R03"] }, null, true).候选档位).toBeNull();
  expect(crossing(result, 60, true).候选档位).toBeNull();
}, 30000);

test("candidate requires the signed-off evidence revision, extra poses and both successful legs", () => {
  const dir = mkdtempSync(join(tmpdir(), "zz-assessment-"));
  try {
    cpSync(candidate, dir, { recursive: true });
    const binding = join(dir, "证据版本.json");
    const file = join(dir, "取证.json");
    const raw = readFileSync(file, "utf8");
    rmSync(binding);
    expect(() => assess(dir)).toThrow("绑定");
    writeFileSync(binding, "{}");
    expect(() => assess(dir)).toThrow();
    cpSync(join(candidate, "证据版本.json"), binding);
    const shortened = JSON.parse(raw);
    shortened.extra.groups.pop();
    writeFileSync(file, JSON.stringify(shortened));
    expect(() => assess(dir)).toThrow();
    const failed = JSON.parse(raw);
    failed.travel.find((entry: { id: string }) => entry.id === "R03").runs[1].issue = "返程阻断";
    writeFileSync(file, JSON.stringify(failed));
    expect(() => assess(dir)).toThrow("动作未通过 R03");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);

test("packaging and startup fixes keep all reference frames, replays and decisions", () => {
  const first = assess(candidate);
  const load = (id: string) => JSON.parse(readFileSync(join(base, "..", id, "取证.json"), "utf8"));
  const { revision: initialRevision, ...before } = load("073ac3e554aa");
  for (const id of ["bc68f4dc3f17", "9bdea89323f5"]) {
    const { revision, ...captures } = load(id);
    expect(revision).toStartWith(id);
    expect(revision).not.toBe(initialRevision);
    expect(captures).toEqual(before);
    const current = assess(join(base, "..", id));
    expect(current.证据摘要).toBe(first.证据摘要);
    expect(current.明细).toEqual(first.明细);
    expect(current.路线).toEqual(first.路线);
    expect(current.全校).toEqual(first.全校);
    expect(current.关键阻断).toEqual([]);
    expect(crossing(current, null, true)).toEqual({ 跨过档位: [60], 候选档位: 60 });
  }
}, 30000);

const control = join(base, "../9bdea89323f5-v3");
test("the third photo review inherits every earlier correction and camera without moving a condition", () => {
  const data = dataset();
  const prior = addendum(data, "v2");
  const next = addendum(data, "v3");
  expect(next.changes.slice(0, prior.changes.length)).toEqual(prior.changes);
  expect(next.changes.slice(prior.changes.length).map((c) => [c.固定项, c.处理])).toEqual([
    ["004/结构01", "撤回"],
    ["007/材质02", "补证"],
    ["008/材质02", "补证"],
  ]);
  const fixed = (e: (typeof data.expected)[number]) => [key(e), e.预期, e.关键, e.维度];
  expect(next.expected.map(fixed)).toEqual(data.expected.map(fixed));
  const previous = supplementalViews(data.version, "v2");
  const combined = supplementalViews(data.version, "v3");
  expect(previous.digest).toBe("e21676bb927afccfefe170fb339e6e03270625c291eda7d956afc26fa38acff3");
  expect(combined.digest).toBe("06579bab62f2d3f268769a324ba8c857342269d2060eacc418852d6be218a70e");
  expect(Object.keys(combined.schedule)).toHaveLength(49);
  expect(Object.values(combined.schedule).flat()).toHaveLength(82);
  for (const [id, views] of Object.entries(previous.schedule)) {
    expect(combined.schedule[id]?.slice(0, views.length)).toEqual(views);
  }
  const inherited = { ...data, expected: prior.expected };
  const sheet = {
    版本: next.id,
    冻结版: data.version,
    清单: data.roster,
    继承: { 版本: prior.id, 摘要: prior.hash },
    条目: structuredClone(next.changes.slice(prior.changes.length)),
  };
  expect(overlay(inherited, sheet)).toEqual(next.expected);
  expect(() => editionFor("v3")).toThrow("未登记的证据版本");
  expect(() =>
    overlay(inherited, { ...sheet, 继承: { 版本: prior.id, 摘要: next.hash } }),
  ).toThrow();
  sheet.条目[1]!.参照[0]!.sha256 = "d".repeat(64);
  expect(() => overlay(inherited, sheet)).toThrow();
}, 30000);

test("on the live control the additional views verify just the reflection, without a new release", () => {
  const previous = assess(join(base, "../9bdea89323f5"));
  const current = assess(control);
  expect(current.版本).toEqual(previous.版本);
  expect(current.清单).toBe(previous.清单);
  expect(current.证据摘要).not.toBe(previous.证据摘要);
  expect(current.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1164,
    已测: 1145,
    通过: 926,
    失败: 219,
    未验证: 235,
    模型: { 通过: 660, 应验: 690 },
  });
  expect(current.关键阻断).toEqual([]);
  expect(current.路线).toEqual(previous.路线);
  const before = new Set(previous.明细.filter((r) => r.状态 === "通过").map(key));
  const after = new Set(current.明细.filter((r) => r.状态 === "通过").map(key));
  expect([...after].filter((k) => !before.has(k))).toEqual(["002/材质01"]);
  expect([...before].filter((k) => !after.has(k))).toEqual([]);
  expect(crossing(current, 60, true).候选档位).toBeNull();
}, 30000);

test("the latest review rejects an old schedule, a mismatched binding or a new build using v2", () => {
  const dir = mkdtempSync(join(tmpdir(), "zz-v3-"));
  try {
    cpSync(control, dir, { recursive: true });
    const link = join(dir, "证据版本.json");
    const file = join(dir, "取证.json");
    const photos = JSON.parse(readFileSync(link, "utf8"));
    const trace = JSON.parse(readFileSync(file, "utf8"));
    const old = JSON.parse(readFileSync(join(base, "../9bdea89323f5/取证.json"), "utf8"));
    expect(trace.revision).toBe(old.revision);
    expect({ ...trace, extra: undefined }).toEqual({ ...old, extra: undefined });
    writeFileSync(link, JSON.stringify({ ...photos, 摘要: "0".repeat(64) }));
    expect(() => assess(dir)).toThrow();
    cpSync(join(control, "证据版本.json"), link);
    writeFileSync(file, JSON.stringify(old));
    expect(() => assess(dir)).toThrow();
    cpSync(join(base, "../9bdea89323f5/证据版本.json"), link);
    writeFileSync(file, JSON.stringify({ ...old, revision: "a".repeat(64) }));
    expect(() => assess(dir)).toThrow("新版本须使用 v3");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
