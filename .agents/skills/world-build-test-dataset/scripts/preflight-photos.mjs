import { readFileSync } from "node:fs";
import { compareSupplements } from "./catalog.mjs";

function additions(before, after) {
  const counts = new Map();
  for (const item of before) {
    const key = JSON.stringify(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return after.filter(item => {
    const key = JSON.stringify(item);
    const count = counts.get(key) ?? 0;
    if (count > 0) counts.set(key, count - 1);
    return count === 0;
  });
}

function fileChanges(before, after) {
  const old = new Set(before.map(image => image.hash));
  const current = new Set(after.map(image => image.hash));
  return { 原有: old.size, 试算: current.size, 增加: [...current].filter(hash => !old.has(hash)),
    移除: [...old].filter(hash => !current.has(hash)) };
}

function catalogIssues(report) {
  return [...report.errors.map(问题 => ({ 问题 })),
    ...report.places.flatMap(place => place.errors.map(问题 => ({ 地点: place.id, 问题 })))];
}

function regressed(before, after) {
  return (before.score != null && (after?.score == null || after.score < before.score)) ||
    (["合格", "通过"].includes(before.status) && after?.status !== before.status) ||
    (before.status !== "判退" && after?.status === "判退");
}

function reviewRegressions(before, after) {
  const problems = [];
  const next = new Map(after.places.map(place => [place.id, place]));
  for (const place of before.places) {
    function record(field, hash, old, proposed) {
      if (regressed(old, proposed)) problems.push({ 地点: place.id, 验收: field, 版本摘要: hash, 方向: old.direction,
        原有: { 状态: old.status, 分数: old.score },
        试算: { 状态: proposed?.status ?? "缺少记录", 分数: proposed?.score ?? null } });
    }
    for (const [kind, field] of [["white", "白模"], ["sheet", "图板"]]) {
      for (const old of place.quality[kind]) {
        const current = next.get(place.id)?.quality[kind].find(version => version.hash === old.hash);
        record(field, old.hash, old, current);
        for (const face of old.faces) record(field, old.hash, face,
          current?.faces.find(entry => entry.direction === face.direction));
      }
    }
  }
  return problems;
}

export async function preflightPhotos(service, candidates) {
  const { before, after, issues, previousReferences, proposedReferences } = await compareSupplements(service, candidates);
  const existing = catalogIssues(before);
  const touched = new Set(candidates.map(row => row?.地点));
  const former = new Map(before.places.map(place => [place.id, place]));
  const places = [];
  for (const place of after?.places ?? []) {
    const old = former.get(place.id);
    const photos = fileChanges(old?.photos ?? [], place.photos);
    const other = fileChanges(old?.other ?? [], place.other);
    if (touched.has(place.id) || photos.增加.length || photos.移除.length || other.增加.length || other.移除.length) {
      places.push({ 地点: place.id, 实景: photos, 辅助影像: other,
        独立视角: [old?.views ?? 0, place.views], 已知方位: [old?.bearings ?? 0, place.bearings] });
    }
  }
  return {
    已试算: after !== null, 候选问题: issues, 地点: places,
    原有问题: { 资料: existing, 验收引用: previousReferences },
    新增问题: { 资料: after ? additions(existing, catalogIssues(after)) : [],
      验收引用: after ? additions(previousReferences, proposedReferences) : [],
      验收退化: after ? reviewRegressions(before, after) : [] },
    已恢复验收引用: after ? additions(proposedReferences, previousReferences) : [],
  };
}

if (import.meta.main) {
  try {
    const [service, manifest, ...extra] = process.argv.slice(2);
    if (!service || service.startsWith("-") || !manifest || extra.length) {
      throw Error("用法：bun preflight-photos.mjs <服务根目录> <候选清单.json>");
    }
    const candidates = JSON.parse(readFileSync(manifest, "utf8"));
    const result = await preflightPhotos(service, candidates);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.候选问题.length ? 2 : Number(Object.values(result.新增问题).some(issues => issues.length));
  } catch (e) {
    console.error(e instanceof SyntaxError ? "候选清单不是有效的 JSON" :
      e.code ? `无法读取服务或候选清单（${e.code}）` : e.message);
    process.exitCode = 2;
  }
}
