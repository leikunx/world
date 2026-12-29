// Read-only planning for a fixed, integer-weighted reality rubric. Never issues a score.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const isDigest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const nonempty = value => typeof value === "string" && value.trim().length > 0;
const supported = row => ["S", "A", "B"].includes(row.等级);
const positive = value => Number.isSafeInteger(value) && value > 0;

function index(rows) {
  assert(Array.isArray(rows), "缺少判据列表");
  const map = new Map();
  for (const row of rows) {
    assert(nonempty(row.地点) && nonempty(row.编号), "缺少地点或编号");
    const key = JSON.stringify([row.地点, row.编号]);
    assert(!map.has(key), "重复判据 " + key);
    map.set(key, row);
  }
  return map;
}

export function readBenchmark(file) {
  const read = path => readFileSync(resolve(dirname(file), path));
  const load = path => JSON.parse(read(path));
  const plan = JSON.parse(readFileSync(file, "utf8"));
  const lockBytes = read(plan.锁定);
  const lock = JSON.parse(lockBytes);
  const version = digest(lockBytes);
  const data = readFileSync(resolve(dirname(file), dirname(plan.锁定), "判据.json"));
  assert.equal(digest(data), lock.文件["判据.json"], "判据已变，先核对冻结版本");
  const rules = index(JSON.parse(data));
  assert(positive(lock.分母) && rules.size === lock.检查数, "检查数或分母不符");
  let total = 0;
  for (const row of rules.values()) {
    assert(positive(row.权重) && nonempty(row.判据) && nonempty(row.维度), row.编号);
    assert(["S", "A", "B", "C", "D", "E"].includes(row.等级), row.编号);
    total += row.权重;
  }
  assert.equal(total, lock.分母, "冻结权重之和与分母不符");
  assert(Number.isSafeInteger(total), "分母超出精确整数范围");

  function results(path, partial = false) {
    const report = load(path);
    assert.equal(report.现状版本, version, "不同版本须按新表重新建立对照");
    assert(isDigest(report.客户端) && isDigest(report.原件摘要), "缺少客户端或实测原件摘要");
    const rows = index(report.rows);
    let points = 0;
    for (const [id, row] of rows) {
      const rule = rules.get(id);
      assert(rule && row.维度 === rule.维度 && row.等级 === rule.等级 &&
        row.预期 === rule.判据, "未知或变更判据 " + id);
      assert(["通过", "失败", "未验证"].includes(row.状态), id);
      assert(row.状态 === "未验证" || (supported(rule) && nonempty(row.依据)), "缺实证 " + id);
      if (row.状态 === "通过") points += rule.权重;
    }
    if (!partial) {
      assert.equal(rows.size, rules.size, "缺少判据，不能作为整体基线");
      assert.deepEqual(report.分数比, [points, total], "原始分数与逐项复算不符");
    }
    return { ...report, rows, points };
  }

  const previous = results(plan.上次候选);
  assert(Array.isArray(plan.线上) && plan.线上.length, "缺少同条件线上对照");
  const live = results(plan.线上[0]);
  function sameConditions(report) {
    assert.equal(report.条件摘要, live.条件摘要, "测试条件不同，须另建对照");
  }
  if (live.条件摘要 !== undefined) assert(isDigest(live.条件摘要), "条件摘要无效");
  sameConditions(previous);
  const conflicts = new Set();
  for (const path of plan.线上.slice(1)) {
    const other = results(path);
    sameConditions(other);
    assert(other.客户端 === live.客户端 && other.原件摘要 === live.原件摘要,
      "线上版本或原件不同，须分组核实");
    for (const [id, row] of other.rows) {
      if (live.rows.get(id).状态 !== row.状态) conflicts.add(id);
    }
  }

  return { plan, rules, lock, total, previous, live, conflicts, results, sameConditions };
}


