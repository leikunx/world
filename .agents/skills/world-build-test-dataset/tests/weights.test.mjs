import { test, expect, afterEach, beforeEach } from "bun:test";
import { realpathSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { readWeights } from "../scripts/weights.mjs";
import { generate } from "../scripts/report.mjs";
import { scorePlaces, snapshotPath } from "../scripts/place-score.mjs";
import { audit } from "../../world-verify-test-dataset/scripts/audit.mjs";
import { saveSnapshot, weighBenchmark } from "../../world-verify-and-refine/scripts/weigh-benchmark.mjs";

let root, register, doc, basis, plan, result;
const hash = text => Bun.SHA256.hash(text, "hex");
const save = (name, data) => {
  const file = join(root, name), raw = JSON.stringify(data);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, raw);
  return hash(raw);
};
const where = "test/地点权重.json";
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), "weight-")));
  register = ["校门", "图书馆", "支路"].map((name, i) => {
    const id = "00" + (i + 1), dir = id + "-" + name;
    save("test/dataset/" + dir + "/地点.json", { 编号: id, 名称: name, 类型: "地点" });
    return { 编号: id, 目录: dir, 优先级: "P" + i };
  });
  save("test/dataset/索引.json", { 版本: "v1", 地点: register, 资料清单: [] });
  save("test/dataset/路线.json", [{ 编号: "R1", 地点: ["001", "002", "001"] }]);
  save("test/dataset/现状路线.json", { 补测: [{ 编号: "X1", 场景: ["S1"], 地点: ["003", "001"] }] });
  save("test/dataset/日常场景.json", [{ 编号: "S1", 路线: "R1", 动作: "从校门走到馆内" }]);
  doc = readWeights(root, true);
  doc.状态 = "定版"; doc.版本 = "test1"; doc.说明 = "主门、终点和替代支路";
  doc.地点.forEach((row, i) => row.理由 = ["必经主门", "借阅目的地", "替代支路"][i]);
  save(where, doc);
  basis = readWeights(root);
  const rules = ["001", "002", "002", "003", "003", "003"].map((地点, i) => ({
    地点, 编号: "q" + i, 权重: [2, 1, 3, 2, 2, 2][i], 等级: i === 4 ? "E" : "A", 维度: "结构", 判据: "辨认入口" + i,
  }));
  const version = save("锁定.json", { 版本: "R1", 检查数: rules.length, 分母: 12, 文件: { "判据.json": save("判据.json", rules) } });
  result = { 现状版本: version, 客户端: hash("client"), 原件摘要: hash("proof"), 分数比: [3, 12],
    rows: rules.map(({ 编号, 地点, 维度, 等级, 判据 }, i) => ({ 编号, 地点, 维度, 等级, 预期: 判据,
      状态: ["通过", "通过", "失败", "未验证", "未验证", "未验证"][i], 依据: "照片和实测图" })) };
  save("候选", result);
  save("对照", { ...result, 客户端: hash("production"), 原件摘要: hash("before") });
  plan = { 权重摘要: basis.digest, 记录: "对照试算", 锁定: "锁定.json", 线上: ["对照"], 上次候选: "候选" };
  save("计划", plan);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const project = () => weighBenchmark(root, join(root, "计划"));

test("自动纳入补测路线，同一场景去重，权重与照片多少无关", async () => {
  expect(basis.total).toBe(9);
  expect(basis.places[0]).toMatchObject({ routes: ["R1", "X1"], scenes: ["S1"], tier: "核心", weight: 5 });
  expect(basis.places[2]).toMatchObject({ routes: ["X1"], scenes: ["S1"], tier: "辅助", weight: 1 });
  register[1].机位数 = 10;
  save("test/dataset/索引.json", { 地点: register });
  expect(readWeights(root)).toEqual(basis);
  expect(audit(root).地点权重).toMatchObject({ 草案: false, 总权重: 9, 核心地点: 1 });
  const { report } = await generate(root);
  expect(report.weights.scopes.map(s => [s.count, s.total])).toEqual([[3, 9], [1, 5], [1, 3], [1, 1]]);
  expect(report.weights.score).toBeUndefined();
});

