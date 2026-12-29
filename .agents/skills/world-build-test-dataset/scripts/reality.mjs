// Keep generation, strict Sculta export and independent photo acceptance separate.
import { directions, list, text } from "./local-images.mjs";
import { measureMarks } from "../../world-create-blender-model/scripts/local-marks.mjs";
import { compareGeometry, validRect } from "../../world-create-blender-model/scripts/match-geometry.mjs";

export const thresholds = Object.freeze({ white: 99, sheet: 98 });
const pending = reason => ({ status: "待核", score: null, reason });
const fail = reason => ({ status: "判退", score: null, reason });
const overlap = ([x,y,w,h], [a,b,c,d]) => x < a+c && a < x+w && y < b+d && b < y+h;
const imageBox = image => [0, 0, image.width, image.height];
const validPhoto = p => p && p.grade === "A" && ["地面实拍", "航拍"].includes(p.kind) &&
  text(p.view) && text(p.origin) && text(p.license);
const unique = refs => refs.length === new Set(refs).size;

// A second crop of a modelling photo, or another image from its camera
// station, cannot be an independent check. Apply the same exclusion to the
// list shown in the report and to every direction that gets a score.
function independent(photo, photos, fit) {
  return validPhoto(photo) && text(photo.direction) && !fit.has(photo.hash) &&
    !photos.some(p => fit.has(p.hash) && p.view === photo.view);
}

function sourcePhotos(place) {
  return place._sourcePhotos || place.photos;
}

function inputExists(place, hash) {
  return sourcePhotos(place).some(p => p.hash === hash && validPhoto(p));
}

function reviewCameras(place, fit, images) {
  const outputs = new Set(Object.values(images).map(image => image?.hash));
  const seen = new Set(), candidates = [];
  for (const photo of place.photos) {
    if (!independent(photo, sourcePhotos(place), fit) || outputs.has(photo.hash) ||
        seen.has(photo.view) || candidates.includes(photo.hash)) continue;
    seen.add(photo.view);
    candidates.push(photo.hash);
  }
  // A lower bound only. A fully visible face and a valid calibration still
  // have to be established for each of the five required directions.
  return { candidates, shortfall: Math.max(0, directions.length - candidates.length) };
}

function measure(kind, direction, place, item, image, blocked, fit) {
  const ref = item?.逐向?.[direction];
  const info = { direction, review: text(ref?.说明), reference: text(ref?.实拍), image: image?.hash };
  const photo = place.photos.find(p => p.hash === info.reference);
  if (photo) info.reference = photo.hash;
  else delete info.reference;
  if (kind === "sheet" && image && validRect(ref?.图格, image.width, image.height)) info.region = ref.图格;
  if (text(ref?.结构错误) || ref?.结构正确 === false) {
    return { ...info, ...fail(text(ref.结构错误) || "关键结构错误") };
  }
  if (kind === "sheet" && (ref?.正交同向 === false || ref?.标注正确 === false || ref?.外观正确 === false)) {
    return { ...info, ...fail(text(ref.说明) || "图板方位、标注或外观不符") };
  }
  if (!image || blocked) return { ...info, ...pending(blocked || "缺同版原图") };
  if (!photo) return { ...info, ...pending(info.review || "缺同地点已核实的独立实景") };
  if (photo.hash === image.hash || !independent(photo, sourcePhotos(place), fit))
    return { ...info, ...pending("实景缺少机位、来源、许可或与建模证据重合") };
  if (photo.direction !== direction && !text(ref.方位依据)) return { ...info, ...pending("实拍方位与验收方向未配准") };
  const box = kind === "sheet" ? ref.图格 : imageBox(image);
  if (!validRect(box, image.width, image.height)) return { ...info, ...pending("缺正确的原板图格坐标") };

  const base = place._reality?.基准?.[direction];
  const result = state => ({ ...info, ...state });
  if (!base || base.实拍 !== photo.hash || !base.标注 || !ref.标注) return result(pending("缺独立实景标注或同向投影标注"));
  if (ref.对照图 !== image.hash || !text(place._reality.正面基准) || !text(ref.标定) || !text(base.标尺依据) ||
      !text(ref.核查) || base.全貌可辨 !== true || ref.无关键遮挡 !== true ||
      ref.结构正确 !== true || ref.正交同向 !== true ||
      (kind === "sheet" && (ref.外观正确 !== true || ref.标注正确 !== true))) {
    return result(pending("标定、朝向、全貌、结构或外观尚未核实"));
  }
  try {
    const metrics = compareGeometry(base.标注, ref.标注, imageBox(photo), box);
    const ok = metrics.score >= thresholds[kind];
    return { ...info, ...metrics, status: ok ? "通过" : "判退",
      reason: ok ? text(ref.核查) : "实景匹配低于 " + thresholds[kind] + "%",
      calibration: text(ref.标定), validation: text(ref.核查), scale: text(base.标尺依据),
      labels: { photo: base.标注, result: ref.标注 } };
  } catch (e) {
    return result(pending(e.message));
  }
}

