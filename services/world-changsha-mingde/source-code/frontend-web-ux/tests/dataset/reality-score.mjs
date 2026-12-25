// A place gets 1/N of the total, each of its five dimensions gets 1/5.
// Keep unsupported and unobserved items in the denominator. Compare exact
// integer ratios against tenths, including the last 99.9 milestone.
import assert from "node:assert/strict";
import { dimensions, proof } from "./reality-contract.mjs";

export const milestones = [
  60, 70, 75, 80, 85, 87, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.1, 99.2, 99.3, 99.4, 99.5,
  99.6, 99.7, 99.8, 99.9,
];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a / gcd(a, b)) * b;
const passed = (r) => r.状态 === "通过";
const supported = (r) => proof.has(r.等级);
const tested = (r) => r.状态 === "通过" || r.状态 === "失败";
export function threshold(n, d) {
  assert(
    Number.isSafeInteger(n * 1000) && Number.isSafeInteger(d * 1000) && n >= 0 && d > 0 && d >= n,
  );
  return milestones.filter((m) => n * 1000 >= Math.round(m * 10) * d);
}

export function completeReview(survey, observations) {
  const remaining = new Map(survey.rows.map((row) => [row.编号, row]));
  const evaluated = new Map();
  for (const obs of observations) {
    const row = remaining.get(obs.编号);
    assert(row, "Unexpected or duplicate result " + obs.编号);
    assert(["通过", "失败", "未验证"].includes(obs.状态), obs.编号);
    assert(typeof obs.依据 === "string" && obs.依据.trim(), obs.编号);
    if (tested(obs)) {
      assert(supported(row), "No real-world evidence: " + obs.编号);
      assert(Array.isArray(obs.取景) && obs.取景.length > 0, obs.编号);
      for (const id of obs.取景) {
        assert(
          survey.cameras.some((c) => c.编号 === id),
          id,
        );
      }
      if (row.维度 === "交互") assert.deepEqual(obs.路线, row.路线, obs.编号);
    }
    evaluated.set(row.编号, { ...row, 状态: obs.状态, 依据: obs.依据, 取景: obs.取景 || [] });
    remaining.delete(obs.编号);
  }
  // The report never loses an unexecuted check, even for a partial run.
  return survey.rows.map(
    (row) =>
      evaluated.get(row.编号) ?? {
        ...row,
        状态: "未验证",
        取景: [],
        依据: supported(row) ? "缺少已复核的运行记录" : "缺少适用于现状的独立依据",
      },
  );
}

export function scoreReality(rows) {
  const sites = new Map(),
    seen = new Set();
  for (const r of rows) {
    assert(
      !seen.has(r.编号) &&
        dimensions.includes(r.维度) &&
        ["通过", "失败", "未验证"].includes(r.状态),
    );
    assert(supported(r) || !tested(r));
    seen.add(r.编号);
    if (!sites.has(r.地点)) sites.set(r.地点, new Map(dimensions.map((d) => [d, []])));
    sites.get(r.地点).get(r.维度).push(r);
  }
  const groups = [...sites.values()].flatMap((m) => [...m.values()]);
  assert(groups.length && groups.every((v) => v.length), "Empty dimension");
  const weight = groups.map((v) => v.length).reduce(lcm, 1);
  const count = (subset, f) =>
    subset.reduce((t, v) => t + v.filter(f).length * (weight / v.length), 0);
  function summarize(subset) {
    const part = subset.flat(),
      n = count(subset, passed),
      d = subset.length * weight;
    assert(Number.isSafeInteger(d * 1000));
    return {
      总项: part.length,
      有据: part.filter(supported).length,
      已测: part.filter(tested).length,
      通过: part.filter(passed).length,
      失败: part.filter((x) => x.状态 === "失败").length,
      未验: part.filter((x) => x.状态 === "未验证").length,
      已证分: (100 * n) / d,
      分数比: [n, d],
      证据上限: (100 * count(subset, supported)) / d,
      计权覆盖: (100 * count(subset, tested)) / d,
    };
  }
  const all = summarize(groups);
  return {
    全校: all,
    达到分档: threshold(...all.分数比),
    维度: Object.fromEntries(
      dimensions.map((d) => [d, summarize([...sites.values()].map((s) => s.get(d)))]),
    ),
    地点: Object.fromEntries(
      [...sites].map(([id, s]) => [
        id,
        {
          ...summarize([...s.values()]),
          分项: Object.fromEntries([...s].map(([k, v]) => [k, summarize([v])])),
        },
      ]),
    ),
  };
}
