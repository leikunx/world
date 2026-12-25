// Read the frozen test contract before looking at any frames. Outputs only
// measurement evidence in the private review directory, never edits the dataset.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve, relative, isAbsolute } from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";
import { compareFrames, cameraError } from "./view-metrics.mjs";

const root = resolve(import.meta.dir, "../../..");
const base = join(root, "test/dataset");
const frozenIndex = join(root, "test/模型索引.json");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha = (file) => createHash("sha256").update(file).digest("hex");
function verify(dir) {
  const lock = json(join(dir, "版本.json"));
  // The original catalogue and the field survey share the same place IDs.
  // Check every byte of the old tree under its original relative name.
  assert.equal(lock.根摘要, "34aa35cdc27c222d5e36a92cdf5d989295a2be6153bb929b0c8164e953c02f5e");
  const entries = [];
  const modelFolders = new Set(json(frozenIndex).地点.map((row) => row.目录));
  function walk(path) {
    for (const item of readdirSync(join(dir, path), { withFileTypes: true })) {
      const name = path + item.name;
      // Newly surveyed places and current-period records have a separate
      // complete lock, verified in dataset/reality-contract.mjs.
      if (path === "" && item.isDirectory() && !modelFolders.has(name)) continue;
      if (item.isDirectory()) walk(name + "/");
      else if (name !== "版本.json" && !/^现状.*\.json$/.test(item.name)) entries.push(name);
    }
  }
  walk("");
  const files = entries
    .sort()
    .map((p) => sha(readFileSync(p === "索引.json" ? frozenIndex : join(dir, p))) + "  " + p + "\n")
    .join("");
  assert.equal(entries.length, lock.文件数);
  assert.equal(sha(files), lock.根摘要, "Dataset was modified");
  return lock;
}
export function readContract() {
  const version = verify(base),
    catalog = json(frozenIndex);
  assert.equal(catalog.版本, version.版本);
  for (const ref of catalog.资料清单)
    assert.equal(sha(readFileSync(join(root, ref.路径))), ref.SHA256, ref.路径);
  const rules = json(join(base, "渲染约定.json"));
  assert.equal(version.版本, rules.版本);
  const places = catalog.地点.map(({ 编号, 目录, 机位数 }) => {
    const path = join(base, 目录),
      p = json(join(path, "地点.json"));
    const cases = json(join(path, "07-测试用例/视觉对比.json"));
    assert.equal(cases.length, 机位数);
    const views = cases.map((item) => {
      const dir = join(path, item.路径);
      const criteria = json(join(dir, "验收标准.json"));
      assert.deepEqual(
        criteria.map((v) => v.编号),
        item.断言,
      );
      return { id: item.机位, name: item.名称, criteria, dir };
    });
    const walking = json(join(path, "06-验收标准/步行与空间.json"));
    const evidence = join(path, "06-验收标准/实景特征.json");
    const real = existsSync(evidence) ? json(evidence) : [];
    assert.equal(编号, p.编号);
    return { id: 编号, name: p.名称, box: p.模型包围盒米, views, walking, real };
  });
  const exercises = json(join(base, "场景验收.json"));
  const checks = places.flatMap((p) =>
    [...p.views.flatMap((v) => v.criteria), ...p.walking, ...p.real].map(
      ({ 编号, 维度, 等级 }) => ({ 地点: p.id, 编号, 维度, 等级, 状态: "未验证" }),
    ),
  );
  assert.equal(new Set(checks.map((r) => r.地点 + "-" + r.编号)).size, checks.length);
  return { version, places, rules, exercises, checks };
}
export function reviewDirectory(dir) {
  const path = resolve(dir);
  assert(
    ["not-code/runtime", "../../.codex/goals"].some((parent) => {
      const rest = relative(resolve(root, parent), path);
      return rest && !rest.startsWith("..") && !isAbsolute(rest);
    }),
    "Use a private output directory",
  );
  return path;
}
const avg = (vs) => vs.reduce((a, b) => a + b, 0) / vs.length;
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
// All campus layouts share a client digest. Tie the scores to the actual
// capture and assertions as well, even if two runs used the same output path.
export function readProjections(path, expectedEdition) {
  const results = json(join(path, "projections.json"));
  const manifest = readFileSync(join(path, "capture.json"));
  const capture = JSON.parse(manifest);
  assert.equal(capture.input, "game");
  assert(["photo", "plan"].includes(capture.edition), "Unknown projection edition");
  assert.equal(results.edition, capture.edition, "Different projection edition");
  if (expectedEdition) assert.equal(results.edition, expectedEdition, "Wrong projection edition");
  assert.equal(results.captureHash, sha(manifest), "Scores belong to another capture");
  const data = readFileSync(join(path, "view-assertions.json"));
  assert.equal(results.assertionsHash, sha(data), "Scores and assertions disagree");
  return { results, capture, assertions: JSON.parse(data) };
}
async function raw(file, hash, width, height) {
  const bytes = readFileSync(file);
  assert.equal(sha(bytes), hash, file);
  const { info, data } = await sharp(bytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 4]);
  return data;
}
async function compare(path) {
  const { places, rules, exercises, version, checks } = readContract();
  const index = new Map(checks.map((r) => [r.地点 + "-" + r.编号, r]));
  const manifest = readFileSync(join(path, "capture.json"));
  const capture = JSON.parse(manifest);
  assert.equal(capture.input, "game");
  assert(["plan", "photo"].includes(capture.edition), "Unknown projection edition");
  const folder = join(path, "differences");
  mkdirSync(folder, { recursive: true });
  const results = {},
    details = {},
    failures = [];
  for (const p of places) {
    const images = [];
    for (const { id, name, criteria, dir } of p.views) {
      const meta = capture.frames[id];
      if (!meta) continue;
      const camera = json(join(dir, "相机参数.json"));
      const feature = json(join(dir, "特征描述.json"));
      const alignment = cameraError(camera, feature, meta, p.box);
      const [width, height] = camera.分辨率;
      const [a, b] = await Promise.all([
        raw(join(dir, "模型基准.webp"), feature.参考图[0].SHA256, width, height),
        raw(join(path, id + ".webp"), meta.sha256, width, height),
      ]);
      const { diff, mask, ...metrics } = compareFrames(
        a,
        b,
        width,
        height,
        rules.分块边长,
        rules.透明阈值,
      );
      const picture = (bytes, channels, suffix) =>
        sharp(bytes, { raw: { width, height, channels } })
          .png({ compressionLevel: 2 })
          .toFile(join(folder, id + suffix + ".png"));
      await Promise.all([picture(diff, 3, "-diff"), picture(mask, 1, "-mask")]);
      const value = avg([metrics.IoU, metrics.RGB, metrics.SSIM]);
      const failed = [];
      for (const c of criteria) {
        const valid = c.指标
          ? metrics[c.指标] >= c.下限
          : alignment.matrix <= c.矩阵容差 &&
            alignment.pixel <= c.像素容差 &&
            alignment.viewport &&
            meta.revision === "187";
        const row = index.get(p.id + "-" + c.编号);
        row.状态 = valid ? "通过" : "失败";
        row.实测 = c.指标 ? metrics[c.指标] : alignment;
        row.证据 = id + ".webp";
        if (!valid) failed.push(c.编号);
      }
      const pass = !failed.length && value >= rules.最低相似度;
      const summary = { id, name, alignment, ...metrics, value, pass, failed };
      images.push(summary);
      if (!pass) {
        failures.push(summary);
        console.log(id, p.name, name, value.toFixed(5), failed.join(","));
      }
      details[id] = summary;
    }
    const full = images.length === p.views.length;
    results[p.id] = {
      name: p.name,
      total: p.views.length,
      measured: images.length,
      value: full ? avg(images.map((r) => r.value)) : null,
      pass: full && images.every((r) => r.pass),
      failed: images.filter((i) => !i.pass).map((i) => i.id),
    };
  }
  assert.equal(Object.keys(details).length, capture.summary.n);
  const scenarios = exercises.map((s) => {
    const list = [...new Set(s.地点)].map((i) => results[i]);
    return {
      id: s.编号,
      action: s.动作,
      value: list.every((p) => p.value !== null) ? avg(list.map((p) => p.value)) : null,
      pass: list.every((p) => p.pass),
      review: list.filter((p) => !p.pass).map((p) => p.name),
    };
  });
  const assertions = JSON.stringify(checks, null, 2) + "\n";
  writeFileSync(join(path, "view-assertions.json"), assertions);
  save(join(path, "projections.json"), {
    version,
    edition: capture.edition,
    captureHash: sha(manifest),
    assertionsHash: sha(assertions),
    results,
    scenarios,
    details,
  });
  console.log({
    target: rules.最低相似度,
    frames: Object.keys(details).length,
    failed: failures.length,
    scenes: scenarios.length,
    passed: scenarios.filter((r) => r.pass).length,
    min: Math.min(...scenarios.map((s) => s.value ?? 0)),
    checks: checks.length,
    unmeasured: checks.filter((r) => r.状态 === "未验证").length,
  });
}
if (import.meta.main) await compare(reviewDirectory(process.argv[2]));
