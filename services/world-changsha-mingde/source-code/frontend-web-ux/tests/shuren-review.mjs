// bun source-code/frontend-web-ux/tests/shuren-review.mjs <photo-review folder> <N JPEG>
// Diagnostic only. N is the 640-pixel newspaper view. The second photograph
// establishes details of the exhibit from a different distance and year.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { reviewDirectory } from "../../sculta/tests/compare-dataset.mjs";
import sources from "../../../test/实景增补/证据.json";
import reference from "../../../test/实景增补/S32-明德树人.json";
import scenes from "../../../test/实景增补/场景验收.json";

const [folder, file] = process.argv.slice(2);
assert(folder && file, "Expected a private S32 review directory and the original N file");
const dir = reviewDirectory(folder);
const [w, h] = reference.尺寸;
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const original = readFileSync(file);
const id = hash(original);
assert.equal(id, sources.来源.find(([name]) => name === reference.底图)[4], "Wrong photo");
async function rgb(data) {
  const { data: pixels, info } = await sharp(data)
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual(
    [info.width, info.height, info.channels],
    [w, h, 3],
    "Must use the uncropped 640 × 640 frame",
  );
  return pixels;
}
const source = await rgb(original);
const [x, z] = scenes.场景.find((s) => s.编号 === "S32").视角[0].站位及朝向;
// Pixel rectangles are half open. Use the exact same exclusion for each
// region in each tier. Never use these rectangles in the CAD comparison.
const omitted = [
  [240, 270, 464, h],
  [408, 562, w, h],
];
const inside = (u, v, [l, t, r, b]) => u >= l && u < r && v >= t && v < b;
const regions = {
  全图: [0, 0, w, h],
  题字: [0, 16, w, 104],
  横梁: [0, reference.横梁[0], w, reference.横梁.at(-1)],
  亮廊: reference.亮廊,
  右窗: reference.右窗,
  木刻: reference.木刻,
  斜柜: reference.斜柜,
  台阶: [0, reference.阶沿纵像素约[0], w, reference.阶沿纵像素约.at(-1)],
};
function compare(image, dusk, rect) {
  const [l, t, r, b] = rect;
  const acc = [0, 0, 0];
  let err = 0,
    n = 0,
    lighter = 0;
  for (let v = t; v < b; v++)
    for (let u = l; u < r; u++) {
      if (omitted.some((region) => inside(u, v, region))) continue;
      const i = 3 * (v * w + u);
      n++;
      let delta = 0;
      for (let j = 0; j < 3; j++) {
        const k = i + j;
        err += Math.abs(source[k] - image[k]);
        delta += image[k] - dusk[k];
        acc[0] += source[k];
        acc[1] += image[k];
        acc[2] += dusk[k];
      }
      if (delta > 0) lighter++;
    }
  assert(n > 0);
  const [photoMean, dayMean, duskMean] = acc.map((total) => total / (3 * n));
  return {
    pixels: n,
    mae: err / (3 * n),
    photoMean,
    dayMean,
    duskMean,
    brighterByDay: lighter / n,
  };
}
const results = {};
for (const tier of ["full", "compact"]) {
  const shots = JSON.parse(readFileSync(join(dir, tier + ".json"), "utf8"));
  const hall = shots.filter((row) => row.id.startsWith("S32-"));
  assert.deepEqual(
    hall.map((row) => row.id).sort(),
    Array.from({ length: 8 }, (_, i) => "S32-0" + (i + 1)),
  );
  assert(hall.every((row) => row.legal && row.calls > 0 && row.triangles > 0));
  const frame = hall.find((row) => row.id === "S32-01");
  assert.deepEqual([frame.w, frame.h, frame.position[0], frame.position[2]], [w, h, x, z]);
  const day = readFileSync(join(dir, tier + "-S32-01.png"));
  const dusk = readFileSync(join(dir, tier + "-S32-01-dusk.png"));
  const a = await rgb(day),
    b = await rgb(dusk);
  assert.notDeepEqual(a, b, "Lighting did not respond to time of day");
  const stats = Object.fromEntries(
    Object.entries(regions).map(([name, area]) => [name, compare(a, b, area)]),
  );
  results[tier] = { day: hash(day), dusk: hash(dusk), stats };
}
console.log(JSON.stringify({ reference: id, omitted, regions, results }, null, 2));