test("保留全部地点。先在地点内计分，检查更多不占更大份额，缺证不重分", async () => {
  const { summary: s, locations, snapshot } = project();
  expect(s.original).toBe(25);
  expect(s.earned).toBeCloseTo(100 * (5 + 3 / 4) / 9);
  expect(locations.get("001").limit).toBeCloseTo(5 * locations.get("003").limit);
  expect(s.earned + s.failed + s.missing + s.pending).toBeCloseTo(100);
  expect(s.missing).toBeCloseTo(100 / 27);
  expect(s.pending).toBeCloseTo(200 / 27);
  saveSnapshot(root, snapshot);
  const { report, output } = await generate(root);
  expect(report.weights.score).toEqual(s);
  expect(report.places[2].score.units).toEqual({ earned: 0, missing: 2, pending: 4, failed: 0 });
  const html = readFileSync(output, "utf8");
  expect(html).toContain("计分依据与分档覆盖");
  expect(html).not.toContain(root);
  snapshot.内容.判据.pop();
  save(snapshotPath, snapshot);
  const bad = await generate(root);
  expect(bad.report.weights.score).toBeUndefined();
  expect(bad.report.errors.join()).toContain("计分快照损坏");
});

test("不允许无声推高分数或跳过未通过地点", () => {
  const { 内容: data } = project().snapshot;
  const bad = change => { const copy = structuredClone(data); change(copy); return () => scorePlaces(basis, copy); };
  expect(bad(a => a.判据.pop())).toThrow(/判据不全/);
  expect(bad(a => a.判据[4].状态 = "通过")).toThrow(/缺实证/);
  expect(bad(a => a.判据[0].依据 = "")).toThrow(/缺实证/);
  expect(bad(a => a.判据[4] = a.判据[3])).toThrow(/重复判据/);
  expect(bad(a => a.判据 = a.判据.map(x => ({ ...x, 地点: "001" })))).toThrow(/缺少地点/);
  expect(bad(a => a.分数比[0]++)).toThrow(/不符/);
  save("计划", { ...plan, 权重摘要: hash("wrong") });
  expect(project).toThrow(/固定/);
});

test("草案仅可预览，零权重、负数、重复、错名、漏项、待复核、跨服务均拒绝", async () => {
  for (const edit of [
    d => d.地点[2].权重 = 0, d => d.地点[0].权重 = -1, d => d.地点[1].权重 = 1.5,
    d => d.地点[1] = d.地点[0], d => d.地点[0].名称 = "错名", d => d.地点.pop(),
    d => d.地点[0].理由 = "待复核", d => d.服务 = "other",
  ]) {
    const broken = structuredClone(doc);
    edit(broken);
    save(where, broken);
    expect(() => readWeights(root)).toThrow();
  }
  const bad = await generate(root);
  expect(bad.report.errors.join()).toContain("服务不匹配");
  expect(bad.report.weights).toBeUndefined();
  rmSync(join(root, where));
  const { report } = await generate(root);
  expect(report.weights.draft).toBe(true);
  expect(audit(root).待补).toContain("地点权重待复核定版");
  expect(() => readFileSync(join(root, where))).toThrow();
  save(where, readWeights(root, true));
  expect(() => readWeights(root)).toThrow(/草案/);
});

test("换权重、变更关键动作、追加地点都必须另版复核", async () => {
  saveSnapshot(root, project().snapshot);
  const other = structuredClone(doc);
  other.地点[2].权重 = 3;
  save(where, other);
  const { report } = await generate(root);
  expect(report.weights.score).toBeUndefined();
  expect(report.errors.join()).toContain("权重已变化");
  save("test/dataset/日常场景.json", [{ 编号: "S1", 路线: "R1", 动作: "骑行" }]);
  expect(() => readWeights(root)).toThrow(/另存新版/);
  save("test/dataset/日常场景.json", [{ 编号: "S1", 路线: "R1", 动作: "从校门走到馆内" }]);
  const raw = readFileSync(join(root, "test/dataset/索引.json"));
  save("test/dataset/增补索引.json", { 版本: "v2", 基准版本: "v1", 基准摘要: hash(raw), 资料清单: [],
    地点: [{ 编号: "004", 目录: "004-食堂" }] });
  expect(() => readWeights(root)).toThrow(/另存新版/);
  expect(readWeights(root, true).地点.map(x => x.编号)).toEqual(["001", "002", "003", "004"]);
});
