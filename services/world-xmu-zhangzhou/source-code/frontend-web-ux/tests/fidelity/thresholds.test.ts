import { expect, test } from "bun:test";
import { join } from "node:path";
import { assess, base } from "./assessment";
import { crossing, key } from "./score";

function pair(control: string, candidate: string) {
  const before = assess(join(base, "..", control));
  const after = assess(join(base, "..", candidate));
  expect(before.版本).not.toBe(after.版本);
  expect(before.清单).toBe(after.清单);
  expect(before.证据摘要).toBe(after.证据摘要);
  expect(before.证据摘要).toBeTruthy();
  const fixed = (r: (typeof before.明细)[number]) => [
    key(r),
    r.预期,
    r.关键,
    r.维度,
    r.等级,
    r.来源,
  ];
  expect(after.明细.map(fixed)).toEqual(before.明细.map(fixed));
  const passes = (a: typeof before) =>
    new Set(a.明细.filter((r) => r.状态 === "通过" && r.等级 !== "C").map(key));
  const current = passes(after);
  const previous = passes(before);
  return {
    before,
    after,
    current,
    gained: [...current].filter((k) => !previous.has(k)),
    lost: [...previous].filter((k) => !current.has(k)),
  };
}

test("residence and access work clears 70 once against the same live control and original roster", () => {
  const { before, after, current, gained, lost } = pair("9bdea89323f5-v3", "dc6407486314");
  expect(before.全校.通过).toBe(926);
  expect(after.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1164,
    已测: 1140,
    通过: 975,
    失败: 165,
    未验证: 240,
    模型: { 通过: 576, 应验: 690 },
  });
  expect(after.全校.保守分).toBeCloseTo(97500 / 1380, 12);
  expect(after.关键阻断).toEqual([]);
  expect(after.路线.filter((r) => r.状态 === "通过").map((r) => r.编号)).toEqual([
    "R01",
    "R02",
    "R03",
  ]);
  expect(gained).toHaveLength(50);
  expect(lost).toEqual(["109/结构02"]);
  for (const id of [
    "002/环境02",
    "004/结构01",
    "043/结构01",
    "047/结构02",
    "108/材质01",
    "109/材质01",
    "123/空间01",
    "127/结构01",
    "131/结构02",
  ])
    expect(current.has(id), id).toBe(false);
  expect(crossing(after, 60, true)).toEqual({ 跨过档位: [70], 候选档位: 70 });
  expect(crossing(after, 70, true).候选档位).toBeNull();
  expect(crossing(after, 60, false).候选档位).toBeNull();
  expect(crossing({ ...after, 关键阻断: ["R01"] }, 60, true).候选档位).toBeNull();
}, 30000);

test("the western roads and teaching district clear 75, retaining the original wall and tunnel failures", () => {
  const { before, after, current, gained, lost } = pair("dc6407486314-v4", "401cf5b1cff9");
  expect(before.全校.通过).toBe(976);
  expect(after.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1170,
    已测: 1146,
    通过: 1037,
    失败: 109,
    未验证: 234,
    模型: { 通过: 538, 应验: 690 },
  });
  expect(after.全校.保守分).toBeCloseTo(103700 / 1380, 12);
  expect(after.关键阻断).toEqual([]);
  expect(after.明细.filter((r) => r.关键 && r.维度 === "交互")).toHaveLength(32);
  expect(after.路线.filter((r) => r.状态 === "通过").map((r) => r.编号)).toEqual([
    "R01",
    "R02",
    "R03",
  ]);
  expect(gained).toHaveLength(65);
  expect(lost).toEqual(["021/交互01", "021/交互02", "048/交互01", "048/交互02"]);
  for (const id of [
    "021/环境02",
    "022/结构01",
    "022/空间01",
    "048/材质01",
    "048/材质02",
    "056/交互02",
    "088/交互01",
    "088/交互02",
    "089/结构01",
    "093/交互01",
    "093/交互02",
    "095/环境02",
    "112/交互01",
    "115/交互02",
  ])
    expect(current.has(id), id).toBe(false);
  for (const id of ["061/材质01", "061/交互01", "088/材质01", "093/结构02", "112/交互02"])
    expect(gained).toContain(id);
  expect(crossing(after, 70, true)).toEqual({ 跨过档位: [75], 候选档位: 75 });
  expect(crossing(after, 75, true).候选档位).toBeNull();
  expect(crossing(after, 70, false).候选档位).toBeNull();
  expect(crossing({ ...after, 关键阻断: ["R03"] }, 70, true).候选档位).toBeNull();
}, 30000);

test("quicker entry preserves all results, including unavailable and failed observations", () => {
  const { before, after, gained, lost } = pair("401cf5b1cff9", "0c6ecc94d9a5");
  expect(after.全校).toEqual(before.全校);
  expect(after.明细.map((i) => i.状态)).toEqual(before.明细.map((i) => i.状态));
  expect(after.路线).toEqual(before.路线);
  expect(after.关键阻断).toEqual([]);
  expect(gained).toEqual([]);
  expect(lost).toEqual([]);
  expect(crossing(after, 70, true)).toEqual({ 跨过档位: [75], 候选档位: 75 });
  expect(crossing(after, 75, true).候选档位).toBeNull();
}, 30000);
