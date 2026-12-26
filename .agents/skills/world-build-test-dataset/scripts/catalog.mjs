import { withAdditions } from "./registry.mjs";
import { basename } from "node:path";
import { realpathSync } from "node:fs";
import { directions, imagePath, isSeedream, list, localFiles, supplements, text } from "./local-images.mjs";

const photoKinds = ["地面实拍", "航拍"];
const otherKinds = ["卫星图", "地图", "公告", "图纸", "实测记录", "文献"];
const captionFields = ["站位", "朝向", "俯仰", "可见内容", "遮挡", "可信度"];
const base = "test/dataset";

function sourceInfo(row) {
  const title = text(row.题名) || text(row.标题) || text(row.编号);
  const origin = [row.出处, row.原始链接, row.链接, row.来源, row.页面].find(text);
  const frame = row.视频秒;
  return {
    title, origin: text(origin), license: text(row.授权),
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

function photoEntry(row, file, place) {
  const meta = sourceInfo(row);
  const kind = text(row.影像类型);
  const caption = interpretation(row);
  const view = text(row.视角组);
  const direction = text(row.方位);
  const image = { ...file, ...meta, kind: kind || "类型待核", caption, view, direction, note: text(row.说明) };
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
    place.gaps.push(`${meta.title} · ${reason}`);
    return;
  }
  if (!view) place.gaps.push(`${meta.title} · 待划分独立视角`);
  place.photos.push(image);
}

function addSheet(row, file, place) {
  const angles = [...new Set(list(row.方向).filter(text))];
  place.boards.push({
    ...file, ...sourceInfo(row), angles, series: text(row.图组),
    prompt: text(row.提示词), review: text(row.复核),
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
    if (!board && !lead && !["S", "A", "B"].includes(row?.等级)) continue;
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
    for (const ref of list(feature?.参考图)) {
      if (levels.get(ref?.来源) !== "C" || !imagePath(ref?.路径)) continue;
      const file = await files.image(ref, place.errors);
      if (file) place.models.push({
        ...file, title, direction: text(ref.方位) || directions.find(d => label === d),
        note: list(feature.观察点).filter(text).join(" · "),
      });
    }
  }
}

function summarize(place) {
  // The same bytes cannot prove both a render/document and a real subject.
  const excluded = new Set([...place.boards, ...place.models, ...place.other.filter(i => !i.reason)].map(i => i.hash));
  // A less detailed duplicate must not hide an already classified image.
  place.boards.sort((a, b) => b.angles.length - a.angles.length);
  place.photos.sort((a, b) => Number(!!b.view) - Number(!!a.view));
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
  const sets = new Map();
  for (const board of place.boards) {
    const name = board.series || board.hash;
    if (!sets.has(name)) sets.set(name, new Set());
    for (const angle of board.angles) sets.get(name).add(angle);
  }
  place.five = [...sets.values()].some(group => directions.every(angle => group.has(angle)));
  place.three = !place.five && Math.max(0, ...Array.from(sets.values(), group => group.size)) === 3;
  place.views = new Set(place.photos.map(i => i.view).filter(Boolean)).size;
  place.unread = [...place.photos, ...place.other].filter(i =>
    i.reason || captionFields.some(key => !i.caption[key])).length;
  if (!place.photos.length) place.gaps.unshift("待采集可辨认主体的地面实拍或航拍");
  else if (place.views < 5) place.gaps.unshift(`距五个独立实景视角还差 ${5 - place.views} 个`);
  if (!place.five) place.gaps.push("即梦 5.5 五个方向尚未集齐");
  if (place.unread) place.gaps.push(`${place.unread} 张图片待判读或复核`);
  if (place.leads.length) place.gaps.push(`${place.leads.length} 条来源待保存本地图片`);
  place.gaps = [...new Set(place.gaps)];
  return place;
}

async function readPlace(files, row, extras) {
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
    aliases: [...list(row.别名), ...list(info.别名)].filter(text),
    stage: text(row.状态), errors, duplicates: 0,
    gaps: [current?.待补, info.现实缺口, ...list(row.待补)].filter(text),
    photos: [], boards: [], models: [], other: [], leads: [],
  };
  const sources = list(evidence);
  await sourceImages(files, [...extras, ...sources], place);
  currentSources(files, current, place);
  await modelImages(files, dir, sources, place);
  return summarize(place);
}

export async function collectReport(service) {
  const root = realpathSync(service);
  const files = localFiles(root);
  const errors = [];
  const index = withAdditions(root, files.json(base + "/索引.json", errors, null), errors);
  const added = new Set(index?.增补编号);
  const registered = new Map();
  if (index && !Array.isArray(index.地点)) errors.push("索引的地点字段必须是数组");
  for (const row of list(index?.地点)) {
    const id = row?.编号;
    if (!text(id) || !/^\d{3,}$/.test(id) || !text(row.目录) ||
        !row.目录.startsWith(id + "-") || /[\\/:\0]/.test(row.目录) || registered.has(id)) {
      errors.push(`无效或重复的地点编号及目录 · ${text(id) || "未编号"}`);
    } else registered.set(id, row);
  }
  const rows = [...registered.values()];
  const known = new Set(rows.map(r => r.目录));
  const unlisted = files.dirs(base, errors).filter(dir => !known.has(dir));
  const unassigned = [];
  const extra = supplements(files, rows, errors, unassigned);
  const places = [];
  // Limit simultaneous decodes of high-resolution originals and preserve index order.
  for (let start = 0; start < rows.length; start += 3) {
    const batch = rows.slice(start, start + 3).map(row => readPlace(files, row, extra.get(row.编号)));
    places.push(...await Promise.all(batch));
  }
  for (const place of places) place.added = added.has(place.id);
  const count = predicate => places.filter(predicate).length;
  const totals = {
    增补地点: added.size, 增补有实景: count(p => p.added && p.photos.length), 增补有模型: count(p => p.added && p.models.length),
    地点: places.length, 有实景影像: count(p => p.photos.length), 无实景影像: count(p => !p.photos.length),
    三个以上实景视角: count(p => p.views >= 3), 五个以上实景视角: count(p => p.views >= 5),
    即梦五视图: count(p => p.five), 仅即梦三视图: count(p => p.three),
    ...Object.fromEntries(otherKinds.map(kind => [kind, count(p => p.other.some(i => i.kind === kind))])),
    待判读地点: count(p => p.unread), 错误: errors.length + places.reduce((n, p) => n + p.errors.length, 0),
  };
  return {
    service: basename(root), version: String(index?.版本 ?? ""), generated: new Date().toISOString(),
    indexed: Array.isArray(index?.地点), errors, unlisted, unassigned, totals, places, directions, otherKinds,
  };
}
