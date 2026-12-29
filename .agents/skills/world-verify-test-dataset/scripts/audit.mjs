import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { check } from "../../world-build-test-dataset/scripts/check.mjs";
import { withAdditions } from "../../world-build-test-dataset/scripts/registry.mjs";
import { localFiles } from "../../world-build-test-dataset/scripts/local-images.mjs";
import { placeWeights } from "../../world-build-test-dataset/scripts/weights.mjs";

const text = x => typeof x === "string" && x.trim().length > 0;

export function audit(service) {
  if (!statSync(service).isDirectory()) throw Error("需要服务目录");
  const base = join(service, "test/dataset");
  const errors = [], gaps = [], candidates = [];
  const files = new Set(), ids = new Map(), parents = new Map(), listed = new Set();
  function scan(dir) {
    for (const item of readdirSync(join(service, dir), {withFileTypes:true})) {
      const path = dir + "/" + item.name;
      if (item.isDirectory()) scan(path);
      else if (item.isFile()) files.add(path);
    }
  }
  if (existsSync(join(service, "not-code/resources"))) scan("not-code/resources");
  else gaps.push("未提供 not-code/resources");
  function read(path, fallback) {
    const file = join(base, path);
    if (!existsSync(file)) {
      gaps.push("待补 " + path);
      return fallback;
    }
    try { return JSON.parse(readFileSync(file, "utf8")); }
    catch { errors.push("JSON 无效 " + path); return fallback; }
  }
  function array(value, key) {
    if (Array.isArray(value)) return value;
    errors.push(key + " 应为数组");
    return [];
  }
  const index = withAdditions(realpathSync(service), read("索引.json", {地点:[],资料清单:[]}), errors);
  for (const row of array(index?.地点, "地点")) {
    const id = row?.编号;
    if (!text(id) || !/^\d{3,}$/.test(id) || !text(row.目录) ||
        !row.目录.startsWith(id + "-") || /[\\/]/.test(row.目录) || ids.has(id)) {
      errors.push("无效或重复地点 " + id);
      continue;
    }
    ids.set(id, row.目录);
  }
  const dirs = existsSync(base) ? readdirSync(base,{withFileTypes:true}).filter(x => x.isDirectory()) : [];
  const actual = new Set(dirs.map(x => x.name));
  for (const [id, dir] of ids) {
    if (!actual.has(dir)) { errors.push("缺少地点目录 " + dir); continue; }
    const info = read(dir + "/地点.json", {});
    if (info?.位置 == null) gaps.push("未定位 " + dir);
    if (info?.父地点 != null) parents.set(id, info.父地点);
  }
  for (const id of parents.keys()) {
    const seen = new Set();
    let p = id;
    while (parents.has(p)) {
      if (seen.has(p)) { errors.push("父地点循环 " + id); break; }
      seen.add(p);
      p = parents.get(p);
    }
    if (!ids.has(p)) errors.push("父地点不存在 " + id);
  }
  const views = dirs.length ? check(base) : [];
  if (!views.length) gaps.push("尚无地点目录");
  for (const row of views) {
    if (ids.get(row.地点.split("-")[0]) !== row.地点) gaps.push("未登记目录 " + row.地点);
    if (row.缺口) (row.待补 ? gaps : errors).push(row.地点 + " " + row.缺口);
  }
  for (const row of array(index?.资料清单, "资料清单")) {
    const path = row?.路径;
    if (!text(path) || /^(?:[A-Za-z]:|\/)|\\|(^|\/)\.\.(\/|$)/.test(path) || listed.has(path)) {
      errors.push("非法或重复资料路径 " + path);
      continue;
    }
    listed.add(path);
    if (!existsSync(join(service,path)) || !statSync(join(service,path)).isFile()) errors.push("缺少原件 " + path);
    const places = array(row.地点, path);
    if (!places.length && !text(row.理由)) gaps.push("资料未说明用途 " + path);
    for (const id of places) if (!ids.has(id)) errors.push("资料关联未知地点 " + path + " " + id);
  }
  const unused = [...files].filter(p => !listed.has(p)).sort();
  if (unused.length) gaps.push("未登记原件 " + unused.length);
  for (const path of unused) {
    const name = basename(path).replace(/\.(?:jpe?g|png|webp)$/i,"").replace(/^\d+[_-]/,"");
    if (/\.(?:jpe?g|png|webp)$/i.test(path) && /\p{Script=Han}/u.test(name))
      candidates.push({线索:name,来源:path});
  }
  const frame = read("坐标系统.json", {});
  if (!text(frame?.版本)) gaps.push("缺少坐标版本");
  const routes = array(read("路线.json", []), "路线");
  const keys = new Set();
  for (const row of routes) {
    const key = row?.编号;
    if (!text(key) || keys.has(key)) errors.push("无效或重复路线 " + key);
    keys.add(key);
    const stops = array(row?.地点, "路线 " + key);
    if (new Set(stops).size < 2) errors.push("路线须跨地点 " + key);
    for (const id of stops) if (!ids.has(id)) errors.push("路线断点 " + key + " " + id);
    if (!text(row?.坐标版本) || !text(frame?.版本)) gaps.push("路线待配准 " + key);
    else if (row.坐标版本 !== frame.版本) errors.push("坐标版本不符 " + key);
    if (!text(row?.交通方式) || !row?.动作?.length || !row?.判据?.length) gaps.push("路线待补充 " + key);
  }
  if (routes.length < 5) gaps.push("首版建议逐步扩展至 5–10 条路线");
  const root = realpathSync(service);
  const plan = placeWeights(root, index, localFiles(root), errors);
  if (plan?.draft) gaps.push("地点权重待复核定版");
  const 地点权重 = plan && {版本:plan.version, 草案:plan.draft, 总权重:plan.total,
    核心地点:plan.places.filter(p => p.tier === "核心").length, 权重摘要:plan.digest};
  return {登记地点:ids.size, 地点权重, 机位检查:views, 资料总数:files.size, 未登记原件:unused,
    候选线索:candidates, 路线数:routes.length, 错误:errors, 待补:gaps};
}

if (import.meta.main) {
  const [dir, mode, ...extra] = process.argv.slice(2);
  if (!dir || dir.startsWith("-") || (mode && mode !== "--strict") || extra.length)
    throw Error("audit.mjs <服务目录> [--strict]");
  const report = audit(resolve(dir));
  console.log(JSON.stringify(report,null,2));
  if (report.错误.length || (mode && report.待补.length)) process.exitCode = 1;
}
