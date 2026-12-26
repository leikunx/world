import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { audit } from "../../world-verify-test-dataset/scripts/audit.mjs";
import { collectReport } from "../scripts/catalog.mjs";
import { withAdditions } from "../scripts/registry.mjs";

const basePath = "test/dataset/索引.json";
const additionsPath = "test/dataset/增补索引.json";
const original = { 编号: "001", 目录: "001-校门" };
const addition = { 编号: "002", 目录: "002-园区门", 父地点: "001" };
const child = { 编号: "003", 目录: "003-车棚", 父地点: "002" };
let fixture, root, base, batch;

function put(name, data) {
  const path = join(root, name);
  mkdirSync(dirname(path), { recursive: true });
  const json = JSON.stringify(data);
  writeFileSync(path, json);
  return Bun.SHA256.hash(json, "hex");
}

beforeEach(() => {
  fixture = realpathSync(mkdtempSync(join(tmpdir(), "world-registry-")));
  root = join(fixture, "service");
  const source = { 路径: "model.json", 摘要: put("model.json", { model: 1 }), 地点: ["001"] };
  base = { 版本: "定版", 地点: [original], 资料清单: [source] };
  batch = {
    版本: "追加", 基准版本: base.版本, 基准摘要: put(basePath, base),
    地点: [child, addition], 资料清单: [{ ...source, 地点: ["002", "003"] }],
  };
});

afterEach(() => rmSync(fixture, { recursive: true, force: true }));

test("无增补文件时保留原索引和未建库状态", () => {
  const errors = [];
  expect(withAdditions(root, base, errors)).toBe(base);
  expect(withAdditions(root, undefined, errors)).toBeUndefined();
  expect(errors).toEqual([]);
});

test("增补进入清点和审查，保留原地点记录并合并共享资料关联", async () => {
  for (const row of [original, addition, child]) {
    put(`test/dataset/${row.目录}/地点.json`, { ...row, 名称: row.目录.slice(4) });
  }
  const source = { 路径: "map.json", 摘要: put("map.json", { map: 1 }), 地点: ["003"] };
  put(additionsPath, { ...batch, 资料清单: [...batch.资料清单, source] });
  const errors = [];
  const merged = withAdditions(root, base, errors);
  expect(errors).toEqual([]);
  expect(merged.版本).toBe("定版 + 追加");
  expect(merged.增补编号).toEqual(["003", "002"]);
  expect(merged.地点).toEqual([original, child, addition]);
  expect(merged.地点[0]).toBe(original);
  expect(merged.资料清单).toEqual([{ ...base.资料清单[0], 地点: ["001", "002", "003"] }, source]);
  expect(base.资料清单[0].地点).toEqual(["001"]);
  expect(base.增补编号).toBeUndefined();
  expect(JSON.parse(readFileSync(join(root, basePath), "utf8"))).toEqual(base);
  const report = await collectReport(root);
  expect(report.totals).toMatchObject({ 地点: 3, 增补地点: 2, 增补有实景: 0, 增补有模型: 0 });
  expect(report.places.filter(p => p.added).map(p => p.id)).toEqual(["003", "002"]);
  const review = audit(root);
  expect(review.登记地点).toBe(3);
  expect(review.待补.join()).toContain("未定位");
});

test("损坏或不兼容的版本与基准摘要拒绝整批增补", () => {
  const errors = [];
  for (const change of [{ 版本: 2 }, { 版本: " " }, { 版本: base.版本 }, { 服务: "其他服务" },
    { 基准版本: "不符" }, { 基准摘要: "0".repeat(64) }]) {
    put(additionsPath, { ...batch, ...change });
    expect(withAdditions(root, base, errors)).toBe(base);
    expect(errors.pop()).toContain("基准版本或摘要不匹配");
  }
  writeFileSync(join(root, additionsPath), "{");
  expect(withAdditions(root, base, errors)).toBe(base);
  expect(errors).toEqual([`${additionsPath} · JSON 无效`]);
});

test("拒绝无效或重复地点以及悬空或循环父地点引用", () => {
  for (const places of [
    [original], [addition, addition], [null], [{ ...addition, 编号: 2 }],
    [{ ...addition, 编号: "002 " }], [{ ...addition, 目录: "002-" }],
    [{ ...addition, 目录: "003-校门" }], [{ ...addition, 目录: "002-园区/../校门" }],
  ]) {
    put(additionsPath, { ...batch, 地点: places });
    const errors = [];
    expect(withAdditions(root, base, errors)).toBe(base);
    expect(errors[0]).toContain("无效或重复的增补地点");
  }
  for (const parent of ["002", "003", "999", { toString: null }]) {
    put(additionsPath, { ...batch, 地点: [child, { ...addition, 父地点: parent }] });
    const errors = [];
    expect(withAdditions(root, base, errors)).toBe(base);
    expect(errors[0]).toContain("父地点不存在或循环");
  }
});

test("拒绝路径越界、路径别名、资料重复及无效关联或摘要", () => {
  const [source] = batch.资料清单;
  const outside = join(fixture, "model.json");
  writeFileSync(outside, readFileSync(join(root, "model.json")));
  symlinkSync(outside, join(root, "outside.json"));
  for (const rows of [
    [source, { ...source }], [{ ...source, 路径: "./model.json" }], [{ ...source, 路径: "../model.json" }],
    [{ ...source, 路径: join(root, "model.json") }], [{ ...source, 路径: "outside.json" }],
    [{ ...source, 地点: [] }], [{ ...source, 地点: ["002", "002"] }],
    [{ ...source, 地点: ["001"] }], [{ ...source, 地点: ["999"] }],
    [{ ...source, 摘要: "0".repeat(64) }],
  ]) {
    put(additionsPath, { ...batch, 资料清单: rows });
    const errors = [];
    expect(withAdditions(root, base, errors)).toBe(base);
    expect(errors[0]).toContain("增补资料路径、关联或摘要无效");
  }
  put(additionsPath, { ...batch, 资料清单: [{ ...source, 摘要: put("model.json", { model: 2 }) }] });
  const errors = [];
  expect(withAdditions(root, base, errors)).toBe(base);
  expect(errors[0]).toContain("增补资料与基准冲突");
});
