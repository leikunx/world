import { basename } from "node:path";
import { realpathSync } from "node:fs";
import { applyReality } from "./reality.mjs";
import { stairReview } from "./stairs.mjs";
import { withAdditions } from "./registry.mjs";
import { attachScores } from "./place-score.mjs";
import { placeWeights, weightedCoverage } from "./weights.mjs";
import { bearing, photoLimit, selectPhotos } from "./select-photos.mjs";
import { directions, imagePath, isSeedream, list, localFiles, supplements, text } from "./local-images.mjs";

const photoKinds = ["地面实拍", "航拍"];
const otherKinds = ["卫星图", "地图", "公告", "图纸", "实测记录", "文献"];
const captionFields = ["站位", "朝向", "俯仰", "可见内容", "遮挡", "可信度"];
const base = "test/dataset";

function sourceInfo(row) {
  const title = text(row.题名) || text(row.标题) || text(row.编号);
  const origin = [row.出处, row.原始链接, row.链接, row.来源, row.页面].find(text);
  const frame = row.视频秒;
  const aliases = list(row.其他出处).map(item => ({
    title: text(item?.题名), origin: text(item?.出处),
  })).filter(item => item.origin && item.origin !== origin);
  return {
    title, origin: text(origin), license: text(row.授权), author: text(row.作者),
    ...(aliases.length ? { aliases } : {}),
    published: text(row.发布日期), eventDate: text(row.活动日期),
    date: text(row.拍摄日期) || text(row.拍摄时间) || text(row.生成日期),
    collected: text(row.采集日期) || text(row.采集日),
    second: Number.isFinite(frame) && frame >= 0 ? frame : undefined,
  };
}

function interpretation(row) {
  const ai = row.AI判读;
  const caption = {};
  for (const key of captionFields) {
    if (text(ai?.[key])) caption[key] = text(ai[key]);
  }
  return caption;
}

function isAnnotatedMap(row) {
  return row?.等级 === "D" && ["地图", "卫星图"].includes(row.影像类型) &&
    row.主体可辨 === true && text(row.AI判读?.可见内容);
}

function photoEntry(row, file, place) {
  const meta = sourceInfo(row);
  const kind = text(row.影像类型);
  const caption = interpretation(row);
  const view = text(row.视角组);
  const direction = bearing(text(row.方位));
  const image = { ...file, ...meta, grade: row.等级, kind: kind || "类型待核", caption, view, direction, note: text(row.说明) };
  if (text(row.地点复核)) place.notices.push(text(row.地点复核));
  if (otherKinds.includes(kind)) {
    place.other.push(image);
    return;
  }
  let reason;
  if (!photoKinds.includes(kind) || row.等级 !== "A") reason = "待确认影像类型与等级";
  else if (row.主体可辨 !== true) reason = row.主体可辨 === false ? "主体难辨" : "待确认主体";
  else if (row.采集方式 === "视频帧" && meta.second == null) reason = "缺少取帧时刻";
  if (reason) {
    place.other.push({ ...image, reason });
    return;
  }
  if (text(row.取景)) image.framing = text(row.取景);
  if (row.关注区域 !== undefined) {
    const region = list(row.关注区域);
    const [x, y, width, height] = region;
    if (region.length === 4 && region.every(Number.isInteger) && x >= 0 && y >= 0 &&
        width > 0 && height > 0 && x + width <= file.width && y + height <= file.height) {
      image.region = region;
    } else place.errors.push(`${meta.title} · 关注区域超出原图或格式错误，改用全图`);
  }
  if (text(row.选片说明)) place.selection = text(row.选片说明);
  place.photos.push(image);
}

function addSheet(row, file, place) {
  const angles = [...new Set(list(row.方向).filter(text))];
  place.boards.push({
    ...file, ...sourceInfo(row), angles, series: text(row.图组),
    prompt: text(row.提示词), review: text(row.复核), partial: row.范围 === "局部",
    attribution: text(row.归属依据),
  });
  if (!angles.length) place.gaps.push(`${row.编号} · 待核对即梦图板方向`);
}