export function evaluateVersion(kind, place, item, images, blocked = "", used = []) {
  const fit = new Set(used);
  const faces = directions.map(direction => measure(kind, direction, place, item, images[direction], blocked, fit));
  // Do not count two panels cut from the same area, or a single viewpoint twice.
  for (let i=0; i<faces.length; i++) for (const b of faces.slice(i+1)) {
    const a = faces[i];
    const same = a.reference && b.reference && (a.reference === b.reference ||
      place.photos.find(p => p.hash === a.reference)?.view === place.photos.find(p => p.hash === b.reference)?.view);
    const shared = a.region && b.region && overlap(a.region, b.region);
    if (!same && !shared) continue;
    for (const face of [a,b]) if (face.status !== "判退") Object.assign(face, pending(shared ? "图格相互重叠" : "重复使用同一实景机位"));
  }
  const critical = text(item?.结构错误);
  const rejected = faces.filter(x => x.status === "判退");
  const measured = faces.filter(x => x.score != null);
  const score = measured.length === directions.length ? Math.min(...measured.map(x => x.score)) : null;
  const worst = score == null ? [] : measured.filter(x => x.score === score).map(x => x.direction);
  const status = critical || rejected.length ? "判退" : score == null || blocked ? "待核" : "合格";
  const reason = critical || rejected.map(x => x.direction + " · " + x.reason).join("，") ||
    blocked || (score == null ? "待核 " + faces.filter(f => f.status === "待核").map(f => f.direction).join("、") : "");
  return { kind, version: text(item?.版本), status, reason, faces, score, worst, measured: measured.length,
    cameras: reviewCameras(place, fit, images),
    note: text(item?.说明), fix: text(item?.纠错), predecessor: text(item?.上版), threshold: thresholds[kind],
    generation: text(item?.生成标识), sourceModel: text(item?.白模清单), partial: item?.范围 === "局部" };
}

// A useful observation can disprove a feature without calibrating the entire
// face. Its rectangle refers to the original file, not a scaled preview.
function checkVersion(kind, place, item, images, blocked, fit, title, byPlace) {
  const checks = [];
  const field = kind === "white" ? "白模" : "图板";
  const faces = { ...item.逐向 };
  for (const row of list(item.局部核对)) {
    const id = text(row?.地点) || place.id;
    const photo = byPlace.get(id)?.photos.find(p => p.hash === row?.实拍);
    if (!validPhoto(photo) || !directions.includes(row?.方向) ||
        !validRect(row?.范围, photo.width, photo.height) ||
        !text(row?.实景) || !text(row?.[field]) || typeof row.关键错误 !== "boolean") {
      place.errors.push(title + " · 局部核对缺少可追溯的照片、原图范围、方向或判读");
      continue;
    }
    checks.push({ id, reference: photo.hash, region: row.范围, direction: row.方向,
      observed: text(row.实景), modeled: text(row[field]), critical: row.关键错误,
      role: id !== place.id ? "旁证" : fit.includes(photo.hash) ? "推理实拍" :
        kind === "sheet" ? "对照实拍" : "留出实拍" });
  }
  for (const c of checks) if (c.critical && !text(faces[c.direction]?.结构错误)) {
    faces[c.direction] = { ...faces[c.direction], 结构错误: c.modeled };
  }
  const checksValid = item.局部核对 == null || (Array.isArray(item.局部核对) && checks.length === item.局部核对.length);
  if (item.局部核对 != null && !Array.isArray(item.局部核对)) place.errors.push(title + " · 局部核对须为数组");
  const result = evaluateVersion(kind, place, { ...item, 逐向: faces }, images,
    checksValid ? blocked : "局部核对记录待修正", fit);
  return { ...result, checks, clarification: text(item.复核说明) };
}

