// Validate the separate material review before displaying contact sheets.
// The camera, standing area and loaded zones are measured independently.
import { readContract, reviewDirectory } from "./compare-dataset.mjs";
import { cameraError } from "./view-metrics.mjs";
import { inspectWalkingViews } from "./walk-coverage.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const dir = reviewDirectory(process.argv[2]);
const { places, rules } = readContract();
const manifest = readFileSync(join(dir, "capture.json"));
const { input, edition, frames, summary } = JSON.parse(manifest);
assert.equal(input, "walk");
assert(["plan", "photo"].includes(edition), "Unknown walking edition");
const specs = new Map();
const measured = [];
for (const p of places)
  for (const v of p.views) {
    const spec = json(join(v.dir, "相机参数.json"));
    if (spec.投影 !== "透视") continue;
    specs.set(v.id, spec);
    if (!frames[v.id]) continue;
    const meta = frames[v.id];
    const raw = readFileSync(join(dir, v.id + ".webp"));
    assert.equal(createHash("sha256").update(raw).digest("hex"), meta.sha256);
    const info = await sharp(raw).metadata();
    assert.deepEqual([info.width, info.height], spec.分辨率);
    const error = cameraError(spec, json(join(v.dir, "特征描述.json")), meta, p.box);
    assert(
      error.matrix <= rules.相机矩阵容差 && error.pixel <= rules.控制点容差像素 && error.viewport,
      v.id,
    );
    assert(
      meta.stand &&
        meta.eyeError <= 0.04 &&
        meta.calls > 0 &&
        meta.triangles > 0 &&
        meta.revision === "187",
      v.id,
    );
    assert.deepEqual(meta.zones, ["north", "west"]);
    measured.push({ id: v.id, name: p.name, view: v.name, error, eye: meta.eyeError });
  }
const { rejected, absent } = inspectWalkingViews(specs, frames, summary);
assert.equal(measured.length, summary.n);
assert.equal(new Set(Object.values(frames).map((v) => v.sha256)).size, measured.length);
const value = {
  edition,
  captureHash: createHash("sha256").update(manifest).digest("hex"),
  measured: measured.length,
  expected: specs.size,
  rejected,
  absent,
  maxPixel: measured.length ? Math.max(...measured.map((r) => r.error.pixel)) : null,
  maxEye: measured.length ? Math.max(...measured.map((r) => r.eye)) : null,
};
console.log(value);
writeFileSync(
  join(dir, "alignment.json"),
  JSON.stringify({ ...value, results: measured }, null, 2) + "\n",
);
if (rejected.length || (absent.length && process.argv[3] !== "--subset")) process.exitCode = 1;