function currentSources(files, record, place) {
  if (!text(record?.清单) || !list(record.来源编号).length) return;
  const data = files.json(record.清单, place.errors, null, true);
  const referenced = new Map(list(data?.来源).map(item => [item?.编号, item]));
  for (const id of record.来源编号) {
    const row = referenced.get(id);
    if (!row) {
      place.gaps.push(`现状资料 ${id} · 待核对出处`);
      continue;
    }
    const meta = sourceInfo(row);
    if (meta.origin && [...place.leads, ...place.photos, ...place.other].some(i => i.origin === meta.origin)) continue;
    place.leads.push({ ...meta, note: text(row.判读) });
  }
  place.sourceHint = text(record.取证说明);
}

async function sourceImages(files, rows, place) {
  for (const row of rows) {
    const board = row?.影像类型 === "即梦图板";
    const lead = row?.等级 === "E" && row.待采集 === true;
    // Reviewed annotated maps remain estimates and never become real photos.
    if (!board && !lead && !isAnnotatedMap(row) && !["S", "A", "B"].includes(row?.等级)) continue;
    if (board && (row.等级 !== "D" || !isSeedream(row.工具))) {
      place.gaps.push(`${row.编号} · 待核对即梦 5.5 版本及 D 级标记`);
      continue;
    }
    if (lead || !imagePath(row.路径) || /^(?:https?:|data:|\/\/)/i.test(row.路径)) {
      const source = sourceInfo(row);
      if (!source.origin && /^https?:\/\//i.test(row.路径)) source.origin = row.路径;
      place.leads.push({ ...source, note: text(row.说明) || text(row.使用边界) });
      continue;
    }
    const file = await files.image(row, place.errors);
    if (!file) continue;
    if (board) addSheet(row, file, place);
    else photoEntry(row, file, place);
  }
}

async function modelImages(files, dir, sources, place) {
  const levels = new Map(sources.map(s => [s?.编号, s?.等级]));
  const prefix = dir + "/02-标准视图";
  for (const view of files.dirs(prefix, place.errors)) {
    const path = `${prefix}/${view}/特征描述.json`;
    const feature = files.json(path, place.errors, null);
    const title = view.replace(/^\d+-/, "");
    const label = title.replace(/图$/, "").replace(/侧面$/, "侧");
    // Geographic views stay geographic. The front of a building need not face south.
    const fromTitle = label === "垂直俯视" ? "俯视" :
      directions.includes(label) || /^(?:[东南西北]{1,2}斜视|[东南西北]向[东南西北])$/.test(label) ? label : "";
    for (const ref of list(feature?.参考图)) {
      if (levels.get(ref?.来源) !== "C" || !imagePath(ref?.路径)) continue;
      const file = await files.image(ref, place.errors);
      if (file) place.models.push({
        ...file, title, direction: text(ref.方位) || fromTitle,
        note: list(feature.观察点).filter(text).join(" · "),
      });
    }
  }
}

function summarize(place, archived) {
  // The same bytes cannot prove both a render/document and a real subject.
  const excluded = new Set([...place.boards, ...place.models, ...place.other.filter(i => !i.reason)].map(i => i.hash));
  // A less detailed duplicate must not hide an already classified image.
  place.boards.sort((a, b) => b.angles.length - a.angles.length);
  place.photos.sort((a, b) => Number(!!b.view) - Number(!!a.view) ||
    Number(!!b.direction) - Number(!!a.direction));
  const seen = new Set();
  for (const key of ["boards", "models", "photos", "other"]) {
    place[key] = place[key].filter(image => {
      if (key === "photos" && excluded.has(image.hash)) {
        place.errors.push(`${image.title} · 与生成图、模型或辅助资料内容相同，未计实景`);
        return false;
      }
      if (seen.has(image.hash)) {
        place.duplicates++;
        return false;
      }
      seen.add(image.hash);
      return true;
    });
  }
  for (const image of place.other) {
    if (image.reason) place.gaps.push(`${image.title} · ${image.reason}`);
  }
  // Transcriptions and reprints qualify only when linked to a local image of this place.
  const saved = new Set([...place.photos, ...place.other].flatMap(i =>
    [i.origin, ...list(i.aliases).map(a => a.origin)]).filter(Boolean));
  for (const source of archived || []) saved.add(source);
  place.leads = place.leads.filter(i => {
    if (!i.origin) return true;
    if (saved.has(i.origin)) return false;
    saved.add(i.origin);
    return true;
  });
  const candidates = place.photos;
  // Preserve deduplicated source records for tracing model inputs until
  // applyReality finishes. Only the curated selection can enter a review.
  place._sourcePhotos = candidates;
  place.photos = selectPhotos(candidates);
  place.unselected = candidates.length - place.photos.length;
  place.bearings = new Set(place.photos.map(i => i.direction).filter(Boolean)).size;
  for (const image of place.photos) {
    if (!image.view) place.gaps.push(`${image.title} · 待划分独立视角`);
    if (!image.direction) place.gaps.push(`${image.title} · 拍摄方位待核`);
  }
  const sets = new Map();
  for (const board of place.boards) {
    const name = (board.partial ? "局部/" : "整体/") + (board.series || board.hash);
    if (!sets.has(name)) sets.set(name, new Set());
    for (const angle of board.angles) sets.get(name).add(angle);
  }
  const complete = [...sets].filter(([,group]) => directions.every(angle => group.has(angle)));
  place.five = complete.length > 0;
  place.partial = place.five && complete.every(([name]) => name.startsWith("局部/"));
  place.three = !place.five && Math.max(0, ...Array.from(sets.values(), group => group.size)) === 3;
  place.views = new Set(place.photos.map(i => i.view).filter(Boolean)).size;
  place.unread = [...place.photos, ...place.other].filter(i =>
    i.reason || captionFields.some(key => !i.caption[key])).length;
  if (!place.photos.length) place.gaps.unshift("待采集可辨认主体的地面实拍或航拍");
  else if (place.views < 5) place.gaps.unshift(`距五个独立实景视角还差 ${5 - place.views} 个`);
  else if (place.bearings < 5) place.gaps.unshift(`已有 ${place.views} 个独立机位，已知方位 ${place.bearings} 个。优先核对或补拍其他方向。`);
  if (!place.five) place.gaps.push("即梦 5.5 五个方向尚未集齐");
  if (place.unread) place.gaps.push(`${place.unread} 张图片待判读或复核`);
  if (place.leads.length) place.gaps.push(`${place.leads.length} 条来源待保存本地图片`);
  place.gaps = [...new Set(place.gaps)];
  place.notices = [...new Set(place.notices)];
  return place;
}

async function readPlace(files, row, extras, archived) {
  const dir = `${base}/${row.目录}`;
  const errors = [];
  const info = files.json(dir + "/地点.json", errors, {}, true) ?? {};
  const evidence = files.json(dir + "/01-真实资料/资料来源.json", errors, []);
  if (!Array.isArray(evidence)) errors.push("资料来源.json 应为数组");
  const current = files.json(dir + "/01-真实资料/现状出处.json", errors, {});
  const name = row.目录.slice(row.编号.length + 1);
  if ((info.编号 && info.编号 !== row.编号) || (info.名称 && info.名称 !== name)) {
    errors.push("索引与地点身份不符");
  }
  const place = {
    id: row.编号, name, type: text(info.类型) || text(row.类型),
    priority: text(row.现状优先级) || text(row.优先级) || text(info.优先级),
    aliases: [...new Set([...list(row.别名), ...list(info.别名)].filter(text))],
    stage: text(row.状态), errors, duplicates: 0,
    gaps: [current?.待补, ...list(row.待补)].filter(text),
    photos: [], boards: [], models: [], other: [], leads: [], notices: [],
  };
  if (text(info.现实缺口) && !place.gaps.join(" ").includes(info.现实缺口)) place.gaps.push(info.现实缺口);
  const sources = list(evidence);
  await sourceImages(files, [...extras, ...sources], place);
  currentSources(files, current, place);
  await modelImages(files, dir, sources, place);
  return summarize(place, archived);
}

// A verified local original can close a collection lead even after a stronger
// view replaced it. Never embed archived photos in the gallery or count them.
async function archivedSources(files, registered, errors) {
  const input = files.json("not-code/runtime/实景证据/存档.json", errors, []);
  const archived = new Map();
  if (!Array.isArray(input)) errors.push("实景存档应为数组");
  for (const row of list(input)) {
    const id = row?.地点;
    if (!registered.has(id) || !photoKinds.includes(row.影像类型) || !text(row.归档原因) ||
        !text(row.授权) || !text(row.出处) || !text(row.SHA256)) {
      errors.push("实景存档缺少地点、归档原因或原图信息 · " + (text(id) || "未编号"));
      continue;
    }
    if (!await files.image(row, errors) || row.主体可辨 !== true) continue;
    if (!archived.has(id)) archived.set(id, new Set());
    const item = sourceInfo(row);
    const sources = archived.get(id);
    sources.add(item.origin);
    for (const other of list(item.aliases)) sources.add(other.origin);
  }
  return archived;
}

// Candidate material has no verified place assignment. Keep it out of the
// place statistics even when the same image helps interpret a known scene.
async function pendingImages(files, registered, errors) {
  const input = files.json("test/待核影像.json", errors, []);
  if (!Array.isArray(input)) errors.push("待核影像应为数组");
  const groups = new Map();
  for (const row of list(input)) {
    const group = text(row?.候选);
    const refs = list(row?.关联地点);
    const meta = row && sourceInfo(row);
    if (!group || !photoKinds.includes(row.影像类型) || row.等级 !== "A" ||
        (row.关联地点 !== undefined && !Array.isArray(row.关联地点)) ||
        refs.some(code => !registered.has(code)) || !meta.origin || !meta.license || !meta.collected ||
        !text(row.说明) || captionFields.some(k => !text(row.AI判读?.[k])) ||
        (row.采集方式 === "视频帧" && meta.second == null)) {
      errors.push("待核影像缺少原始信息或关联无效 · " + (group || text(row?.编号)));
      continue;
    }
    const file = await files.image(row, errors);
    if (!file) continue;
    if (!groups.has(group)) groups.set(group, { name: group, refs: [], images: [] });
    const entry = groups.get(group);
    entry.refs = [...new Set([...entry.refs, ...refs])];
    if (!entry.images.some(i => i.hash === file.hash)) {
      entry.images.push({ ...file, ...meta, kind: row.影像类型, view: text(row.视角组),
        caption: interpretation(row), note: text(row.说明) });
    }
  }
  return [...groups.values()];
}

async function collect(root, files, { candidates = [], referenceIssue } = {}) {
  const errors = [];
  const index = withAdditions(root, files.json(base + "/索引.json", errors, undefined), errors);
  const registered = new Map();
  if (index !== undefined && !Array.isArray(index?.地点)) errors.push("索引的地点字段必须是数组");
  for (const row of list(index?.地点)) {
    const id = row?.编号;
    if (!text(id) || !/^\d{3,}$/.test(id) || !text(row.目录) ||
        !row.目录.startsWith(id + "-") || /[\\/:\0]/.test(row.目录) || registered.has(id)) {
      errors.push(`无效或重复的地点编号及目录 · ${text(id) || "未编号"}`);
    } else registered.set(id, row);
  }
  const rows = [...registered.values()];
  const additions = new Set(list(index?.增补编号));
  const known = new Set(rows.map(r => r.目录));
  const unlisted = files.dirs(base, errors).filter(dir => !known.has(dir));
  const unassigned = [];
  const extra = supplements(files, rows, errors, unassigned);
  for (const row of candidates) {
    if (extra.has(row.地点)) extra.get(row.地点).push(row);
    else errors.push(`图像补录预检期间地点已变更 · ${row.地点}`);
  }
  const archived = await archivedSources(files, registered, errors);
  const places = [];
  // Limit simultaneous decodes of high-resolution originals and preserve index order.
  for (let start = 0; start < rows.length; start += 3) {
    const batch = rows.slice(start, start + 3).map(row => readPlace(files, row, extra.get(row.编号), archived.get(row.编号)));
    places.push(...await Promise.all(batch));
  }
  const pending = await pendingImages(files, registered, errors);
  for (const p of places) {
    if (additions.has(p.id)) p.added = true;
  }
  const stairs = stairReview(files, places, errors);
  const quality = await applyReality(files, places, errors, referenceIssue);
  const plan = rows.length === list(index?.地点).length && placeWeights(root, index, files, errors);
  const weights = plan && weightedCoverage(plan, places);
  if (weights) weights.score = attachScores(files, plan, places, errors);
  for (const place of places) delete place._sourcePhotos;
  const count = predicate => places.filter(predicate).length;
  const totals = {
    地点: places.length, 有实景影像: count(p => p.photos.length), 无实景影像: count(p => !p.photos.length),
    实景原图: new Set(places.flatMap(p => p.photos.map(i => i.hash))).size,
    地点独立视角合计: places.reduce((total, p) => total + p.views, 0),
    三个以上实景视角: count(p => p.views >= 3), 五个以上实景视角: count(p => p.views >= 5),
    五个以上已知方位: count(p => p.bearings >= 5),
    即梦原图: new Set(places.flatMap(p => p.boards.map(i => i.hash))).size,
    即梦有原板: count(p => p.boards.length),
    即梦合格五视图: count(p => p.quality.sheetStatus === "合格"),
    即梦判退: count(p => p.quality.sheetStatus === "判退"),
    即梦待核: count(p => p.quality.sheetStatus === "待核"),
    Sculta白模: count(p => p.quality.white.length),
    Sculta合格白模: count(p => p.quality.whiteStatus === "合格"),
    Sculta待核: count(p => p.quality.whiteStatus === "待核"),
    Sculta判退: count(p => p.quality.whiteStatus === "判退"),
    已重生: count(p => p.quality.sheet.some(v => v.predecessor && v.generation)),
    待重生: count(p => p.quality.sheetStatus === "判退"),
    即梦五视图: count(p => p.five), 整体五视图: count(p => p.five && !p.partial),
    仅局部五视图: count(p => p.partial), 仅即梦三视图: count(p => p.three),
    有模型投影: count(p => p.models.length), 模型投影: places.reduce((n, p) => n + p.models.length, 0),
    增补地点: count(p => p.added), 增补有实景: count(p => p.added && p.photos.length),
    增补有模型: count(p => p.added && p.models.length),
    ...Object.fromEntries(otherKinds.map(kind => [kind, count(p => p.other.some(i => i.kind === kind))])),
    待判读地点: count(p => p.unread), 错误: errors.length + places.reduce((n, p) => n + p.errors.length, 0),
  };
  return {
    service: basename(root), version: String(index?.版本 ?? ""), generated: new Date().toISOString(), photoLimit,
    indexed: Array.isArray(index?.地点), errors, unlisted, unassigned, totals, places, directions, otherKinds, pending, stairs, quality, weights,
  };
}

export async function collectReport(service) {
  const root = realpathSync(service);
  return collect(root, localFiles(root));
}

async function checkCandidates(rows, registered, files) {
  const errors = [];
  for (const [index, row] of rows.entries()) {
    const id = text(row?.地点);
    const problem = message => errors.push({ 行: index + 1, 地点: /^\d{3,}$/.test(id) ? id : undefined, 问题: message });
    if (!registered.has(row?.地点)) { problem("缺少有效的正式地点编号"); continue; }
    const meta = sourceInfo(row);
    const photo = photoKinds.includes(row.影像类型);
    if (!(photo && row.等级 === "A" && row.主体可辨 === true) &&
        !(otherKinds.includes(row.影像类型) && (["S", "A", "B"].includes(row.等级) || isAnnotatedMap(row)))) {
      problem("影像类型、证据等级或主体判读不符"); continue;
    }
    if (!meta.origin || !meta.license || !meta.collected || captionFields.some(k => !text(row.AI判读?.[k])) ||
        (row.采集方式 === "视频帧" && meta.second == null)) {
      problem("缺少出处、授权、采集日期、六项判读或有效的视频时刻"); continue;
    }
    const digest = row.SHA256 ?? row.摘要;
    if (!imagePath(row.路径) || typeof digest !== "string" || !/^[a-f\d]{64}$/i.test(digest)) {
      problem("需要可解码的本地图片和 SHA-256 摘要"); continue;
    }
    const details = [];
    if (!await files.image(row, details)) problem(details[0].slice(`${row.路径} · `.length));
  }
  return errors;
}

export async function compareSupplements(service, candidates) {
  if (!Array.isArray(candidates)) throw Error("候选清单应为数组");
  const root = realpathSync(service);
  // Both runs use the same decoder cache. No paths or metadata bypass localFiles.
  const files = localFiles(root);
  const previousReferences = [], proposedReferences = [];
  const before = await collect(root, files, { referenceIssue: issue => previousReferences.push(issue) });
  const issues = before.indexed ? await checkCandidates(candidates, new Set(before.places.map(p => p.id)), files) :
    [{ 问题: "服务需要有效的地点索引" }];
  const after = issues.length ? null : candidates.length ?
    await collect(root, files, { candidates, referenceIssue: issue => proposedReferences.push(issue) }) : before;
  return { before, after, issues, previousReferences, proposedReferences: after === before ? previousReferences : proposedReferences };
}
