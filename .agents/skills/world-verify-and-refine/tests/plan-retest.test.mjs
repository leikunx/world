import { afterEach, beforeEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { planRetest } from "../scripts/plan-retest.mjs";

const hash = text => createHash("sha256").update(text).digest("hex");
const script = join(import.meta.dir, "../scripts/plan-retest.mjs");
let dir, input, live, previous, local, rules;
const save = (file, obj) => {
  const text = JSON.stringify(obj);
  writeFileSync(join(dir, file), text);
  return hash(text);
};
function run() {
  save("live", live);
  save("previous", previous);
  save("local", local);
  save("plan", input);
  return planRetest(join(dir, "plan"));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "world-retest-"));
  rules = [70, 1, 9, 20].map((权重, i) => ({
    地点: String(i), 编号: "入口", 维度: "结构", 判据: "通道" + i, 权重, 等级: i === 3 ? "E" : "A",
  }));
  const version = save("lock", {
    检查数: 4, 分母: 100, 文件: { "判据.json": save("判据.json", rules) },
  });
  const report = name => ({
    现状版本: version, 客户端: hash(name), 原件摘要: hash(name + "-images"),
    分数比: [70, 100], rows: rules.map(({ 地点, 编号, 维度, 判据, 等级 }, i) => ({
      地点, 编号, 维度, 预期: 判据, 等级, 状态: ["通过", "失败", "未验证", "未验证"][i], 依据: "门洞对照图",
    })),
  });
  live = report("live");
  previous = report("previous");
  local = report("local");
  delete local.分数比;
  local.rows = local.rows.slice(1, 3).map(row => ({ ...row, 状态: "通过" }));
  input = {
    锁定: "lock", 上次候选: "previous", 线上: ["live"], 目标单位: 80,
    本批: rules.slice(1, 3).map(({ 地点, 编号 }) => ({ 地点, 编号, 依据: "新机位可复核" })),
    待测客户端: local.客户端, 局部结果: "local",
  };
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test("小修不足时不启动全测，原通过项和缺证项均不增加潜力", () => {
  delete input.局部结果;
  input.本批 = [0, 1, 3].map(i => ({ ...rules[i], 依据: "新照片" }));
  expect(run()).toMatchObject({
    所需增量: 10, 本批最多可补: 1, 仍缺至少: 9, 待补证: [["3", "入口"]], 可启动分档全测: false,
  });
});

test("乐观上限不能代替局部实测，局部同版通过才进入全测", () => {
  expect(run().可启动分档全测).toBe(true);
  local.rows.pop();
  expect(run()).toMatchObject({ 本批最多可补: 10, 局部已支持增量: 1, 可启动分档全测: false });
  local.rows = [{ ...previous.rows[0], 状态: "失败" }];
  expect(run().局部回退).toEqual([["0", "入口"]]);
});

test("够分也要覆盖本批受影响的原通过项，发现局部退化须先处理", () => {
  input.本批.push({ ...rules[0], 依据: "改动波及相邻入口" });
  expect(run()).toMatchObject({ 待局部复测: [["0", "入口"]], 可启动分档全测: false });
  local.rows.push({ ...previous.rows[0], 状态: "失败" });
  expect(run()).toMatchObject({ 局部回退: [["0", "入口"]], 可启动分档全测: false });
  local.rows.at(-1).状态 = "通过";
  expect(run().可启动分档全测).toBe(true);
});

test("即使已够目标也不能与线上持平，客户端不变不重复启动", () => {
  live.rows[1].状态 = live.rows[2].状态 = "通过";
  live.分数比[0] = 80;
  expect(run()).toMatchObject({ 所需增量: 11, 仍缺至少: 1, 可启动分档全测: false });
  live = structuredClone(previous);
  input.待测客户端 = local.客户端 = previous.客户端;
  expect(run().可启动分档全测).toBe(false);
});

test("相同分数下逐项漂移仍只列争议行，不选有利的线上结论", () => {
  const second = structuredClone(live);
  input.线上.push("second");
  save("second", second);
  expect(run().可启动分档全测).toBe(true);
  second.rows[1].状态 = "未验证";
  save("second", second);
  expect(run()).toMatchObject({ 线上单位: null, 线上争议: [["1", "入口"]], 可启动分档全测: false });
  second.原件摘要 = hash("changed");
  save("second", second);
  expect(run).toThrow(/线上版本或原件不同/);
});

test("不接受重复或缺失判据、无实证通过、修改的分数和基准", () => {
  input.本批.push(input.本批[0]);
  expect(run).toThrow(/重复判据/);
  input.本批.pop();
  const unknown = previous.rows.pop();
  expect(run).toThrow(/缺少判据/);
  previous.rows.push({ ...unknown, 状态: "通过" });
  expect(run).toThrow(/缺实证/);
  previous.rows[3] = unknown;
  previous.分数比[0]++;
  expect(run).toThrow(/逐项复算/);
  previous.分数比[0]--;
  rules[1].权重++;
  save("判据.json", rules);
  expect(run).toThrow(/判据已变/);
});

test("不同评分表、设备条件、客户端或验收原文必须重新核实", () => {
  live.条件摘要 = hash("desktop");
  expect(run).toThrow(/测试条件/);
  previous.条件摘要 = local.条件摘要 = live.条件摘要;
  expect(run().可启动分档全测).toBe(true);
  local.客户端 = hash("old");
  expect(run).toThrow(/待测客户端/);
  local.客户端 = input.待测客户端;
  local.rows[0].预期 = "改判据";
  expect(run).toThrow(/变更判据/);
  live.现状版本 = hash("old");
  expect(run).toThrow(/不同版本/);
});

test("命令行区分诊断、应当局部处理、可进入全测和无效输入", () => {
  const cli = (...args) => Bun.spawnSync([process.execPath, "--no-env-file", script, join(dir, "plan"), ...args]);
  run();
  expect(cli("--require-full").exitCode).toBe(0);
  delete input.局部结果;
  run();
  expect(cli().exitCode).toBe(0);
  expect(cli("--require-full").exitCode).toBe(2);
  save("plan", { ...input, 目标单位: 79.5 });
  expect(cli("--require-full").exitCode).toBe(1);
});

test("开工前用时间与分值范围比较收益，估算不替代实测", () => {
  const file = join(dir, "plan");
  delete input.局部结果;
  run();
  const cli = () => Bun.spawnSync([process.execPath, "--no-env-file", script, file, "--estimate"]);
  expect(cli().exitCode).toBe(1);
  input.预算 = { 用时分钟: [10, 30], 预计新增单位: [1, 9], 估算依据: "已有门洞近照", 转向条件: "无法对齐同一入口时停" };
  expect(run()).toMatchObject({ 预算: { 预计新增分: [1, 9], 最多可补分: 10, 每小时预计新增分: [2, 54] },
    局部已支持增量: 0, 可启动分档全测: false });
  expect(cli().exitCode).toBe(0);
  input.预算.用时分钟 = [30, 10];
  expect(run).toThrow(/用时/);
  input.预算.用时分钟 = [1, 3];
  input.预算.预计新增单位 = [0, 11];
  expect(run).toThrow(/有据/);
  input.预算.预计新增单位 = [0, 0];
  input.预算.转向条件 = "";
  expect(run).toThrow(/转向/);
});
