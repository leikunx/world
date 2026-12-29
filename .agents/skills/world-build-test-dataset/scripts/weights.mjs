// Importance is decided before looking at photographs, game results or costs.
// Keep the weights outside sealed test/dataset inventories.
import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { basename } from "node:path";
import { list, localFiles, text } from "./local-images.mjs";
import { withAdditions } from "./registry.mjs";

const hash = obj => Bun.SHA256.hash(JSON.stringify(obj), "hex");
const path = "test/地点权重.json";
const many = x => Array.isArray(x) ? x : [x];
const tiers = new Map([[5, "核心"], [3, "常用"], [1, "辅助"]]);
const unique = values => [...new Set(values.map(text).filter(Boolean))].sort();
const priority = row => text(row.现状优先级) || text(row.优先级) || text(row.等级);

// Project only inputs that affect the decision. Replacing a photo does not
// invalidate a weighting plan. Adding a place or changing a route does.
export function weightBasis(root, index, files, errors) {
  const current = files.json("test/dataset/现状路线.json", errors, {});
  const routes = [...list(files.json("test/dataset/路线.json", errors, [])), ...list(current?.补测)];
  const scenes = list(files.json("test/dataset/日常场景.json", errors, []));
  const mapping = new Map();
  for (const item of list(index?.地点)) {
    const id = text(item?.编号);
    if (!/^\d{3,}$/.test(id) || item.编号 !== id || mapping.has(id) ||
        !text(item.目录).startsWith(id + "-") || !text(item.目录.slice(id.length + 1))) {
      errors.push("地点权重无法对应索引 " + id);
      continue;
    }
    mapping.set(id, {
      id, name: item.目录.slice(id.length + 1), parent: item.父地点 ?? null,
      priority: priority(item), routes: [...list(item.现状路线), ...list(item.关联路线)], scenes: [],
    });
  }
  const sceneIds = new Map();
  for (const route of routes) {
    if (!text(route?.编号)) continue;
    sceneIds.set(route.编号, list(route.场景));
    for (const id of new Set(list(route?.地点))) {
      if (mapping.has(id) && text(route.编号)) mapping.get(id).routes.push(route.编号);
    }
  }
  for (const p of mapping.values()) {
    p.routes = unique(p.routes);
    p.scenes = unique([...p.routes.flatMap(id => sceneIds.get(id) ?? []),
      ...scenes.filter(s => text(s?.编号) && many(s.路线).some(r => p.routes.includes(r))).map(s => s.编号)]);
  }
  const service = basename(root);
  const places = [...mapping.values()].sort((a, b) => a.id.localeCompare(b.id, "en"));
  const uses = scenes.map(s => [s?.编号, s?.名称, s?.角色, s?.动作, s?.路线, s?.经过, s?.频率依据]);
  const trips = routes.map(r => [r?.编号, r?.优先级, r?.地点, r?.方向, r?.交通方式]);
  return { service, places, key: hash([service, places, uses, trips]) };
}

export function draftWeights(basis) {
  return {
    服务: basis.service, 版本: "草案-1", 状态: "草案", 清单摘要: basis.key,
    说明: "按现有优先级起草。须结合角色、地标、关键动作和替代路线逐处复核。场景数不代表实际人流。",
    地点: basis.places.map(p => ({
      编号: p.id, 名称: p.name, 权重: p.priority === "P0" ? 5 : p.priority === "P1" ? 3 : 1,
      理由: `${p.priority || "未定级"}，关联 ${p.routes.length} 条路线、${p.scenes.length} 个场景，待复核`,
    })),
  };
}

