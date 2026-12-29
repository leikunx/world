// The planner prepares files only. A coordinator decides whether to delegate.
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { localFiles, text } from "./local-images.mjs";

const fields = ["站位", "朝向", "俯仰", "可见内容", "遮挡", "可信度"];
const kinds = new Set(["地面实拍", "航拍", "地图", "卫星图", "公告", "图纸", "实测记录", "文献", "模型", "渲染", "待核"]);
const isID = value => typeof value === "string" && /^\d{3,}$/.test(value);
const read = path => JSON.parse(readFileSync(path, "utf8"));
const digest = value => Bun.SHA256.hash(JSON.stringify(value), "hex");
const scope = service => digest([realpathSync(service), "逐图判读-v1"]);
const reusedFile = "000.json";
function save(path, data) {
  const temp = path + "." + crypto.randomUUID();
  writeFileSync(temp, JSON.stringify(data, null, 2) + "\n", {flag:"wx", mode:0o600});
  renameSync(temp, path);
}

// Reuse only the exact input and output pairs that passed the previous check.
// The report is local to this service. Do not transfer approval or usage figures.
function previousResults(service, folder) {
  const manifest = read(join(folder, "清单.json"));
  const checked = read(join(folder, "核对.json")).已核摘要;
  if (manifest.范围 !== scope(service) || !checked) throw Error("复用需要同一服务已核对的任务目录");
  const cache = new Map();
  for (const [name, batch] of Object.entries(manifest.分批)) {
    if (!/^\d{3,}\.json$/.test(name) || !Array.isArray(batch)) throw Error("分批清单无效");
    const path = join(folder, "结果", name);
    if (!existsSync(path)) continue;
    let rows;
    try { rows = read(path); } catch { continue; }
    if (!Array.isArray(rows)) continue;
    const grouped = Map.groupBy(rows, row => row?.键);
    for (const item of batch) {
      const found = grouped.get(item.键);
      if (found?.length && checked[item.键] === digest([item, found]) &&
          (name !== reusedFile || manifest.复用摘要?.[item.键] === checked[item.键]) &&
          found.every(row => !validate(row, item))) cache.set(digest(item), found);
    }
  }
  return cache;
}

export async function plan(service, rows, folder, { size = 12, limit = 32, maximize = false, reuse } = {}) {
  if (!Array.isArray(rows) || !rows.length) throw Error("需要非空图片清单");
  if (![size, limit].every(n => Number.isSafeInteger(n) && n > 0)) throw Error("批量和并发上限须为正整数");
  if (existsSync(folder)) throw Error("请指定新的任务目录，保留旧结果");
  const files = localFiles(realpathSync(service));
  const keys = new Set(), groups = new Map(), errors = [];
  for (const row of rows) {
    const key = text(row?.键);
    if (!key || key !== row.键 || keys.has(key) || !Array.isArray(row.候选) || !row.候选.every(isID))
      throw Error("缺少唯一键或候选地点格式无效 " + key);
    keys.add(key);
    const file = await files.image(row, errors);
    if (!file) continue;
    if (!groups.has(file.hash)) groups.set(file.hash, {键:key, 路径:row.路径, 候选:[], SHA256:file.hash, 来源:[]});
    const group = groups.get(file.hash);
    group.候选 = [...new Set([...group.候选, ...row.候选])];
    if (row.判读版本 != null && !text(row.判读版本)) throw Error("判读版本须为非空字符串 " + key);
    group.来源.push({键:key, 路径:row.路径, ...(row.判读版本 ? {判读版本:row.判读版本} : {})});
  }
  if (errors.length) throw Error(errors.join("\n"));
  const unique = [...groups.values()];
  const prior = reuse ? previousResults(service, reuse) : new Map();
  const pending = [], retained = [], results = [], retainedHashes = Object.create(null);
  for (const item of unique) {
    const found = prior.get(digest(item));
    if (!found) pending.push(item);
    else {
      retained.push(item);
      results.push(...found);
      retainedHashes[item.键] = digest([item, found]);
    }
  }
  const count = Math.ceil(pending.length / size);
  const tasks = maximize ? Math.max(count, Math.min(limit, pending.length)) : count;
  const stats = {原始条目:rows.length, 独立图片:unique.length, 相同内容:rows.length-unique.length,
    ...(reuse ? {复用判读:retained.length, 需分派:pending.length} : {}),
    批次:tasks, 建议并发:Math.min(limit, tasks)};
  mkdirSync(folder, {mode:0o700});
  mkdirSync(join(folder, "结果"));
  const batches = {};
  if (retained.length) {
    batches[reusedFile] = retained;
    save(join(folder, "结果", reusedFile), results);
  }
  for (let i = 0; i < tasks; i++) {
    const name = String(i+1).padStart(3, "0") + ".json";
    const batch = pending.slice(Math.floor(i*pending.length/tasks), Math.floor((i+1)*pending.length/tasks));
    batches[name] = batch;
    save(join(folder, name), batch.map(({键,路径,候选}) => ({键,路径,候选})));
  }
  save(join(folder, "清单.json"), {范围:scope(service), 统计:stats, 分批:batches,
    ...(retained.length ? {复用摘要:retainedHashes} : {})});
  return stats;
}

function validate(row, item) {
  const unknown = row.地点 === null && !item.候选.length && row.主体可辨 === false;
  if ((!isID(row.地点) && !unknown) || !kinds.has(row.影像类型) || typeof row.主体可辨 !== "boolean" ||
      !fields.every(field => text(row.AI判读?.[field])) ||
      (row.主体可辨 && ["地面实拍","航拍"].includes(row.影像类型) &&
      (!text(row.视角组) || typeof row.方位 !== "string" || !["局部","主体"].includes(row.取景))) ||
      (!row.主体可辨 && !text(row.说明))) return "地点、类型、机位、说明或判读不完整";
}

