import { expect, test } from "bun:test";
import { loadCampus } from "./score.mjs";
import { archivedProof, comparePrior } from "./prior-assessment.mjs";

const campus = loadCampus({
  verifyMedia: false,
  dataset: "c735162569120b6b32bba8dacc16f2ffb0b765659657d1e712552a317fd2ba1b",
});
const proof = archivedProof(campus);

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

// This test reads and checks the complete second dataset on disk.
test("the 80-point client and its supplemental views retain the original 2,001 cases", () => {
  const updated = loadCampus({
    verifyMedia: false,
    dataset: "28a99c60f72bd1e008d5fad9e91e5544539ee1f39fe94bf9f9813f279be799b9",
  });
  const prior = archivedProof(updated);
  const { historical, before, identical, extra, amendments, result, released } = comparePrior(
    updated,
    prior,
  );
  expect(released).toBe(80);
  expect(historical.map((s) => s.现实.通过)).toEqual([525, 526]);
  expect(before.已证实分).toBeCloseTo(29108 / 363, 11);
  expect(identical).toBe(627);
  expect(extra).toHaveLength(82);
  expect(extra.filter((row) => row.状态 === "通过")).toHaveLength(8);
  expect(amendments).toEqual([]);
  expect(result.summary.已证实分).toBeCloseTo(29213 / 363, 11);
  expect(result.summary.现实).toMatchObject({ 适用: 2001, 通过: 1590, 失败: 81, 未验证: 330 });
  expect(result.summary.正式综合分).toBeNull();
  expect(result.rows.filter((s) => s.等级 === "E")).toHaveLength(248);
  expect(() => comparePrior(updated, proof)).toThrow();
  expect(() => comparePrior(campus, prior)).toThrow();
  const changed = structuredClone(prior);
  changed.rooms[0].walk.collisions[0].ms++;
  expect(() => comparePrior(updated, changed)).toThrow();
}, 60_000);
