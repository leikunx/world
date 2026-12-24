import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addendum, overlay, supplementalViews } from "./addendum";
import { assess, base } from "./assessment";
import { dataset, hash, service } from "./dataset";
import { crossing, key } from "./score";

const previous = join(base, "../dc6407486314");
const control = previous + "-v4";

test("v4 adds only six attributed observations and keeps the entire outdoor exam", () => {
  const data = dataset();
  const v3 = addendum(data, "v3");
  const v4 = addendum(data, "v4");
  expect(v4.hash).toBe("84d568c67e81542f433601cc5cef77839a618c434604a585cde3e7e1c86ae98a");
  const expected = [
    "048/材质01",
    "048/材质02",
    "061/材质01",
    "088/材质01",
    "093/结构02",
    "112/材质01",
  ];
  expect(v4.changes.slice(0, v3.changes.length)).toEqual(v3.changes);
  const updates = v4.changes.slice(v3.changes.length);
  expect(updates.map((c) => c.固定项)).toEqual(expected);
  const prior = new Map(v3.expected.map((e) => [key(e), e]));
  expect(v4.expected.map(key)).toEqual(v3.expected.map(key));
  for (const row of v4.expected) {
    const old = prior.get(key(row))!;
    if (!expected.includes(key(row))) {
      expect(row).toEqual(old);
      continue;
    }
    expect(old.等级).toBe("E");
    expect(row.等级).toBe("A");
    expect({ ...old, 等级: row.等级, 来源: row.来源 }).toEqual(row);
  }
  const change = {
    版本: v4.id,
    冻结版: data.version,
    清单: data.roster,
    继承: { 版本: v3.id, 摘要: v3.hash },
    条目: structuredClone(updates),
  };
  const inherited = { ...data, expected: v3.expected };
  expect(overlay(inherited, change)).toEqual(v4.expected);
  expect(() => overlay(inherited, { ...change, 继承: undefined })).toThrow();
  change.条目[2]!.参照[0]!.原图 += "?other";
  expect(() => overlay(inherited, change)).toThrow();
}, 30000);

test("all former poses survive v4 and the 102 new poses have a frozen digest", () => {
  const { version } = dataset();
  const before = supplementalViews(version, "v3");
  const combined = supplementalViews(version, "v4");
  const filename = join(service, "test/supplements/v4/补充视角.json");
  expect(hash(readFileSync(filename))).toBe(
    "00c9535998d52a258b1bd64fc366f9080710d128b3a7b92fa9449f6446b4582a",
  );
  expect(combined.digest).toBe("124ceb8ae88237235d19e406d6bff12403e7db2b8178252adb2f805a6ab8d520");
  expect(Object.keys(combined.schedule)).toHaveLength(84);
  expect(Object.values(combined.schedule).flat()).toHaveLength(184);
  for (const [id, views] of Object.entries(before.schedule)) {
    expect(combined.schedule[id]?.slice(0, views.length)).toEqual(views);
  }
}, 30000);

test("control is the live 70 source, only 112/材质01 earns new credit", () => {
  const old = assess(previous);
  const current = assess(control);
  expect(current.版本).toBe(old.版本);
  expect(current.清单).toBe(old.清单);
  expect(current.证据摘要).not.toBe(old.证据摘要);
  expect(current.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1170,
    已测: 1146,
    通过: 976,
    失败: 170,
    未验证: 234,
    模型: { 应验: 690, 通过: 576 },
  });
  expect(current.关键阻断).toEqual([]);
  expect(current.路线).toEqual(old.路线);
  const oldCredit = new Set(old.明细.filter((r) => r.状态 === "通过").map(key));
  const newCredit = new Set(current.明细.filter((r) => r.状态 === "通过").map(key));
  expect([...newCredit].filter((id) => !oldCredit.has(id))).toEqual(["112/材质01"]);
  expect([...oldCredit].filter((id) => !newCredit.has(id))).toEqual([]);
  expect(crossing(current, 70, true).候选档位).toBeNull();
}, 30000);

test("a new build cannot reuse v3 or a partial capture", () => {
  const dir = mkdtempSync(join(tmpdir(), "zz-v4-"));
  try {
    cpSync(control, dir, { recursive: true });
    const file = join(dir, "取证.json");
    const old = JSON.parse(readFileSync(join(previous, "取证.json"), "utf8"));
    const record = JSON.parse(readFileSync(file, "utf8"));
    expect({ ...old, extra: undefined }).toEqual({ ...record, extra: undefined });
    writeFileSync(file, JSON.stringify(old));
    expect(() => assess(dir)).toThrow();
    record.extra.groups[0].count--;
    writeFileSync(file, JSON.stringify(record));
    expect(() => assess(dir)).toThrow();
    cpSync(join(previous, "证据版本.json"), join(dir, "证据版本.json"));
    writeFileSync(file, JSON.stringify({ ...old, revision: "a".repeat(64) }));
    expect(() => assess(dir)).toThrow("新版本须使用 v4");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