async function whiteVersion(place, item, files, byPlace) {
  const ref = item?.清单;
  const errors = place.errors;
  const data = files.matches(ref) ? files.json(ref.路径, errors, null, true) : null;
  const title = "Sculta " + text(item?.版本);
  if (!data || data.工具 !== "Sculta" || !text(data.版本) ||
      !text(data.源文件?.路径).endsWith(".sculta") || !text(data.导出?.路径).endsWith(".glb") ||
      ![data.源文件,data.导出,data.严格检查].every(files.matches)) {
    errors.push(title + " · 清单、源、GLB 或检查记录缺失或已变更");
    return null;
  }
  const check = files.json(data.严格检查.路径, errors, null, true);
  const parts = Object.values(check?.parts || {});
  let clean = parts.length > 0 && parts.every(p => p?.watertight === true && p.consistent_winding === true &&
    p.boundary_edges === 0 && p.non_manifold_edges === 0 && p.degenerate_faces === 0 && p.nan_verts === 0) &&
    check?.ok === true && check.strict === true && check.scene === true &&
    check.boolean_approximate === false && check.lint?.clean === true &&
    Array.isArray(check.lint?.findings) && !check.lint.findings.length &&
    Array.isArray(check.lint?.contacts) && Number.isSafeInteger(data.网格节点) && data.网格节点 > 0;
  if (!clean) errors.push(title + " · 全场景严格检查未通过");
  const images = {};
  for (const dir of directions) {
    const entry = data.投影?.[dir];
    if (!entry?.SHA256) { errors.push(title + " · 缺" + dir + "投影"); continue; }
    const image = await files.image(entry, errors);
    const section = entry.室内剖视;
    if (section !== undefined) {
      const names = list(section?.隐藏构件);
      const full = section?.完整投影;
      if (!image || !names.length || names.length >= parts.length || !unique(names) ||
          names.some(n => typeof n !== "string" || !Object.hasOwn(check.parts, n)) ||
          section.保留构件数 !== parts.length - names.length || !full?.SHA256 ||
          full.SHA256 === entry.SHA256 || !files.matches(full) || !await files.image(full, errors)) {
        errors.push(title + " · " + dir + "室内剖视缺完整投影或构件清单不符");
        clean = false;
      }
    }
    if (image) images[dir] = { ...image, direction: dir, title: dir + (section ? "室内剖视图" : "图"), view: title, grade: "C" };
  }
  const fit = list(item.推理实拍);
  const context = list(item.旁证).map(row => ({
    id: text(row?.地点), hash: text(row?.实拍), note: text(row?.说明),
  }));
  const anchored = Boolean(fit.length && unique(fit) && text(item.说明) && place.photos.length &&
    fit.every(hash => inputExists(place, hash)) &&
    context.every(ref => ref.note && byPlace.get(ref.id)?.photos.some(p => p.hash === ref.hash && validPhoto(p))));
  const distinct = new Set(Object.values(images).map(img => img.hash)).size === directions.length;
  const blocked = !clean ? "白模严格检查待复核" : !distinct ? "投影缺失或重复" :
    !anchored ? "缺少同地点推理照片或记录" : item.范围 === "局部" ? "仅局部建模" : "";
  const inputs = [...fit, ...context.map(c => c.hash)];
  const result = checkVersion("white", place, item, images, blocked, inputs, title, byPlace);
  return { ...result, cameras: anchored ? result.cameras : null,
    source: data.源文件.路径, mesh: data.导出.路径, hash: ref.SHA256,
    nodes: data.网格节点, clean, anchored, fit, context, images: Object.values(images), tool: data.版本 };
}

