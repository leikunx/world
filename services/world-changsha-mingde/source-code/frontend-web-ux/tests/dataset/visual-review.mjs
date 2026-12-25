// Build a portable, offline inspection copy of already measured projections.
// This does not render, score, or modify a baseline. No captures enter dist.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { digest } from "./client-digest.mjs";
import { inspectWalkingViews } from "../../../sculta/tests/walk-coverage.mjs";
import {
  readContract,
  readProjections,
  reviewDirectory,
} from "../../../sculta/tests/compare-dataset.mjs";

const paths = process.argv.slice(2);
const diagnostic = paths[0] === "--diagnostic";
if (diagnostic) paths.shift();
assert(
  paths.length === 3 || paths.length === 4,
  "visual-review.mjs [--diagnostic] <new output directory> <game> <eyes> [earlier game]",
);
const [dest, game, eyes, old] = paths.map(reviewDirectory);
const read = (dir, name) => JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
const { places, version, exercises, rules } = readContract();
const projection = (dir) => {
  // A historical before-image may predate layout tags. It never supplies
  // current scores, walking evidence or the destination of a link.
  const { results, capture } =
    dir === old && dir !== game && !read(dir, "capture").edition
      ? { results: read(dir, "projections"), capture: read(dir, "capture") }
      : readProjections(dir);
  assert.deepEqual(results.version, version);
  assert.equal(capture.input, "game");
  assert.equal(
    capture.summary.n,
    places.reduce((n, p) => n + p.views.length, 0),
  );
  return { results, frames: capture.frames, dir };
};
const now = projection(game);
const earlier = old && projection(old);
const manifest = readFileSync(join(eyes, "capture.json"));
const walk = JSON.parse(manifest);
const alignment = read(eyes, "alignment");
assert.equal(walk.input, "walk");
assert.equal(walk.edition, now.results.edition, "Wrong walking edition");
assert.equal(alignment.edition, walk.edition, "Wrong alignment edition");
assert.equal(alignment.captureHash, digest(manifest), "Alignment belongs to another capture");
const expected = new Map();
for (const p of places)
  for (const v of p.views) {
    const spec = read(v.dir, "相机参数");
    if (spec.投影 === "透视") expected.set(v.id, spec);
  }
const { rejected } = inspectWalkingViews(expected, walk.frames, walk.summary);
assert.deepEqual(rejected, alignment.rejected ?? [], "Changed ground readings");
const reasons = new Map(rejected.map((r) => [r.id, r]));
assert.equal(alignment.expected, expected.size);
if (!diagnostic) assert.equal(alignment.measured, alignment.expected);
const measured = new Set(alignment.results.map((r) => r.id));
assert.equal(measured.size, alignment.measured);
assert.equal(measured.size, Object.keys(walk.frames).length);
for (const id of measured) assert(expected.has(id) && walk.frames[id], id);
const missing = [...expected.keys()].filter((id) => !measured.has(id));
if (missing.length) {
  // Provide an inspection copy without ever marking missing eyes as verified.
  console.error("Incomplete walking views:", missing.join(", "));
  process.exitCode = 1;
}
const copies = new Map();
function image(dir, name, hash) {
  assert.match(hash, /^[0-9a-f]{64}$/);
  const file = join(dir, name + ".webp");
  assert.equal(digest(readFileSync(file)), hash, file);
  copies.set(hash, file);
  return hash;
}
function report(id, source) {
  if (!source) return;
  const { value, pass, IoU, RGB, SSIM, alignment } = source.results.details[id];
  assert(
    alignment.viewport &&
      alignment.pixel <= rules.控制点容差像素 &&
      alignment.matrix <= rules.相机矩阵容差,
    id,
  );
  assert([value, IoU, RGB, SSIM].every((n) => n >= 0 && n <= 1));
  return { value, pass, IoU, RGB, SSIM, img: image(source.dir, id, source.frames[id].sha256) };
}
const sites = places.map(({ id, name, views }) => ({
  id,
  name,
  views: views.map(({ id, name, dir }) => ({
    id,
    name,
    current: report(id, now),
    before: report(id, earlier),
    ref: image(dir, "模型基准", read(dir, "特征描述").参考图[0].SHA256),
    eye: measured.has(id) ? image(eyes, id, walk.frames[id].sha256) : undefined,
    rejection: reasons.get(id),
  })),
}));
assert.equal(sites.flatMap((p) => p.views).filter((v) => v.eye).length, measured.size);
const scenes = exercises.map((s, i) => {
  const r = now.results.scenarios[i];
  assert.equal(r.id, s.编号);
  assert.equal(r.action, s.动作);
  assert(Number.isFinite(r.value));
  return {
    id: r.id,
    route: s.路线,
    reverse: s.方向 === "返",
    action: r.action,
    value: r.value,
    pass: r.pass,
    places: s.地点,
  };
});
const data = {
  sites,
  scenes,
  edition: now.results.edition,
  missing,
  version: version.版本,
  sha: version.根摘要,
  threshold: rules.最低相似度,
};
const template = readFileSync(join(import.meta.dir, "visual-review.html"), "utf8");
const html = template.replace("<!--DATA-->", () => JSON.stringify(data).replaceAll("<", "\\u003c"));
assert.notEqual(html, template);
mkdirSync(dest);
mkdirSync(join(dest, "views"));
for (const [hash, file] of copies) {
  const bytes = readFileSync(file);
  assert.equal(digest(bytes), hash);
  writeFileSync(join(dest, "views", hash + ".webp"), bytes, { flag: "wx" });
}
writeFileSync(join(dest, "校园对照.html"), html, { flag: "wx" });
console.log(
  dest,
  sites.length,
  "sites",
  scenes.length,
  "scenarios",
  measured.size,
  "eye views",
  copies.size,
  "distinct images",
);