export function validateWeights(basis, document) {
  assert(document?.服务 === basis.service, "服务不匹配");
  assert(text(document.版本) && text(document.说明), "缺少版本或计权说明");
  assert(["草案", "定版"].includes(document.状态), "须注明草案或定版");
  assert.equal(document.清单摘要, basis.key, "地点或路线已变，复核后另存新版");
  assert(Array.isArray(document.地点) && document.地点.length === basis.places.length, "须覆盖全部正式地点");
  const entries = new Map();
  for (const row of document.地点) {
    assert(text(row?.编号) && !entries.has(row.编号), "编号缺失或重复 " + row?.编号);
    assert(tiers.has(row.权重), "权重须为 5、3 或 1 " + row.编号);
    assert(text(row.理由) && (document.状态 === "草案" || !row.理由.includes("待复核")), "缺少已复核的理由 " + row.编号);
    entries.set(row.编号, row);
  }
  const places = basis.places.map(p => {
    const entry = entries.get(p.id);
    assert(entry && entry.名称 === p.name, "编号和地点名称不符 " + p.id);
    return { ...p, weight: entry.权重, tier: tiers.get(entry.权重), reason: entry.理由 };
  });
  const total = places.reduce((n, p) => n + p.weight, 0);
  assert(Number.isSafeInteger(total) && total > 0, "总权重无效");
  return { version: document.版本, draft: document.状态 === "草案", note: document.说明,
    digest: hash(document), total, places };
}

export function placeWeights(root, index, files, errors) {
  const start = errors.length;
  const doc = files.json(path, errors, undefined);
  if (errors.length !== start || (doc === undefined && !list(index?.地点).length)) return;
  const basis = weightBasis(root, index, files, errors);
  if (errors.length !== start) return;
  try {
    return validateWeights(basis, doc === undefined ? draftWeights(basis) : doc);
  } catch (e) {
    errors.push(path + " · " + e.message);
  }
}

export function readWeights(service, draft = false) {
  const root = realpathSync(service);
  const files = localFiles(root), errors = [];
  const index = withAdditions(root, files.json("test/dataset/索引.json", errors, null, true), errors);
  assert(!errors.length && list(index?.地点).length, errors.join("、") || "缺少地点索引");
  const basis = weightBasis(root, index, files, errors);
  assert(!errors.length && basis.places.length === index.地点.length, errors.join("、") || "索引编号缺失或重复");
  if (draft) return draftWeights(basis);
  const document = files.json(path, errors, null, true);
  assert(!errors.length, errors.join("、"));
  const plan = validateWeights(basis, document);
  assert(!plan.draft, "草案不可用于计分");
  return plan;
}

export function weightedCoverage(plan, places) {
  const byId = new Map(plan.places.map(p => [p.id, p]));
  if (places.length !== byId.size || new Set(places.map(p => p.id)).size !== byId.size || places.some(p => !byId.has(p.id))) return;
  for (const p of places) p.importance = byId.get(p.id);
  const { places: _, ...meta } = plan;
  const scopes = [];
  for (const label of ["全部", ...tiers.values()]) {
    const rows = places.filter(p => label === "全部" || p.importance.tier === label);
    if (!rows.length) continue;
    const units = predicate => rows.reduce((n, p) => n + (predicate(p) ? p.importance.weight : 0), 0);
    scopes.push({
      label, count: rows.length, total: units(() => true),
      photoCount: rows.filter(p => p.photos.length).length,
      real: units(p => p.photos.length), generated: units(p => p.boards.length),
      white: units(p => p.quality.whiteStatus === "合格"), sheet: units(p => p.quality.sheetStatus === "合格"),
    });
  }
  return { ...meta, scopes };
}

if (import.meta.main) {
  const [service, flag, ...extra] = process.argv.slice(2);
  assert(service && !extra.length && ["--draft", "--check"].includes(flag),
    "用法 bun weights.mjs services/<name> --draft 或 --check");
  const weights = readWeights(service, flag === "--draft");
  console.log(JSON.stringify(flag === "--draft" ? weights : {
    版本: weights.version, 地点: weights.places.length, 总权重: weights.total,
    核心: weights.places.filter(p => p.tier === "核心").length, 权重摘要: weights.digest,
  }, null, 2));
}
