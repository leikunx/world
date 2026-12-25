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

test("the fourth pass clears 80 once under the corrected evidence, with old deficits intact", () => {
  const { before, after, current, gained, lost } = pair("0c6ecc94d9a5-v5.1", "a5e92dba0b2a");
  expect(before.全校.通过).toBe(1042);
  expect(after.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1204,
    已测: 1186,
    通过: 1105,
    失败: 81,
    未验证: 194,
    模型: { 应验: 690, 通过: 441 },
    五维: {
      结构: { 应验: 276, 通过: 227 },
      材质: { 应验: 276, 通过: 135 },
      环境: { 应验: 276, 通过: 264 },
      交互: { 应验: 276, 通过: 211 },
      空间: { 应验: 276, 通过: 268 },
    },
  });
  expect(after.全校.保守分).toBeCloseTo(110500 / 1380, 12);
  expect(after.关键阻断).toEqual([]);
  expect(after.明细.filter((r) => r.关键 && r.维度 === "交互" && r.状态 === "通过")).toHaveLength(
    32,
  );
  expect(after.路线.filter((r) => r.状态 === "通过").map((r) => r.编号)).toEqual([
    "R01",
    "R02",
    "R03",
  ]);
  expect(gained).toHaveLength(63);
  expect(lost).toEqual([]);
  const changed = before.明细.filter((r) => gained.includes(key(r)));
  expect(changed.filter((r) => r.状态 === "失败")).toHaveLength(56);
  expect(changed.filter((r) => r.状态 === "未验证")).toHaveLength(7);
  for (const id of [
    "011/结构02",
    "022/空间01",
    "027/交互02",
    "044/交互02",
    "071/材质01",
    "084/材质02",
    "107/交互01",
    "120/材质02",
    "131/环境01",
  ])
    expect(gained).toContain(id);
  for (const id of [
    "011/材质02",
    "014/交互01",
    "028/交互01",
    "043/结构01",
    "056/交互02",
    "071/交互02",
    "073/材质01",
    "073/材质02",
    "083/材质02",
    "084/结构02",
    "084/材质01",
    "107/环境02",
    "118/材质01",
    "119/材质02",
    "123/空间01",
  ])
    expect(current.has(id), id).toBe(false);
  expect(crossing(after, 75, true)).toEqual({ 跨过档位: [80], 候选档位: 80 });
  expect(crossing(after, 80, true).候选档位).toBeNull();
  expect(crossing(after, 75, false).候选档位).toBeNull();
  expect(crossing({ ...after, 关键阻断: ["R03"] }, 75, true).候选档位).toBeNull();
}, 30000);

test("deck planting and loading repairs preserve the frozen assessment", () => {
  const { before, after, gained, lost } = pair("681c1571fcf2", "a5e92dba0b2a");
  expect(before.全校).toEqual(after.全校);
  // The image receipts must change for the two corrected decks and only
  // the route through them. Physical replays and grades stay unchanged.
  const fix = after.路线.find((r) => r.编号 === "R03")!;
  const prev = before.路线.find((r) => r.编号 === "R03")!;
  expect(fix.证据).not.toBe(prev.证据);
  expect(after.路线).toEqual(before.路线.map((r) => (r === prev ? { ...r, 证据: fix.证据 } : r)));
  const touched = after.明细.filter((r, i) => r.证据 !== before.明细[i]!.证据);
  expect(touched.filter((r) => r.地点 !== "055").map(key)).toEqual(["054/交互01", "054/交互02"]);
  expect(touched.filter((r) => r.地点 === "055")).toHaveLength(15);
  expect(before.明细.map((r) => r.状态)).toEqual(after.明细.map((r) => r.状态));
  expect(gained).toEqual([]);
  expect(lost).toEqual([]);
  expect(after.关键阻断).toEqual([]);
}, 30000);

test("row compression retains every image and trajectory receipt and qualifies only for 80", () => {
  const { before, after, gained, lost } = pair("a5e92dba0b2a", "1bc4468e328f");
  expect(after.全校).toEqual(before.全校);
  expect(after.明细).toEqual(before.明细);
  expect(after.路线).toEqual(before.路线);
  expect(after.关键阻断).toEqual([]);
  expect(gained).toEqual([]);
  expect(lost).toEqual([]);
  expect(crossing(after, 75, true)).toEqual({ 跨过档位: [80], 候选档位: 80 });
  expect(crossing(after, 80, true).候选档位).toBeNull();
  expect(crossing(after, 75, false).候选档位).toBeNull();
}, 30000);

test("suspending input does not change the original views, replays or conservative assessment", () => {
  const { before, after, gained, lost } = pair("1bc4468e328f", "4b09ab5fd489");
  expect(after.明细).toEqual(before.明细);
  expect(after.全校).toEqual(before.全校);
  expect(after.路线).toEqual(before.路线);
  expect(after.关键阻断).toEqual([]);
  expect(gained).toEqual([]);
  expect(lost).toEqual([]);
  expect(crossing(after, 75, true)).toEqual({ 跨过档位: [80], 候选档位: 80 });
  expect(crossing(after, 80, true).候选档位).toBeNull();
  expect(crossing(after, 75, false).候选档位).toBeNull();
}, 30000);
