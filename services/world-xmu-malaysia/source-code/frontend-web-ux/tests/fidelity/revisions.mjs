// A supplement can resolve an existing unknown, never make a revised
// observation look like an improvement to an old release. Reconstruct every
// original case, the source registry, the rules and the route graph in memory.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
// Digests cover the complete unmodified input of each assessment, in
// addition to the tree digest in the corresponding contract.
const frozen = new Map([
  ["XMUM-20261224.1", "0f559cba78c515f5a1592969f4dd995e3e0e732502bf08ca5de2988012e44db9"],
  ["XMUM-20261225.1", "7c003e38e66ef83cd28c4d5a6364c445562e7bca1dff476a2a509b68540ff98f"],
]);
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
  // Receipts preserve the collection history. They are never camera
  // sources or additional observations. Remove precisely these rows
  // before reconstruction of the earlier inventory.
  if (record.核对记录) {
    assert(record.核对记录.length > 0);
    const known = new Set(index.地点.map((p) => p.编号));
    for (const note of record.核对记录) {
      assert.equal(note.用途, "复核记录，不另计机位或得分");
      assert(
        note.理由?.trim() && note.路径.endsWith(".json") && /^[0-9a-f]{64}$/.test(note.SHA256),
      );
      assert(note.地点.every((id) => known.has(id)));
      assert(!campus.cases.some((c) => c.来源 === note.路径));
    }
    assert.deepEqual(index.资料清单.splice(-record.核对记录.length), record.核对记录);
  }
  // Newly registered stills have their own original hashes. Remove only
  // the appended entries, and only if each is linked to the cited photo.
  if (record.新增资料) {
    const originals = new Set();
    for (const entry of record.新增资料) {
      assert.equal(entry.地点.length, 1);
      const id = entry.地点[0];
      const match = Object.values(links[id].取景).filter(
        (v) => v.定点实拍 && v.场景 === id && v.原图SHA256 === entry.SHA256,
      );
      assert(match.length === 1 && !originals.has(entry.SHA256), id);
      originals.add(entry.SHA256);
    }
    assert.deepEqual(
      index.资料清单.splice(index.资料清单.length - record.新增资料.length),
      record.新增资料,
    );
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
      if (view.定点实拍) {
        assert.equal(room, id);
        assert.deepEqual(pose.局部配准, view.定点实拍, tag);
        assert.deepEqual(pose.取景方向, [0, view.俯角]);
        assert.equal(view.方位, 0);
        assert.equal(pose.实拍标定, false);
        const a = view.定点实拍;
        assert(a.水平视野估计度 > 0 && a.水平视野估计度 <= pose.水平视野度);
        assert(
          ["x", "z", "pitch", "yaw", "floor"].every((k) => Number.isFinite(a.站位[k])),
          tag,
        );
        assert(Math.abs(a.站位.pitch + (view.俯角 * Math.PI) / 180) < 1e-8, tag);
      } else assert.deepEqual(pose.全景方向, [view.方位, view.俯角]);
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
          campus.index.地点.some(
            (p) =>
              p.编号 === trip.场景 &&
              (p.类型 === "局部" ||
                (p.类型 === "导向" && p.编号 === id && work.门前或室内实走 === true)),
          ),
          key,
        );
        assert(trip.碰撞.length && trip.碰撞.length === trip.行走画面.length, key);
        if (trip.支线 !== undefined) assert(/^[a-z]+$/.test(trip.支线), key);
        const prefix = trip.支线 ? trip.场景 + "-" + trip.支线 : trip.场景;
        assert(
          trip.行走画面.every(
            (k) =>
              k.startsWith(prefix + "-") &&
              /^(out|approach)-[0-9]+$/.test(k.slice(prefix.length + 1)),
          ),
          key,
        );
        assert(new Set(trip.行走画面).size === trip.行走画面.length, key);
        assert(new Set(trip.碰撞).size === trip.碰撞.length, key);
      }
      all.add(key);
    }
    if (work.门前或室内实走) {
      assert.equal(p.类型, "导向");
      assert.equal(work.待补转实证["动作-1"].实走.场景, id);
      assert(Object.values(views).every((view) => view.定点实拍));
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
    frozen.get(former.version),
    "前版清单、证据目录、路线或规则不一致",
  );
  return { ...campus, previous, supplement: links };
}
// The latest record resolves new unknowns only. Replaying a release
// must stop at that release's own evidence, without importing future shots.
export function attachHistory(campus, records) {
  assert(records.length && records.length === campus.contract.history.length);
  function reconstruct(state, i) {
    const linked = attachRevision(state, records[i]);
    if (i === 0) {
      assert.equal(linked.previous.contract.version, "XMUM-20261224.1");
      return linked;
    }
    const previous = reconstruct(linked.previous, i - 1);
    const supplement = { ...previous.supplement, ...linked.supplement };
    assert.equal(
      Object.keys(supplement).length,
      Object.keys(previous.supplement).length + Object.keys(linked.supplement).length,
      "重复地点需要独立登记判据来源",
    );
    return { ...linked, previous, supplement, added: linked.supplement };
  }
  return reconstruct(campus, records.length - 1);
}

export function revisionFor(campus, digest) {
  for (let state = campus; state; state = state.previous)
    if (state.contract.sha256 === digest) return state;
  assert.fail("未登记的数据集版本");
}
