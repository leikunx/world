// Independent locks for real observations and older model comparisons.
// Nothing in this module is imported by the runtime or the client build.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { digest } from "./client-digest.mjs";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const path = join(root, "test/dataset");
const read = (name) => JSON.parse(readFileSync(join(path, name), "utf8"));
const sha = (name) => digest(readFileSync(join(root, name)));
export const dimensions = ["结构", "材质", "环境", "交互", "空间"];
export const proof = new Set(["S", "A", "B"]);
export const surveyHash = "6e436313ce7681953b418cf7d251296a977bb7feaab4cf3fa3093f6cd301c96c";
const byName = (list) => {
  const m = new Map(list.map((r) => [r.编号, r]));
  assert.equal(m.size, list.length, "Duplicate identifier");
  return m;
};

function verifyInventory(index, lock) {
  const guard = [
    "test/模型索引.json",
    "not-code/现状评分.md",
    "not-code/resources/现状/实景来源.json",
    "not-code/resources/现状/书香路地图.json",
  ];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === ".DS_Store") continue;
      const f = join(dir, e.name);
      if (e.isDirectory()) walk(f);
      else {
        assert(e.isFile(), f);
        if (dir === path && ["现状版本.json", "索引.json"].includes(e.name)) continue;
        guard.push(relative(root, f).split(sep).join("/"));
      }
    }
  };
  walk(path);
  walk(join(root, "test/实景增补"));
  assert.equal(guard.length, lock.文件数);
  const hash = digest(
    guard
      .sort()
      .map((f) => sha(f) + "  " + f + "\n")
      .join(""),
  );
  assert.equal(hash, surveyHash, "Real-world test reference changed");
  assert.equal(lock.根摘要, hash);
  assert.equal(sha("test/dataset/索引.json"), lock.索引摘要);
  const ids = byName(index.地点),
    files = new Set();
  assert.equal(index.资料清单.length, lock.资料项);
  for (const item of index.资料清单) {
    assert(
      !files.has(item.路径) && !item.路径.startsWith("/") && !item.路径.split("/").includes(".."),
    );
    files.add(item.路径);
    assert.equal(sha(item.路径), item.SHA256, item.路径);
    for (const id of item.地点) assert(ids.has(id), item.路径);
  }
}

export function loadSurvey() {
  const lock = read("现状版本.json"),
    index = read("索引.json");
  verifyInventory(index, lock);
  const { 来源 } = read("../../not-code/resources/现状/实景来源.json");
  const sources = byName(来源);
  assert.equal(new Set(来源.map((x) => x.链接)).size, sources.size);
  for (const r of 来源) {
    assert(["S", "A", "B", "C", "D", "E"].includes(r.等级), r.编号);
    assert(r.许可 && r.判读 && r.范围与限制 && r.采集日期, r.编号);
    assert.equal(r.来源键, digest(r.链接));
  }
  const usage = read("现状查证.json").现场关系;
  const extra = read("现状路线.json");
  const routes = byName([...read("路线.json"), ...extra.补测]);
  const stations = byName(index.地点),
    poses = new Set(),
    rows = [],
    cameras = [],
    locations = [];
  for (const r of routes.values()) {
    assert(
      r.地点.every((id) => stations.has(id)),
      r.编号,
    );
    assert.equal(r.坐标版本, "MD-XZ-1");
    assert.equal(r.方向, "往返");
    assert(r.路点.length > 1 && r.动作.length && r.判据.length);
  }
  for (const p of index.地点) {
    const local = (key) => read(p.目录 + "/" + key + ".json");
    const id = p.编号;
    const citations = local("01-真实资料/现状出处"),
      shots = local("02-标准视图/现状机位");
    const walk = local("05-交互场景/现状动作");
    const marks = byName(local("06-验收标准/现状判据"));
    const plan = local("07-测试用例/现状复现");
    const specs = [
      ...local("03-建筑结构/现状构件"),
      ...local("04-周边环境/现状环境"),
      ...walk.检查,
    ];
    assert.deepEqual(new Set(specs.map((s) => s.维度)), new Set(dimensions));
    assert.deepEqual(citations.来源编号, p.现状资料);
    assert.equal(citations.地点, id);
    assert(citations.待补 && citations.取证说明 && citations.来源编号.length);
    assert.deepEqual(
      plan.取景.map((f) => f.机位),
      shots.map((s) => s.编号),
    );
    assert.equal(specs.length, marks.size);
    assert.equal(p.现状检查, marks.size);
    assert.equal(p.实景断言, specs.filter((s) => proof.has(s.等级)).length);
    assert.equal(p.复测机位, shots.length);
    assert(shots.length >= 5);
    assert.deepEqual(p.现状路线, walk.关联路线);
    for (const r of p.现状路线) {
      const route = routes.get(r);
      assert(
        route.地点.includes(id) || extra.调整.some((c) => c.编号 === r && c.新增相邻地点 === id),
      );
      assert(p.现状优先级 <= route.优先级);
    }
    for (const c of shots) {
      const angles = [...c.站位XZ米, c.朝向度, c.俯仰度, c.飞行高度米, c.楼层偏移米];
      assert(angles.every(Number.isFinite) && Math.abs(c.俯仰度) <= 81.9 && c.飞行高度米 <= 130);
      const key = JSON.stringify(angles);
      assert(!poses.has(key), c.编号);
      poses.add(key);
      assert(c.编号.startsWith("M" + id + "-") && c.等级 === "D");
      cameras.push(c);
    }
    const tested = [...plan.取景.flatMap((f) => f.核对), ...plan.步行];
    assert.deepEqual(new Set(tested), new Set(marks.keys()));
    for (const spec of specs) {
      const mark = marks.get(spec.编号);
      assert(mark && spec.预期 && spec.编号.startsWith("实" + id + "-"));
      assert(
        spec.来源.every(
          (key) => sources.has(key) && usage[key].includes(id) && p.现状资料.includes(key),
        ),
        spec.编号,
      );
      if (proof.has(spec.等级)) {
        assert(
          spec.来源.some((key) => sources.get(key).等级 === spec.等级),
          spec.编号,
        );
        if (spec.维度 === "交互") {
          assert(mark.路线.length > 0 && mark.路线.every((k) => p.现状路线.includes(k)), spec.编号);
        }
      } else assert(["D", "E"].includes(spec.等级));
      rows.push({ 地点: id, ...spec, 路线: mark.路线 || [], 状态: "未验证" });
    }
    locations.push({
      id,
      name: p.目录.slice(4),
      gap: citations.待补,
      notes: citations.取证说明,
      shots,
      walk,
    });
  }
  assert.equal(lock.版本, index.版本);
  assert.equal(stations.size, lock.地点);
  assert.equal(byName(rows).size, lock.检查数);
  assert.equal(byName(cameras).size, lock.取景数);
  return {
    root,
    lock,
    rows,
    cameras,
    locations,
    conditions: read("现状条件.json"),
    routes,
    sources,
  };
}
