// A separate, versioned view of a complete reality assessment. It never issues
// a release verdict. A photo, a model, or a new weight cannot pass a check.
import assert from "node:assert/strict";
import { text } from "./local-images.mjs";

export const snapshotPath = "not-code/runtime/地点计分.json";
export const checksum = data => Bun.SHA256.hash(JSON.stringify(data), "hex");
const count = () => ({ earned: 0, failed: 0, pending: 0, missing: 0 });
const digest = h => typeof h === "string" && /^[0-9a-f]{64}$/.test(h);

export function scorePlaces(plan, data) {
  assert(plan && !plan.draft, "定版后才能计分");
  assert.equal(data.权重摘要, plan.digest, "权重已变化，不能沿用旧结果");
  assert(text(data.验收表) && text(data.记录) &&
    [data.现状版本, data.客户端, data.原件摘要].every(digest), "缺少计分来源");
  assert(Array.isArray(data.判据) && data.判据.length === data.检查数, "判据不全");
  const byPlace = new Map(plan.places.map(p => [p.id, {
    units: count(), total: 0, checks: [], ids: new Set(), weight: p.weight,
  }]));
  let earned = 0, total = 0;
  for (const row of data.判据) {
    const { 地点, 编号, 权重, 等级, 状态, 维度, 判据 } = row;
    const place = byPlace.get(地点);
    assert(place && text(编号) && !place.ids.has(编号), "未知地点或重复判据 " + 编号);
    place.ids.add(编号);
    assert(text(维度) && text(判据) && Number.isSafeInteger(权重) && 权重 > 0, "无效判据 " + 编号);
    const supported = ["S", "A", "B"].includes(等级);
    assert(supported || ["C", "D", "E"].includes(等级), "无效等级 " + 编号);
    assert(状态 === "未验证" || (supported && ["通过", "失败"].includes(状态) && text(row.依据)), "缺实证 " + 编号);
    const kind = 状态 === "通过" ? "earned" : 状态 === "失败" ? "failed" : supported ? "pending" : "missing";
    if (kind === "earned") earned += 权重;
    place.units[kind] += 权重;
    place.total += 权重;
    total += 权重;
    place.checks.push({ id: 编号, dimension: 维度, criterion: 判据, grade: 等级, kind, units: 权重 });
  }
  assert(Number.isSafeInteger(total), "计分单位超出范围");
  assert.deepEqual(data.分数比, [earned, total], "原始计分与判据不符");

  // Score each place first. More checks or more photographs don't buy more points.
  const sums = count(), locations = new Map();
  for (const [id, p] of byPlace) {
    assert(p.total, "缺少地点全部判据 " + id);
    const limit = 100 * p.weight / plan.total;
    const result = { limit, total: p.total, units: p.units, checks: p.checks };
    for (const k of Object.keys(sums)) {
      result[k] = limit * p.units[k] / p.total;
      sums[k] += result[k];
    }
    locations.set(id, result);
  }
  return {
    summary: { ...sums, rubric: data.验收表, label: data.记录, client: data.客户端, lock: data.现状版本,
      source: data.原件摘要, original: 100 * earned / total, checks: data.检查数,
      disputes: data.对照争议数 ?? 0 },
    locations,
  };
}

export function attachScores(files, plan, places, errors) {
  const snapshot = files.json(snapshotPath, errors, undefined);
  if (snapshot === undefined) return;
  try {
    assert(snapshot?.摘要 && snapshot.摘要 === checksum(snapshot.内容), "计分快照损坏");
    const { summary, locations } = scorePlaces(plan, snapshot.内容);
    for (const place of places) place.score = locations.get(place.id);
    return summary;
  } catch (error) {
    errors.push(snapshotPath + " · " + error.message);
  }
}