export function metrics(record, places, keys) {
  const {采用地点:ids, 返工图片:rework, 总Token:tokens, 用量来源:origin} = record;
  if (!Array.isArray(ids) || !ids.every(id => places.has(id)) ||
      !Array.isArray(rework) || !rework.every(key => keys.has(key))) throw Error("采用地点或返工图片未匹配已核记录");
  if (tokens != null && (!Number.isSafeInteger(tokens) || tokens <= 0 || !text(origin))) throw Error("缺少有效用量或来源");
  const accepted = new Set(ids).size;
  return {采用地点:accepted, 返工图片:new Set(rework).size, 每个采用地点Token:tokens && accepted ? tokens/accepted : null};
}

export function checkBatches(service, folder) {
  const {范围, 统计, 分批, 复用摘要} = read(join(folder, "清单.json"));
  if (范围 != null && 范围 !== scope(service)) throw Error("任务目录与当前服务不符");
  const files = localFiles(realpathSync(service));
  const checked = Object.create(null);
  const output = join(folder, "结果");
  const errors = [], missing = [], reviews = [], assigned = new Set(), places = new Set();
  for (const name of readdirSync(output)) {
    if (name.endsWith(".json") && !Object.hasOwn(分批,name)) errors.push("多余结果 " + name);
  }
  for (const [name, batch] of Object.entries(分批)) {
    if (!/^\d{3,}\.json$/.test(name) || !Array.isArray(batch)) throw Error("分批清单无效");
    const expected = new Map(batch.map(item => [item.键, item]));
    const done = new Map(), invalid = new Set();
    const path = join(output, name);
    let result = [];
    if (existsSync(path)) {
      try {
        const parsed = read(path);
        if (!Array.isArray(parsed)) throw Error();
        result = parsed;
      } catch { errors.push(name + " 结果应为 JSON 数组"); }
    }
    for (const row of result) {
      const key = row?.键;
      if (!expected.has(key)) { errors.push(name + " 越批或未知键 " + key); continue; }
      if (!done.has(key)) done.set(key, new Map());
      const issue = done.get(key).has(row.地点) ? "同图同地点重复" : validate(row,expected.get(key));
      if (issue) { errors.push(name + " " + key + " " + issue); invalid.add(key); }
      done.get(key).set(row.地点, row);
    }
    for (const item of batch) {
      const {键, SHA256, 来源, 候选} = item;
      if (!来源.every(s => files.matches({...s, SHA256}))) {
        errors.push(name + " 原件变化，重新分派 " + 键);
        invalid.add(键);
      }
      if (!done.has(键) || invalid.has(键)) {
        missing.push({批次:name, 键, 路径:item.路径, 候选, SHA256});
        continue;
      }
      const subjects = done.get(键);
      const hash = digest([item, [...subjects.values()]]);
      if (name === reusedFile && 复用摘要?.[键] !== hash) {
        errors.push(name + " 复用结果已变，请重新分派 " + 键);
        missing.push({批次:name, 键, 路径:item.路径, 候选, SHA256});
        continue;
      }
      checked[键] = hash;
      if (name !== reusedFile) assigned.add(键);
      const reasons = new Set();
      for (const id of 候选) if (!subjects.has(id)) reasons.add("候选未说明 " + id);
      for (const row of subjects.values()) {
        if (name !== reusedFile && row.主体可辨) places.add(row.地点);
        if (!row.主体可辨 || row.影像类型 === "待核") reasons.add("主体或类型待核");
        if (row.主体可辨 && !候选.includes(row.地点)) reasons.add("新增关联 " + row.地点);
        if (/^(?:低|较低|不确定)/.test(row.AI判读.可信度)) reasons.add("可信度低");
        if (text(row.复核原因)) reasons.add(row.复核原因);
      }
      if (reasons.size) reviews.push({批次:name, 键, 原因:[...reasons]});
    }
  }
  const record = join(folder, "采用.json");
  const stats = {...统计, 已判读:Object.keys(checked).length, 待补:missing.length, 待复核:reviews.length, 错误:errors.length};
  if (existsSync(record)) Object.assign(stats, metrics(read(record), places, assigned));
  const report = {统计:stats, 错误:errors, 待补:missing, 待复核:reviews, 已核摘要:checked};
  save(join(folder, "核对.json"), report);
  return report;
}

if (import.meta.main) {
  const [mode, service, a, b, ...args] = process.argv.slice(2);
  if (mode === "plan" && b) {
    const number = fallback => args[0] && !args[0].startsWith("--") ? Number(args.shift()) : fallback;
    const size = number(12), limit = number(32);
    const maximize = args[0] === "--max";
    if (maximize) args.shift();
    const reuse = args[0] === "--reuse" && args.length === 2 ? args.splice(0,2)[1] : undefined;
    if (args.length || reuse === "") throw Error("可选参数为 [每批张数] [并发上限] [--max] [--reuse 已核任务目录]");
    console.log(JSON.stringify(await plan(service, read(a), b, {
      size, limit, maximize, reuse,
    })));
  } else if (mode === "check" && a && !b) {
    const result = checkBatches(service, a);
    console.log(JSON.stringify(result.统计));
    if (result.错误.length || result.待补.length) process.exitCode = 1;
  } else throw Error("review-batches.mjs plan <服务> <清单> <新目录> [每批张数] [并发上限] [--max] [--reuse 已核任务目录] 或 check <服务> <目录>");
}