function sheetVersion(place, item = {}, board, models, byPlace) {
  const model = models.find(m => m.hash === item?.白模清单);
  const input = list(item?.推理实拍);
  const knownInputs = (item?.推理实拍 == null || Array.isArray(item.推理实拍)) &&
    input.every(h => inputExists(place, h));
  const blocked = board.partial || item?.范围 === "局部" ? "仅局部构件" :
    board.angles.length !== 5 || !directions.every(d => board.angles.includes(d)) ? "同一原板未登记全部五向" :
    !model?.clean || !model.anchored ? "缺可追溯的 Sculta 白模版本" :
    !knownInputs ? "提示词的实景来源待核" :
    !board.prompt || !board.origin || !board.license || !board.date || !text(item?.生成标识) ? "缺可核的即梦原板生成记录" : "";
  const images = Object.fromEntries(directions.map(d => [d,board]));
  const inputs = [...(model?.fit || []), ...(model?.context || []).map(c => c.hash), ...input];
  const result = checkVersion("sheet", place, item, images, blocked, inputs, "即梦 " + text(item.版本), byPlace);
  return { ...result, cameras: model?.anchored && knownInputs ? result.cameras : null,
    hash: board.hash, version: result.version || board.date || board.hash.slice(0, 10) };
}

function select(versions) {
  if (!versions.length) return { status: "未生成", score: null, worst: [], faces: [] };
  // A revision is indivisible. Preserve the strongest complete pass, otherwise
  // display the latest candidate (versions are recorded oldest first).
  return versions.filter(v => v.status === "合格").sort((a,b) => b.score - a.score)[0] ?? versions.at(-1);
}

// Read optional diagnostic measurements only after all versions have been
// verified. A regenerated board must not inherit an older board's marks.
export function localEvidence(row, place, white, sheet) {
  const direction = text(row?.方向), type = text(row?.方式), note = text(row?.说明);
  const feature = text(row?.特征), labels = list(row?.点名).map(text);
  if (!directions.includes(direction) || !feature || !note ||
      (type === "交比" && (labels.length !== 4 || !labels.every(Boolean) || !unique(labels)))) {
    throw Error("局部量测需方向、特征、说明和对应点名");
  }
  const model = white.find(v => v.hash === row.白模清单);
  const ref = place.photos.find(p => p.hash === row.实拍?.SHA256);
  const view = model?.images.find(i => i.direction === direction);
  if (!validPhoto(ref) || !model || !view) throw Error("局部量测缺同地点原片或同版白模投影");
  function read(record, img, role, bounds = imageBox(img)) {
    if (!img?.hash || record?.SHA256 !== img.hash ||
        !validRect(bounds, img.width, img.height)) throw Error("局部量测来源或图格已变更");
    const points = record.标点, tolerance = record.误差像素;
    const metrics = measureMarks(type, points, tolerance, bounds);
    return { hash: img.hash, role, points, tolerance, bounds, ...metrics };
  }
  const samples = [read(row.实拍, ref, model.fit.includes(ref.hash) ? "推理实拍" : "对照实拍"),
    read(row.白模, view, "白模 " + model.version)];
  if (!samples[0].points.length) throw Error("局部量测缺实拍标点");
  if (row.图板 != null) {
    const board = place.boards.find(b => b.hash === row.图板.SHA256);
    const version = sheet.find(s => s.hash === board?.hash);
    const box = version?.faces.find(f => f.direction === direction)?.region;
    if (!board || !box) throw Error("局部量测缺指定图板的同向图格");
    samples.push(read(row.图板, board, "即梦 " + version.version, box));
  }
  const [a, ...rest] = samples;
  for (const b of rest) {
    b.mismatch = type === "交比" ? a.high < b.low || b.high < a.low : b.count !== a.count;
  }
  return { direction, type, feature, note, labels, samples };
}

