import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { addendum, overlay, supplementalViews } from "./addendum";
import { assess, base } from "./assessment";
import { dataset, service } from "./dataset";
import { key } from "./score";

const original = join(base, "../0c6ecc94d9a5-v5");
const repaired = original + ".1";
const withdrawn = ["011/材质02", "084/结构02", "084/材质01"];
test("three incorrect photo attributions cost credit and never change the fixed exam or frame sequence", () => {
  const doc = dataset();
  const before = addendum(doc, "v5"),
    after = addendum(doc, "v5.1");
  expect(after.hash).toBe("616b11ff2d4183319816abf2f94664339bc74f980582b35002ab1503c31c5846");
  expect(after.changes.slice(0, before.changes.length)).toEqual(before.changes);
  expect(after.changes.slice(before.changes.length).map((r) => r.固定项)).toEqual(withdrawn);
  expect(supplementalViews(doc.version, "v5.1")).toEqual(supplementalViews(doc.version, "v5"));
  const fixed = before.expected.map((r) =>
    withdrawn.includes(key(r)) ? { ...r, 等级: "E" as const, 来源: "撤回 " + r.来源 } : r,
  );
  expect(after.expected).toEqual(fixed);
  const layer = JSON.parse(
    readFileSync(join(service, "test/supplements/v5.1/证据复核.json"), "utf8"),
  );
  layer.条目[0].处理 = "补证";
  expect(() => overlay({ ...doc, expected: before.expected }, layer)).toThrow("本版只撤回");
  layer.条目[0].处理 = "撤回";
  layer.条目[0].原判据 += "。";
  expect(() => overlay({ ...doc, expected: before.expected }, layer)).toThrow();
}, 30000);

test("the same 75 build loses one night colour credit and receives none for missing or inconclusive evidence", () => {
  const a = assess(original),
    b = assess(repaired);
  expect(a.版本).toBe(b.版本);
  expect(a.清单).toBe(b.清单);
  expect(b.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1204,
    已测: 1179,
    通过: 1042,
    失败: 137,
    未验证: 201,
  });
  expect(b.路线).toEqual(a.路线);
  expect(readFileSync(join(original, "取证.json"), "utf8")).toBe(
    readFileSync(join(repaired, "取证.json"), "utf8"),
  );
  const changed = b.明细.filter((r, i) => r.状态 !== a.明细[i]!.状态);
  expect(changed.map(key).sort()).toEqual([...withdrawn, "083/材质02"].sort());
  expect(changed.every((r) => r.状态 === "未验证")).toBe(true);
}, 30000);

test("a new revision cannot opt out of the source corrections", () => {
  const dir = mkdtempSync(join(tmpdir(), "zz-source-"));
  try {
    cpSync(original, dir, { recursive: true });
    const record = join(dir, "取证.json");
    const r = JSON.parse(readFileSync(record, "utf8"));
    writeFileSync(record, JSON.stringify({ ...r, revision: "7".repeat(64) }));
    expect(() => assess(dir)).toThrow("v5.1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
