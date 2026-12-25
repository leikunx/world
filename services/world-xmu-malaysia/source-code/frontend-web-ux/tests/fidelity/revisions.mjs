// A supplement can resolve an existing unknown, never make a revised
// observation look like an improvement to an old release. Reconstruct every
// original case, the source registry, the rules and the route graph in memory.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const frozen = "0f559cba78c515f5a1592969f4dd995e3e0e732502bf08ca5de2988012e44db9";
const caseKey = (s) => s.地点 + "/" + s.编号;
// A single facility may have several separate entrances. Each encounter
// needs its own recorded trip. They still yield a single observation.
export function linkedWalks(check) {
  const primary = check.实走 ?? check.旁证动作;
  assert(!(check.实走 && check.旁证动作));
  if (!primary) {
    assert(!check.其他入口);
    return [];
  }
  const list = [primary, ...(check.其他入口 ?? [])];
  assert(new Set(list.map((t) => t.场景)).size === list.length);
  return list;
}
export function attachRevision(campus, record) {
  const { contract, cases, rules, routes } = campus;
  const { 前版: former, 补证: links, 原断言: original, 原索引: locations } = record;
  assert.equal(record.版本, contract.version);
  assert.deepEqual(Object.keys(links).sort(), Object.keys(locations).sort());
  const index = structuredClone(campus.index);
  assert.equal(index.历史.pop().版本, record.版本);
  index.版本 = former.version;
  index.日期 = record.原日期;
  index.汇总 = record.原汇总;
  for (const [path, added] of Object.entries(record.新增关联)) {
    const row = index.资料清单.find((s) => s.路径 === path);
    assert(row && added.every((id) => links[id] && row.地点.includes(id)), path);
    row.地点 = row.地点.filter((id) => !added.includes(id));
  }
  const all = new Set();
  index.地点 = index.地点.map((p) => {
    if (!locations[p.编号]) return p;
    const id = p.编号;
    const old = locations[id];
    const work = links[id];
    const views = work.取景;
    const photoIds = new Set();
    for (const [tag, view] of Object.entries(views)) {
      const { 场景: room, 实拍: photo, 原图SHA256: sha, 相机: pose } = view;
      assert(tag.startsWith(room + "-") && pose.来源 === photo && p.资料.includes(photo), tag);
      assert(
        campus.index.资料清单.some(
          (s) => s.SHA256 === sha && [id, room].every((k) => s.地点.includes(k)),
        ),
        tag,
      );
      assert.deepEqual(pose.全景方向, [view.方位, view.俯角]);
      photoIds.add(photo);
    }
    assert.equal(p.实景补证.length, photoIds.size, id);
    assert.deepEqual(p.机位, [...old.机位, ...p.实景补证]);
    assert.equal(p.实拍与地图, old.实拍与地图 + photoIds.size);
    const { 机位, 实景补证, 实拍与地图, 资料, ...other } = p;
    assert.deepEqual({ ...other, 机位: old.机位, 实拍与地图: old.实拍与地图, 资料: old.资料 }, old);
    assert.deepEqual(资料, [...old.资料, ...[...photoIds].filter((t) => !old.资料.includes(t))]);
    for (const [k, check] of Object.entries(work.待补转实证)) {
      const key = id + "/" + k;
      assert(original[key] && check.画面.length && check.画面.every((t) => views[t]), key);
      for (const trip of linkedWalks(check)) {
        assert(
          campus.index.地点.some((p) => p.编号 === trip.场景 && p.类型 === "局部"),
          key,
        );
        assert(trip.碰撞.length && trip.碰撞.length === trip.行走画面.length, key);
        assert(
          trip.行走画面.every((k) => k.startsWith(trip.场景 + "-")),
          key,
        );
        assert(new Set(trip.行走画面).size === trip.行走画面.length, key);
        assert(new Set(trip.碰撞).size === trip.碰撞.length, key);
      }
      all.add(key);
    }
    if (work.原空间加验)
      assert(work.原空间加验.length && work.原空间加验.every((k) => views[k]), id);
    return old;
  });
  assert.deepEqual([...all].sort(), Object.keys(original).sort());
  const previousCases = cases.map((s) => {
    const key = caseKey(s);
    const before = original[key];
    if (!before) return s;
    const work = links[s.地点];
    const check = work.待补转实证[s.编号];
    assert(all.delete(key), key);
    assert(before.来源 === "待补" && before.等级 === "E" && before.判法 === "待补证", key);
    const refs = [...new Set(check.画面.map((t) => work.取景[t].实拍))];
    assert.equal(!!check.实走, before.维度 === "交互");
    assert.deepEqual(
      s,
      {
        ...before,
        来源: refs[0],
        预期: check.预期,
        等级: "A",
        判法: check.实走 ? "实走边界" : "实景补证",
        补证版本: contract.version,
        同验来源: refs,
        核对画面: check.画面,
      },
      key,
    );
    return before;
  });
  assert.equal(all.size, 0);
  const previous = {
    index,
    cases: previousCases,
    routes,
    contract: former,
    rules: { ...rules, 版本: former.version },
  };
  assert.equal(
    createHash("sha256").update(JSON.stringify(previous)).digest("hex"),
    frozen,
    "前版清单、证据目录、路线或规则不一致",
  );
  return { ...campus, previous, supplement: links };
}
export function revisionFor(campus, digest) {
  if (campus.contract.sha256 === digest) return campus;
  assert(campus.previous && campus.previous.contract.sha256 === digest, "未登记的数据集版本");
  return campus.previous;
}
