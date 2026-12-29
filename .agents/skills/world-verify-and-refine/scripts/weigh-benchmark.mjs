// Recompute a named historical candidate for planning. No game runs or publishing.
import assert from "node:assert/strict";
import { mkdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readBenchmark } from "./plan-retest.mjs";
import { readWeights } from "../../world-build-test-dataset/scripts/weights.mjs";
import { checksum, scorePlaces, snapshotPath } from "../../world-build-test-dataset/scripts/place-score.mjs";

export function weighBenchmark(service, input) {
  const weights = readWeights(service);
  const { plan, rules, lock, previous, conflicts } = readBenchmark(input);
  assert(plan.权重摘要 === weights.digest, "先固定本次使用的地点权重摘要");
  const data = {
    权重摘要: weights.digest, 验收表: lock.版本, 记录: plan.记录, 现状版本: previous.现状版本,
    客户端: previous.客户端, 原件摘要: previous.原件摘要, 检查数: rules.size, 分数比: previous.分数比,
    对照争议数: conflicts.size,
    判据: Array.from(rules, ([id, rule]) => {
      const { 地点, 编号, 维度, 等级, 权重, 判据 } = rule;
      const { 状态, 依据 } = previous.rows.get(id);
      return { 地点, 编号, 维度, 等级, 权重, 判据, 状态, 依据 };
    }),
  };
  const { summary, locations } = scorePlaces(weights, data);
  return { summary, locations, snapshot: { 摘要: checksum(data), 内容: data } };
}

export function saveSnapshot(service, snapshot) {
  const root = realpathSync(service);
  const file = join(root, snapshotPath);
  const dir = dirname(file);
  for (const parent of [dirname(dir), dir]) {
    mkdirSync(parent, { recursive: true });
    assert(realpathSync(parent) === parent, "必须写入服务本机目录");
  }
  const temp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    writeFileSync(temp, JSON.stringify(snapshot), { flag: "wx", mode: 0o600 });
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
}

if (import.meta.main) {
  const [service, input, flag, ...extra] = process.argv.slice(2);
  assert(service && input && !extra.length && (!flag || flag === "--report"),
    "用法 bun weigh-benchmark.mjs services/<name> 计划.json [--report]");
  const { summary, locations, snapshot } = weighBenchmark(service, input);
  if (flag) saveSnapshot(service, snapshot);
  console.log(JSON.stringify({ 地点: locations.size, 检查数: summary.checks, 记录: summary.label,
    原表: summary.original, 地点加权: summary.earned, 已确认失败: summary.failed,
    有据待核: summary.pending, 缺实证: summary.missing, 对照争议数: summary.disputes,
    计分摘要: snapshot.摘要, 本机快照: flag ? snapshotPath : undefined }, null, 2));
}
