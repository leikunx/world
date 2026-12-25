import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadCampus, decision, summarize } from "./score.mjs";
import { restore } from "./replay.mjs";
import { comparePrior, archivedProof } from "./prior-assessment.mjs";
import { fileHash } from "./verify-journeys.mjs";

const greater = ([a, b], [c, d]) => BigInt(a) * BigInt(d) > BigInt(c) * BigInt(b);
export function pairedDecision({
  baseline,
  published,
  paired,
  released,
  current,
  newClient,
  corePassed,
  checksPassed,
}) {
  const peak = greater(published, paired) ? published : paired;
  return decision({
    baseline,
    peak,
    released,
    current,
    changed: newClient === true && greater(current, peak),
    corePassed: corePassed === true,
    checksPassed: checksPassed === true,
  });
}

const sha = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
export function assessRoutes(live, run, review) {
  assert.equal(review.html, run.html);
  assert.equal(review.dataset, run.dataset);
  assert.deepEqual(
    run.routes.map((s) => s.路线),
    live.routes.map((s) => s.编号),
  );
  const expected = new Set(),
    blocked = [],
    other = [];
  let core = 0,
    maxAngle = 0;
  for (const [i, r] of run.routes.entries()) {
    const route = live.routes[i];
    assert.equal(r.核心, route.核心);
    assert(sha(r.文件) && r.文件 === run.evidence[r.路线] && sha(r.起点) && sha(r.恢复));
    let next = 1,
      at = 0;
    for (const back of [false, true]) {
      for (const edge of back ? [...route.路段].reverse() : route.路段) {
        const name = edge.编号 + (back ? "-back" : "-out"),
          leg = r.路段[at++];
        assert.equal(leg.方向, name);
        assert(!expected.has(name));
        expected.add(name);
        assert(sha(leg.画面) && leg.米 > 0 && leg.终点误差米 >= 0 && leg.终点误差米 <= 0.45, name);
        const [begin, end] = leg.轨迹范围;
        assert(begin === next && Number.isSafeInteger(end) && end >= begin, name);
        next = end + 1;
        const targets = back ? [...edge.控制点XZ].reverse() : edge.控制点XZ;
        const { 朝向弧度: yaw, 俯仰弧度: pitch } = leg;
        const [a, b] = targets.slice(-2);
        const turn = yaw - Math.atan2(a[0] - b[0], a[1] - b[1]);
        const angle = (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180) / Math.PI;
        assert(
          Number.isFinite(yaw) && Number.isFinite(pitch) && Math.abs(angle - leg.偏角度) < 1e-7,
          name,
        );
        maxAngle = Math.max(maxAngle, angle);
        const sight = review.entries[name];
        assert(sight && sight.画面 === leg.画面 && sight.说明?.trim(), name);
        if (route.核心) core++;
        if (angle >= 90 || sight.通行 !== true || sight.朝向 !== true || sight.无遮挡 !== true)
          (route.核心 ? blocked : other).push(name);
      }
    }
    assert.equal(r.路段.length, at);
  }
  assert.deepEqual(Object.keys(review.entries).sort(), [...expected].sort());
  return {
    通过: core > 0 && !blocked.length,
    总方向: expected.size,
    核心方向: core,
    最大偏角度: maxAngle,
    核心缺口: blocked,
    其余缺口: other,
  };
}

export function evaluate(live, run, review, html, checksPassed = false) {
  const proof = archivedProof(live);
  const { historical, before, identical, released, result: paired } = comparePrior(live, proof);
  assert.equal(html, run.html);
  assert.equal(run.browser, proof.browser);
  assert.equal(run.dataset, proof.dataset);
  const result = summarize(live.cases, restore(run, live).observations);
  assert.equal(result.summary.地点数, live.contract.places);
  assert.equal(result.summary.现实.适用, live.contract.reality);
  assert.equal(result.summary.模型.适用, live.contract.model);
  const visits = live.index.地点.filter(
    (p) => p.类型 === "局部" || live.supplement?.[p.编号]?.门前或室内实走,
  );
  assert.deepEqual(run.rooms.map((r) => r.id).sort(), visits.map((p) => p.编号).sort());
  assert.equal(new Set(run.rooms.map((v) => v.id)).size, run.rooms.length);
  assert.equal(
    new Set(run.floors.map((v) => v.id)).size,
    live.index.地点.filter((p) => p.类型 === "导向").length,
  );
  const routes = assessRoutes(live, run, review);
  const keyed = (s) => s.地点 + "/" + s.编号;
  const gained = [],
    lost = [];
  for (const [i, item] of result.rows.entries()) {
    const old = paired.rows[i];
    assert.equal(keyed(item), keyed(old));
    if (item.等级 === "C") continue;
    if (item.状态 === "通过" && old.状态 !== "通过") gained.push(keyed(item));
    if (item.状态 !== "通过" && old.状态 === "通过") lost.push(keyed(item));
  }
  const gate = pairedDecision({
    baseline: historical.at(-1).分数有理数,
    published: before.分数有理数,
    paired: paired.summary.分数有理数,
    released,
    current: result.summary.分数有理数,
    newClient: html !== proof.html && gained.length > 0,
    corePassed: routes.通过,
    checksPassed,
  });
  return {
    线上原分: before.已证实分,
    同条件原分: paired.summary.已证实分,
    原图一致: identical,
    首测及勘误: historical.map((h) => h.已证实分),
    现场核对: routes,
    matchedHTML: html,
    新增通过: gained,
    失去通过: lost,
    result: result.summary,
    gate,
  };
}

if (import.meta.main) {
  const [file, review, client] = process.argv.slice(2),
    read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const run = read(file);
  const live = loadCampus({ verifyMedia: false, dataset: run.dataset });
  // This command reports eligibility. Activation requires separate test,
  // packaging, authorization and production health evidence.
  console.log(JSON.stringify(evaluate(live, run, read(review), fileHash(client)), null, 2));
}
