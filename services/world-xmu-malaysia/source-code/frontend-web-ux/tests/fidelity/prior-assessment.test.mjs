import { expect, test } from "bun:test";
import { loadCampus } from "./score.mjs";
import { archivedProof, comparePrior } from "./prior-assessment.mjs";

const campus = loadCampus({ verifyMedia: false });
const proof = archivedProof();

test("the paired 75 run preserves historical scores and counts only newly visible evidence", () => {
  const { historical, before, identical, extra, amendments, result } = comparePrior(campus, proof);
  expect(historical.map((s) => s.现实.通过)).toEqual([525, 526]);
  expect(before.已证实分).toBeCloseTo(27278 / 363, 11);
  expect(identical).toBe(248);
  expect(extra).toHaveLength(75);
  expect(extra.filter((row) => row.状态 === "通过")).toHaveLength(15);
  expect(amendments.map((s) => [s.原记录.状态, s.复核.状态])).toEqual([
    ["通过", "未验证"],
    ["未验证", "通过"],
  ]);
  expect(result.summary.已证实分).toBeCloseTo(687200 / 9075, 11);
  expect(result.summary.现实).toMatchObject({ 适用: 2001, 通过: 1519, 失败: 78, 未验证: 404 });
  expect(result.summary.正式综合分).toBeNull();
  expect(result.rows.filter((s) => s.等级 === "E")).toHaveLength(330);
});
test("a different client, missing room, substituted photograph or shifted walk invalidates the comparison", () => {
  for (const change of [
    (a) => (a.client = "0".repeat(64)),
    (a) => (a.source = "0".repeat(64)),
    (a) => (a.browser += " changed"),
    (a) => (a.dataset = "0".repeat(64)),
    (a) => a.rooms.pop(),
    (a) => (a.rooms[0].cameras[0].transform[2][3] += 0.3),
    (a) => (a.evidence["061-VT008"] = a.evidence["062-VT011"]),
    (a) => a.rooms[0].walk.collisions[1].ms++,
    (a) => (a.rooms[0].walk.collisions[1].clearance += 0.001),
    (a) => a.supplement.pairs.pop(),
    (a) => (a.supplement.pairs[0].angles[0] += 2),
    (a) => (a.supplement.pairs[0].transform[1][3] += 0.002),
    (a) => (a.supplement.ratings["241"]["动作-1"][0] = "通过"),
    (a) => delete a.evidence["071-ceiling"],
    (a) => delete a.evidence["rooms.json"],
    (a) => (a.evidence["walk-071"] = "invalid"),
  ]) {
    const altered = structuredClone(proof);
    change(altered);
    expect(() => comparePrior(campus, altered)).toThrow();
  }
});