// Report declared photo dependencies even when an earlier check already
// blocked a face. The results are diagnostic and do not change any score.
function photoReferenceIssues(row, place, byPlace, issue) {
  const trimmed = value => typeof value === "string" ? value.trim() : value;
  function check(field, hash, id = place.id, needsSelection = true) {
    if (hash == null || hash === "") return;
    const digest = typeof hash === "string" && /^[a-f\d]{64}$/i.test(hash) ? hash : undefined;
    const owner = byPlace.get(id);
    const source = owner && sourcePhotos(owner).find(p => p.hash === digest);
    const photo = needsSelection ? owner?.photos.find(p => p.hash === digest) : source;
    const reason = !digest ? "摘要无效" : !owner ? "地点无效" : !source ? "原图不在有效实景清单" :
      !photo ? "原图未入选" : !validPhoto(photo) ? "原图缺少机位、出处或授权" : "";
    if (reason) issue({ 地点: place.id, 引用: field, 目标地点: /^\d{3,}$/.test(id) ? id : undefined, SHA256: digest, 问题: reason });
  }
  for (const direction of directions) check(`基准/${direction}/实拍`, row.基准?.[direction]?.实拍);
  for (const field of ["白模", "图板"]) {
    for (const [index, item] of list(row[field]).entries()) {
      const path = `${field}[${index + 1}]`;
      for (const direction of directions) check(`${path}/逐向/${direction}/实拍`, trimmed(item?.逐向?.[direction]?.实拍));
      for (const [n, hash] of list(item?.推理实拍).entries()) check(`${path}/推理实拍[${n + 1}]`, hash, place.id, false);
      for (const [n, ref] of list(item?.局部核对).entries()) {
        check(`${path}/局部核对[${n + 1}]/实拍`, ref?.实拍, text(ref?.地点) || place.id);
      }
      if (field === "白模") for (const [n, ref] of list(item?.旁证).entries()) {
        check(`${path}/旁证[${n + 1}]/实拍`, trimmed(ref?.实拍), text(ref?.地点));
      }
    }
  }
  for (const [n, ref] of list(row.局部量测).entries()) check(`局部量测[${n + 1}]/实拍`, ref?.实拍?.SHA256);
}

export async function applyReality(files, places, errors, referenceIssue) {
  const path = "test/实景验收.json";
  const input = files.json(path, errors, { 版本: 1, 地点: [] });
  const entries = new Map();
  const known = new Map(places.map(p => [p.id, p]));
  if (input?.版本 !== 1 || !Array.isArray(input?.地点)) errors.push(path + " · 版本或地点格式错误");
  else for (const row of input.地点) {
    if (!known.has(row?.编号) || entries.has(row.编号)) errors.push(path + " · 地点无效或重复 " + text(row?.编号));
    else entries.set(row.编号, row);
  }
  for (const place of places) {
    const row = entries.get(place.id) ?? {};
    if (referenceIssue) photoReferenceIssues(row, place, known, referenceIssue);
    place._reality = row;
    const white = [], sheet = [];
    const records = new Map();
    for (const item of list(row.白模)) {
      if (!text(item?.版本) || white.some(m => m.version === item.版本 || m.hash === item.清单?.SHA256)) {
        place.errors.push("白模版本为空或重复"); continue;
      }
      const result = await whiteVersion(place, item, files, known);
      if (result) white.push(result);
    }
    for (const item of list(row.图板)) {
      if (!text(item?.版本) || !place.boards.some(b => b.hash === item.SHA256) || records.has(item.SHA256) ||
          [...records.values()].some(prev => text(prev.版本) === text(item.版本))) {
        place.errors.push("图板版本为空、重复或与本地点原图不符"); continue;
      }
      records.set(item.SHA256, item);
    }
    for (const board of place.boards) {
      const result = sheetVersion(place, records.get(board.hash), board, white, known);
      board.acceptance = result.status;
      board.version = result.version;
      board.generation = result.generation;
      sheet.push(result);
    }
    const order = [...records.keys()];
    sheet.sort((a,b) => order.indexOf(a.hash) - order.indexOf(b.hash));
    const bestWhite = select(white), bestSheet = select(sheet);
    const measurements = [];
    if (row.局部量测 != null && !Array.isArray(row.局部量测)) place.errors.push("局部量测须为数组");
    for (const entry of list(row.局部量测)) {
      try { measurements.push(localEvidence(entry, place, white, sheet)); }
      catch (e) { place.errors.push("局部量测 · " + e.message); }
    }
    place.quality = { measurements, front: text(row.正面基准), gap: text(row.待补),
      action: text(row.建议), prompt: text(row.待生成提示词),
      references: list(row.取证说明).map(text).filter(Boolean),
      white, sheet, whiteStatus: bestWhite.status, sheetStatus: bestSheet.status,
      whiteHash: bestWhite.hash, sheetHash: bestSheet.hash };
    delete place._reality;
  }
  const goal = input?.目标;
  if (goal != null && !(Number.isFinite(goal) && goal > 0 && goal <= 100)) errors.push(path + " · 覆盖目标需为百分数");
  return { thresholds, target: Number.isFinite(goal) && goal > 0 && goal <= 100 ? goal : null };
}
