import { list, text } from "./local-images.mjs";

const point = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const id = v => /^\d{3,}$/.test(text(v));
function validPlan(plan) {
  return [plan?.左, plan?.右, plan?.前, plan?.后].every(Number.isFinite) &&
    plan.左 < plan.右 && plan.前 < plan.后 && list(plan.开间).length > 0 &&
    plan.开间.every(bay => Number.isFinite(bay?.左) && Number.isFinite(bay?.右) &&
      bay.左 < bay.右 && bay.左 >= plan.左 - 0.001 && bay.右 <= plan.右 + 0.001);
}
const states = ["通过", "失败", "未测"];
const parts = ["走廊", "上行口", "下行口", "上行平台"];

// Preserve the distinction between model coordinates, a surveyed point and a
// relative observation. Only the last two can have a real-world image source.
export function stairReview(files, places, errors) {
  const data = files.json("test/楼梯复核.json", errors, null);
  const survey = files.json("test/楼梯实测.json", errors, []);
  const warn = note => errors.push("楼梯复核 · " + note);
  if (!Array.isArray(survey)) warn("楼梯实测应为数组");
  if (!data && !list(survey).length) return;
  if (data?.版本 !== 1 || !text(data.坐标系) || data.单位 !== "米" ||
      !list(data.楼栋).length || !text(data.核验方式)) {
    warn("缺少楼栋、核验方式或有效的米制坐标声明");
    return;
  }
  const byId = new Map(places.map(p => [p.id, p]));
  const known = code => id(code) && byId.has(code);
  const sources = list(data.模型来源);
  let current = sources.length > 0;
  if (!current) warn("缺少模型来源");
  for (const source of sources) {
    if (!files.matches(source)) {
      current = false;
      warn("模型或复测程序已变化或不可读，请复测 · " + text(source?.路径));
    }
  }
  const buildings = [], wells = new Map(), used = new Set();
  let passed = 0, runs = 0, floors = 0, measured = 0;
  for (const building of data.楼栋) {
    const root = building?.地点;
    if (!known(root) || used.has(root) || !list(building.楼翼).length) {
      warn("未知或重复楼栋，或缺少楼翼 · " + text(root));
      continue;
    }
    used.add(root);
    const wings = [];
    for (const wing of building.楼翼) {
      const code = wing?.地点;
      if (!known(code) || wings.some(w => w.地点 === code) || !Array.isArray(wing.梯间) ||
          !Array.isArray(wing.关联地点) || !wing.关联地点.every(known) ||
          !(wing.模型层数 === null || (Number.isInteger(wing.模型层数) && wing.模型层数 > 0))) {
        warn("无效楼翼、关联地点或模型层数 · " + text(code));
        continue;
      }
      const stairs = [];
      for (const well of wing.梯间) {
        const key = text(well?.编号);
        const levels = list(well?.楼层), links = list(well?.跨层);
        const numbers = new Set(levels.map(f => f?.层));
        const endpoint = (n, name) => levels.find(f => f?.层 === n)?.[name];
        if (!key || wells.has(key) || !text(well?.名称) || (well.地点 != null && !known(well.地点)) ||
            !levels.length || numbers.size !== levels.length || !Array.isArray(well.跨层) ||
            (wing.模型层数 !== null && levels.length > wing.模型层数) ||
            levels.some(f => !Number.isInteger(f?.层) || (wing.模型层数 !== null && f.层 > wing.模型层数) ||
              !point(f.走廊) || !text(f.朝向) ||
              ![f.上行口, f.下行口].every(p => p === null || point(p))) ||
            new Set(links.map(r => r?.从)).size !== links.length ||
            new Set(links.map(r => r?.至)).size !== links.length ||
            links.some(r => !numbers.has(r?.从) || !numbers.has(r?.至) || r.从 >= r.至 ||
              !point(r.平台) || !endpoint(r.从, "上行口") || !endpoint(r.至, "下行口") ||
              ![r.上行, r.下行, r.半层恢复].every(s => states.includes(s))) ||
            levels.some(f => !!f.上行口 !== links.some(r => r.从 === f.层) ||
              !!f.下行口 !== links.some(r => r.至 === f.层))) {
          warn("检查梯间编号、楼翼层数、逐层梯口及上下层连接 · " + (key || code));
          continue;
        }
        const item = { 编号: key, 名称: well.名称, 地点: well.地点, 楼层: levels, 跨层: links, 实景: [] };
        stairs.push(item);
        wells.set(key, { item, owners: new Set([code, well.地点]) });
        floors += numbers.size;
        runs += links.length;
        if (current) passed += links.filter(r => [r.上行, r.下行, r.半层恢复].every(x => x === "通过")).length;
      }
      const plan = wing.模型平面;
      if (plan != null && !validPlan(plan)) warn("楼翼模型平面无效 · " + code);
      wings.push({ 地点: code, 名称: byId.get(code).name, 说明: text(wing.说明), 关联地点: wing.关联地点,
        模型平面: validPlan(plan) ? plan : undefined, 模型层数: wing.模型层数, 梯间: stairs });
    }
    if (wings.length) buildings.push({ 地点: root, 名称: byId.get(root).name, 说明: text(building.说明), 楼翼: wings });
  }
  const seen = new Set();
  for (const row of list(survey)) {
    const wellId = text(row?.梯间);
    const record = wells.get(wellId);
    const key = [wellId, Number.isInteger(row?.层) ? row.层 : "?", text(row?.部位)].join("/");
    const floor = record?.item.楼层.find(f => f.层 === row?.层);
    const place = byId.get(row?.地点);
    const image = place && [...place.photos, ...place.other].find(i => i.hash === row.SHA256 && !i.reason);
    const grade = row?.等级;
    const exact = grade === "S" && image?.kind === "实测记录" && image.grade === "S" &&
      point(row.坐标) && row.坐标系 === data.坐标系 && text(row.控制点) && text(row.标定方法) &&
      Number.isFinite(row.误差米) && row.误差米 >= 0;
    const relative = grade === image?.grade &&
      ((grade === "A" && place?.photos.includes(image)) || (grade === "B" && image?.kind === "图纸"));
    if (!floor || !parts.includes(row.部位) || seen.has(key) || !record.owners.has(row.地点) ||
        !image || (!exact && !relative) || !text(row.说明) || row.已复核 !== true) {
      warn("实测点或相对定位缺少同地点原图、复核或标定依据，或重复 · " + key);
      continue;
    }
    const model = row.部位 === "上行平台" ? record.item.跨层.find(l => l.从 === row.层)?.平台 : floor[row.部位];
    if (!model) {
      warn("该楼层无对应模型梯口或平台，请核对楼层与部位 · " + key);
      continue;
    }
    seen.add(key);
    const offset = exact && current ? Math.hypot(...model.map((n, i) => n - row.坐标[i])) : null;
    record.item.实景.push({ 层: row.层, 部位: row.部位, 等级: grade, 说明: row.说明,
      ...(exact ? { 坐标: row.坐标, 误差米: row.误差米, 控制点: row.控制点, 标定方法: row.标定方法, 模型偏差米: offset } : {}),
      依据: image });
    if (exact) measured++;
  }
  return { buildings, current, system: data.坐标系, method: data.核验方式,
    totals: { 楼栋: buildings.length, 模型梯间: wells.size, 逐层记录: floors, 跨层连接: runs, 双向通过: passed, 实测点: measured } };
}
