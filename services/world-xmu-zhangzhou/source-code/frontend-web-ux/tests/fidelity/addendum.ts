// A versioned, fully attributed addition to the frozen evidence. No
// geometry, condition, criticality, weight or denominator may be supplied.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { service, hash, dataset } from "./dataset";
import { key, type Expectation } from "./score";

type ImageRef = { 编号: string; sha256: string; 原图: string };
type Correction = {
  固定项: string;
  原来源: string;
  原等级: string;
  原判据: string;
  处理: "补证" | "撤回";
  复核: string;
  参照: ImageRef[];
};
type Layer = {
  继承?: { 版本: string; 摘要: string };
  版本: string;
  冻结版: string;
  清单: string;
  条目: Correction[];
};
export type Edition = "v2" | "v3" | "v4";
const fourthHash = "84d568c67e81542f433601cc5cef77839a618c434604a585cde3e7e1c86ae98a";
const fourthSchedule = "00c9535998d52a258b1bd64fc366f9080710d128b3a7b92fa9449f6446b4582a";
const folder = join(service, "test/supplements");
const newestHash = "2807b20702cbd8e7aba0badfda8f9c391fb8b691a23d275caca21282ca40a908";
export const editionId = (e: Edition) => "漳州室外-20261225-" + e;
export function editionFor(id: string): Edition {
  if (id === editionId("v4")) return "v4";
  if (id === editionId("v3")) return "v3";
  assert.equal(id, editionId("v2"), "未登记的证据版本");
  return "v2";
}
export const evidenceHash = "19d0a136f63c37ed784023ac4e65c51c44804c8aaf7c1a0f882660f4ad3131ca";
const text = (name: string, edition: Edition = "v2") =>
  readFileSync(join(folder, edition, name), "utf8");
const inventory = () => {
  const read = (name: string) =>
    JSON.parse(readFileSync(join(service, "not-code/resources/校园风光", name + ".json"), "utf8"));
  const photos: ImageRef[] = [];
  for (const p of read("照片索引"))
    photos.push({ 编号: "F" + String(p.id).padStart(2, "0"), 原图: p.url, sha256: p.校验和SHA256 });
  for (const p of read("嘉庚学院图集").资料)
    if (p.SHA256) photos.push({ 编号: p.编号, 原图: p.原图, sha256: p.SHA256 });
  for (const p of read("后勤设施图集").图片)
    photos.push({ 编号: p.编号, 原图: p.链接, sha256: p.sha256 });
  for (const p of read("厦大新闻网主楼群").图片)
    if (p.等级 === "A") photos.push({ 编号: p.编号, 原图: p.查阅, sha256: p.原图摘要 });
  for (const p of read("校园道路及西区复核").图片)
    if (p.等级 === "A") photos.push({ 编号: p.编号, 原图: p.查阅, sha256: p.原图摘要 });
  const index = new Map(photos.map((p) => [p.编号, p]));
  assert.equal(index.size, photos.length);
  return index;
};

export function overlay(data: ReturnType<typeof dataset>, changes: Layer) {
  assert.equal(changes.清单, data.roster);
  assert.equal(changes.冻结版, data.version);
  const edition = editionFor(changes.版本);
  if (edition === "v3")
    assert.deepEqual(changes.继承, { 版本: editionId("v2"), 摘要: evidenceHash });
  if (edition === "v4") assert.deepEqual(changes.继承, { 版本: editionId("v3"), 摘要: newestHash });
  const references = inventory();
  const items = new Map(changes.条目.map((e) => [e.固定项, e]));
  assert.equal(items.size, changes.条目.length, "重复修订");
  const expected: Expectation[] = data.expected.map((row) => {
    const c = items.get(key(row));
    if (!c) return row;
    assert.equal(row.预期, c.原判据);
    assert.equal(row.等级, c.原等级);
    assert.equal(row.来源, c.原来源);
    assert(row.等级 !== "C" && row.维度 !== "交互", "模型与动作禁止在证据层改动");
    assert(c.复核.trim() && c.参照.length > 0);
    for (const r of c.参照) {
      assert(/^[a-f0-9]{64}$/.test(r.sha256));
      assert.deepEqual(r, references.get(r.编号), r.编号);
    }
    items.delete(key(row));
    if (c.处理 === "撤回") {
      assert(["S", "A", "B"].includes(row.等级));
      return { ...row, 等级: "E", 来源: "撤回 " + row.来源 };
    }
    assert(c.处理 === "补证" && row.等级 === "E" && row.来源 === "待证");
    return { ...row, 等级: "A", 来源: c.参照.map((r) => r.编号).join(" ") };
  });
  assert.equal(items.size, 0, "清单外修订");
  return expected;
}

