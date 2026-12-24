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
type Layer = { 版本: string; 冻结版: string; 清单: string; 条目: Correction[] };
const folder = join(service, "test/supplements/v2");
export const evidenceHash = "19d0a136f63c37ed784023ac4e65c51c44804c8aaf7c1a0f882660f4ad3131ca";
const text = (name: string) => readFileSync(join(folder, name), "utf8");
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
  const index = new Map(photos.map((p) => [p.编号, p]));
  assert.equal(index.size, photos.length);
  return index;
};

export function overlay(data: ReturnType<typeof dataset>, changes: Layer) {
  assert.equal(changes.清单, data.roster);
  assert.equal(changes.冻结版, data.version);
  assert.equal(changes.版本, "漳州室外-20261225-v2");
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

export function addendum(data: ReturnType<typeof dataset>) {
  const record = text("证据复核.json"),
    changes: Layer = JSON.parse(record);
  assert.equal(hash(record), evidenceHash, "既有修订须留档，有变化另立版本");
  return {
    id: changes.版本,
    hash: hash(record),
    expected: overlay(data, changes),
    changes: changes.条目,
  };
}

// These two archived runs precede the additive views and the second review.
export const archivedViews = new Set([
  "4adb55033a8dab8c518b4645266f858c07765bc9",
  "afe801074ef6786ef36bef436ba66aebb2c070c5",
]);
type XYZ = [number, number, number];
export type PoseInput = [string, string, string, XYZ, XYZ];
export function supplementalViews(version: string) {
  const body = text("补充视角.json");
  const file: { 保留: string; 地点: Record<string, PoseInput[]> } = JSON.parse(body);
  assert.equal(file.保留, version);
  return { schedule: file.地点, digest: hash(body) };
}

export function extraPose([name, ref, note, from, to]: PoseInput) {
  assert(/^[a-z0-9-]+$/.test(name) && ref && note);
  assert(from.length === 3 && to.length === 3 && [...from, ...to].every(Number.isFinite));
  const [x, y, z] = from;
  const [dx, dy, dz] = [to[0] - x, to[1] - y, to[2] - z] as const;
  return { x, y, z, yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: 60 };
}
