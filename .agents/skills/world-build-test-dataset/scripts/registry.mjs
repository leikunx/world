import { posix } from "node:path";
import { localFiles, text } from "./local-images.mjs";

const dataset = "test/dataset";

// A scoring program may pin the original index byte-for-byte. Additions
// participate in inventory and audit only, never in an existing score.
export function withAdditions(service, index, errors) {
  const files = localFiles(service);
  const extra = files.json(`${dataset}/增补索引.json`, errors, undefined);
  if (extra === undefined) return index;

  const version = text(extra?.版本);
  const baseVersion = text(index?.版本);
  if (!version || version === baseVersion || version !== extra.版本 || !baseVersion || baseVersion !== index.版本 ||
      (extra.服务 != null && (!text(extra.服务) || extra.服务 !== index.服务)) ||
      !Array.isArray(index.地点) || !Array.isArray(index.资料清单) ||
      !Array.isArray(extra.地点) || !Array.isArray(extra.资料清单) ||
      extra.基准版本 !== baseVersion ||
      !files.matches({ 路径: `${dataset}/索引.json`, SHA256: extra.基准摘要 })) {
    errors.push("增补索引格式、基准版本或摘要不匹配，未合并");
    return index;
  }

  const known = new Set(index.地点.map(row => row?.编号));
  const added = new Map();
  for (const row of extra.地点) {
    const id = text(row?.编号);
    const dir = text(row?.目录);
    if (!/^\d{3,}$/.test(id) || id !== row.编号 || known.has(id) || added.has(id) ||
        dir !== row.目录 || !dir.startsWith(`${id}-`) || dir.length <= id.length + 1 || /[\\/:\0]/.test(dir)) {
      errors.push(`无效或重复的增补地点 ${id || "未编号"}`);
      return index;
    }
    added.set(id, row);
  }

  // Check index links without opening the place files audited separately.
  for (const id of added.keys()) {
    const chain = new Set();
    let parent = id;
    while (parent != null && !known.has(parent)) {
      if (chain.has(parent) || !added.has(parent)) {
        errors.push(`增补地点父地点不存在或循环 ${id} · ${text(parent) || "未编号"}`);
        return index;
      }
      chain.add(parent);
      parent = added.get(parent).父地点;
    }
    for (const link of chain) known.add(link);
  }

  const sources = [...index.资料清单];
  const originals = new Map(sources.map((row, position) => [row?.路径, position]));
  const paths = new Set();
  for (const row of extra.资料清单) {
    const path = text(row?.路径);
    if (!path || path !== row.路径 || path !== posix.normalize(path) || paths.has(path) ||
        !Array.isArray(row.地点) || !row.地点.length ||
        new Set(row.地点).size !== row.地点.length || !row.地点.every(id => added.has(id)) ||
        !files.matches({ 路径: path, SHA256: row.摘要 })) {
      errors.push(`增补资料路径、关联或摘要无效 ${path}`);
      return index;
    }
    paths.add(path);
    const position = originals.get(path);
    if (position === undefined) {
      sources.push(row);
      continue;
    }
    const old = sources[position];
    if (text(old.摘要).toLowerCase() !== row.摘要.toLowerCase() || !Array.isArray(old.地点) ||
        row.地点.some(id => old.地点.includes(id))) {
      errors.push(`增补资料与基准冲突 ${path}`);
      return index;
    }
    sources[position] = { ...old, 地点: [...old.地点, ...row.地点] };
  }

  return {
    ...index,
    版本: `${baseVersion} + ${version}`,
    地点: [...index.地点, ...extra.地点],
    增补编号: [...added.keys()],
    资料清单: sources,
  };
}