// Use a range supplied before work, not an inferred success rate. All amounts
// stay in the frozen rubric's units until the final diagnostic display.
function estimate(budget, potential, total) {
  const { 用时分钟: times, 预计新增单位: gains, 估算依据: basis, 转向条件: stop } = budget;
  const range = (pair, test) => Array.isArray(pair) && pair.length === 2 &&
    pair.every(test) && pair[0] <= pair[1];
  assert(range(times, n => Number.isFinite(n) && n > 0), "给出从开始到完成复测的用时范围");
  assert(range(gains, n => Number.isSafeInteger(n) && n >= 0 && n <= potential),
    "预计新增单位不能超过本批有据的未通过项");
  assert(nonempty(basis) && nonempty(stop), "缺少估算依据或转向条件");
  const points = gains.map(n => 100 * n / total);
  return {
    用时分钟: times, 预计新增分: points, 最多可补分: 100 * potential / total,
    每小时预计新增分: [60 * points[0] / times[1], 60 * points[1] / times[0]],
    估算依据: basis, 转向条件: stop,
  };
}

export function planRetest(file, { requireEstimate = false } = {}) {
  const { plan, rules, total, previous, live, conflicts, results, sameConditions } = readBenchmark(file);
  assert(positive(plan.目标单位) && plan.目标单位 <= total, "目标须为原始计分单位");
  const batch = index(plan.本批);
  const local = plan.局部结果 == null ? null : results(plan.局部结果, true);
  if (local) {
    sameConditions(local);
    assert.equal(local.客户端, plan.待测客户端, "局部实测与待测客户端不符");
  }
  let potential = 0, verified = 0;
  const gaps = [], missing = [], regressions = [], reasons = [];
  for (const [id, item] of batch) {
    const rule = rules.get(id);
    assert(rule && nonempty(item.依据), "缺少原判据或改进依据 " + id);
    if (!supported(rule)) {
      gaps.push(id);
      continue;
    }
    if (!local?.rows.has(id)) missing.push(id);
    if (previous.rows.get(id).状态 === "通过") continue;
    potential += rule.权重;
    if (local?.rows.get(id)?.状态 === "通过") verified += rule.权重;
  }
  for (const [id, row] of local?.rows ?? []) {
    if (previous.rows.get(id).状态 === "通过" && row.状态 !== "通过") regressions.push(id);
  }
  // A dispute cannot make the target easier or let us select a convenient live score.
  const gap = Math.max(0, plan.目标单位 - previous.points,
    conflicts.size ? 0 : live.points - previous.points + 1);
  if (conflicts.size) reasons.push("同一线上原件判定冲突，先复核争议项");
  if (potential < gap) reasons.push("本批全部通过仍不足，优先处理阻塞或补证");
  if (!local || local.rows.size === 0 || verified < gap) reasons.push("局部实测尚不足以支持过档");
  if (batch.size === gaps.length || (local && missing.length)) reasons.push("局部实测未覆盖本批可核项");
  if (local && [live.客户端, previous.客户端].includes(local.客户端)) reasons.push("客户端未变，复用已有结果");
  if (regressions.length) reasons.push("原通过项出现退化或失去验证，先局部复查");
  if (requireEstimate) assert(plan.预算, "开工前需给出预算");
  const budget = plan.预算 && estimate(plan.预算, potential, total);
  const ids = keys => Array.from(keys, key => JSON.parse(key));
  return {
    预算: budget, 分母: total, 目标单位: plan.目标单位, 上次候选单位: previous.points,
    线上单位: conflicts.size ? null : live.points, 所需增量: conflicts.size ? null : gap,
    本批最多可补: potential, 局部已支持增量: verified,
    仍缺至少: conflicts.size ? null : Math.max(0, gap - potential),
    待补证: ids(gaps), 待局部复测: ids(missing), 线上争议: ids(conflicts), 局部回退: ids(regressions),
    可启动分档全测: reasons.length === 0, 原因: reasons,
  };
}

if (import.meta.main) {
  try {
    const [file, flag, ...rest] = process.argv.slice(2);
    assert(file && !rest.length && [undefined, "--estimate", "--require-full"].includes(flag),
      "用法 bun plan-retest.mjs 计划.json [--estimate 或 --require-full]");
    const decision = planRetest(file, { requireEstimate: flag === "--estimate" });
    console.log(JSON.stringify(decision, null, 2));
    if (flag === "--require-full" && !decision.可启动分档全测) process.exitCode = 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