export function addendum(data: ReturnType<typeof dataset>, edition: Edition = "v2") {
  const record = text("证据复核.json");
  assert.equal(hash(record), evidenceHash, "既有修订须留档，有变化另立版本");
  const v2: Layer = JSON.parse(record);
  assert.equal(v2.版本, editionId("v2"));
  const first = overlay(data, v2);
  if (edition === "v2")
    return { id: v2.版本, hash: evidenceHash, expected: first, changes: v2.条目 };
  const next = text("证据复核.json", "v3");
  assert.equal(hash(next), newestHash, "复核记录变化，须另立版本");
  const v3: Layer = JSON.parse(next);
  assert.equal(v3.版本, editionId("v3"));
  const expected = overlay({ ...data, expected: first }, v3);
  const changes = [...v2.条目, ...v3.条目];
  if (edition === "v3") return { id: v3.版本, hash: newestHash, expected, changes };
  assert.equal(edition, "v4");
  const latest = text("证据复核.json", edition);
  assert.equal(hash(latest), fourthHash, "复核记录变化，须另立版本");
  const v4: Layer = JSON.parse(latest);
  assert.equal(v4.版本, editionId(edition));
  const current = overlay({ ...data, expected }, v4);
  return { id: v4.版本, hash: fourthHash, expected: current, changes: [...changes, ...v4.条目] };
}

// These two archived runs precede the additive views and the second review.
export const archivedViews = new Set([
  "4adb55033a8dab8c518b4645266f858c07765bc9",
  "afe801074ef6786ef36bef436ba66aebb2c070c5",
]);
// Only the explicitly recorded historical inputs may use the older schedule.
export const archivedV2 = new Set([
  "073ac3e554aa9d2ad6a671d8f947e3600bdd5cdaf42c11dd06176301bfc85e0e",
  "bc68f4dc3f17e98300cc950a1fd975de61a9c111bb45e5136171b33c8767d696",
  "9bdea89323f5744d60fd351e086c1a964ed20d9ccb0f032e15a1905260610fbd",
]);
export const archivedV3 = new Set([
  ...archivedV2,
  "dc6407486314f1bd2100b17188a44a577745619d9f62a2079f83c541a81446ab",
]);
type XYZ = [number, number, number];
export type PoseInput = [string, string, string, XYZ, XYZ];
export function supplementalViews(version: string, edition: Edition = "v2") {
  const body = text("补充视角.json");
  const file: { 保留: string; 地点: Record<string, PoseInput[]> } = JSON.parse(body);
  assert.equal(file.保留, version);
  if (edition === "v2") return { schedule: file.地点, digest: hash(body) };
  const chain = [hash(body)];
  const additions = [
    ["v2", "v3", "3f43d841420afe767ff4c65e30689cb6148174f230ccffc3455234089da46e7f"],
    ["v3", "v4", fourthSchedule],
  ] as const;
  for (const [prior, layer, expected] of additions) {
    const delta = text("补充视角.json", layer);
    const add: typeof file & { 继承: string } = JSON.parse(delta);
    assert.equal(hash(delta), expected, "机位变化需另立版本");
    assert.equal(add.保留, version);
    assert.equal(add.继承, prior);
    for (const [id, list] of Object.entries(add.地点)) {
      const combined = [...(file.地点[id] ?? []), ...list];
      assert.equal(new Set(combined.map((q) => q[0])).size, combined.length, "重复机位 " + id);
      for (const pose of combined) extraPose(pose);
      file.地点[id] = combined;
    }
    chain.push(expected);
    if (edition === layer) return { schedule: file.地点, digest: hash(JSON.stringify(chain)) };
  }
  throw Error("未登记的证据版本");
}

export function extraPose([name, ref, note, from, to]: PoseInput) {
  assert(/^[a-z0-9-]+$/.test(name) && ref && note);
  assert(from.length === 3 && to.length === 3 && [...from, ...to].every(Number.isFinite));
  const [x, y, z] = from;
  const [dx, dy, dz] = [to[0] - x, to[1] - y, to[2] - z] as const;
  return { x, y, z, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: 60 };
}
