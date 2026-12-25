// bun source-code/frontend-web-ux/tests/canopy-review.mjs <photo-review directory> [original T jpeg]
// Compare actual pixels with and without the tree layer to reject missing,
// invisible or misplaced rendering, even if the scene graph still has roots.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import sharp from "sharp";
import frame from "../../../test/实景增补/S33-田径场树冠.json";
import far from "../../../test/实景增补/S33-远景林带.json";
import evidence from "../../../test/实景增补/证据.json";
import { reviewDirectory } from "../../sculta/tests/compare-dataset.mjs";
import { inside } from "../src/site";
import { crownLean } from "../src/sports-canopy";
import { pixel, sportsPhoto } from "./sports-photo";

const [, , folder, photo] = process.argv;
const dir = reviewDirectory(folder);
const camera = sportsPhoto();
const [width, height] = frame.尺寸;
const mask = (fn) => {
  const result = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) if (fn(x, y)) result.push((y * width + x) * 3);
  assert(result.length);
  return result;
};
async function rgb(path) {
  const { info, data } = await sharp(path)
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 3]);
  return data;
}
const green = (a, i) => a[i + 1] > a[i] * 1.03 && a[i + 1] > a[i + 2] * 1.18 && a[i + 1] < 160;
const quantile = (a, p) => a.slice().sort((a, b) => a - b)[Math.ceil(a.length * p) - 1];
const summary = (a) => ({ median: quantile(a, 0.5), p90: quantile(a, 0.9), max: Math.max(...a) });
// Foliage through haze has a much smaller green/blue difference.
// Report these groups separately. Do not loosen the original 73 tests.
const haze = (a, i) => a[i + 1] > 1.03 * a[i] && a[i + 1] > 1.095 * a[i + 2] && a[i + 1] < 160;
const different = (a, b, i) =>
  Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6;
const background = far.远景.map(([id, label, polygon]) => ({
  id,
  label,
  pixels: mask((x, y) => inside(x, y, polygon)),
}));
let original;
if (photo) {
  const source = evidence.来源.find(([key]) => key === "T");
  assert.equal(
    createHash("sha256").update(readFileSync(photo)).digest("hex"),
    source[4],
    "wrong reference",
  );
  original = await rgb(photo);
}
const regions = [];
for (const row of frame.树冠) {
  for (const [i, [u, v, r]] of row.轮廓.entries()) {
    const id = row.组 + (i + 1);
    regions.push({
      id,
      group: row.组,
      number: i + 1,
      center: [u, v],
      radius: r,
      pixels: mask((x, y) => Math.hypot(x - u, y - v) < r),
    });
  }
}
assert.equal(regions.length, 65);
for (const b of frame.重叠区)
  regions.push({ id: b.组, group: b.组, pixels: mask((x, y) => inside(x, y, b.边界)) });
assert.equal(regions.length, 73);
const results = {},
  hashes = {};
let identities;
for (const tier of ["full", "compact"]) {
  const key = tier + "-S33-01";
  const file = join(dir, key + ".png");
  const a = await rgb(file),
    b = await rgb(join(dir, key + "-bare.png"));
  const { trees, matrix, foliage } = JSON.parse(readFileSync(join(dir, tier + ".json"))).find(
    (t) => t.id === "S33-01",
  );
  assert.deepEqual(matrix, camera.matrixWorld.toArray(), "different camera");
  if (identities) assert.deepEqual(trees, identities, "the two detail tiers must share all roots");
  identities = trees;
  hashes[tier] = createHash("sha256").update(readFileSync(file)).digest("hex");
  const leaves = new Map(foliage.map((f) => [f.id, f]));
  assert.equal(leaves.size, 65);
  const stems = new Map(trees.map((t) => [t.id, t]));
  assert.equal(stems.size, trees.length);
  const rows = regions.map(({ id, center, group, number, radius, pixels }) => {
    const coverage = (im) =>
      pixels.filter(
        (i) =>
          green(im, i) &&
          (im === original ||
            Math.max(...[0, 1, 2].map((k) => Math.abs(im[i + k] - b[i + k]))) > 6),
      ).length / pixels.length;
    const greenArea = coverage(a);
    assert(greenArea > 0, id + " has no visible foliage");
    const common = { id, greenArea, referenceArea: original ? coverage(original) : null };
    if (original && id === "A")
      assert(
        Math.abs(common.greenArea - common.referenceArea) <= 0.06,
        tier + " Dacai canopy coverage",
      );
    if (!center) {
      const count = trees.filter((t) => t.group === id).length;
      assert(count > 0, id);
      return { ...common, estimated: count };
    }
    const tree = stems.get(id);
    assert(tree && tree.group === group, id);
    const visible = leaves.get(id);
    assert(visible?.pixels > 0 && visible.center, id + " has no visible leaves of its own");
    const [dx, dz] = crownLean(group, number);
    const [x, z, h, r] = tree.metres;
    const y = tree.stem[1] - 0.235 + 0.655 * h;
    const projected = pixel(camera, x + dx, y, z + dz);
    const right = pixel(camera, x + dx + 0.68 * r, y, z + dz + 0.73 * r);
    const left = pixel(camera, x + dx - 0.68 * r, y, z + dz - 0.73 * r);
    const offset = ([u, v]) => Math.hypot(center[0] - u, center[1] - v);
    return {
      ...common,
      center,
      projected,
      offset: offset(projected),
      upright: offset(tree.pixel),
      visibleArea: visible.pixels,
      visibleOffset: offset(visible.center),
      radiusError: Math.abs(radius - Math.hypot(right[0] - left[0], right[1] - left[1]) / 2),
    };
  });
  const single = rows.filter((r) => r.center);
  const report = {
    stems: stems.size,
    individual: single.length,
    groups: rows.length - single.length,
    offset: summary(single.map((r) => r.offset)),
    upright: summary(single.map((r) => r.upright)),
    visibleOffset: summary(single.map((r) => r.visibleOffset)),
    minArea: Math.min(...single.map((r) => r.visibleArea)),
    radius: summary(single.map((r) => r.radiusError)),
    minVisible: Math.min(...single.map((r) => r.greenArea)),
    maxError: single.reduce((p, v) => (v.offset > p.offset ? v : p)).id,
  };
  console.log(tier, report);
  for (const pos of [report.offset, report.upright, report.visibleOffset]) {
    assert(pos.median <= 12 && pos.p90 <= 24);
  }
  assert(report.radius.median <= 4);
  // The bare pass hides the school tree batch. The winter pass also
  // removes district foliage. Require a visible change in both comparisons
  // to exclude green roofs and trees in front of the district.
  const winter = await rgb(join(dir, key + "-winter.png"));
  const distant = background.map(({ id, label, pixels }) => {
    const fraction = (fn) => pixels.filter(fn).length / pixels.length;
    const referenceArea = original ? fraction((i) => haze(original, i)) : null;
    const removedArea = fraction((i) => different(b, winter, i));
    const greenArea = fraction(
      (i) => haze(a, i) && haze(b, i) && different(a, winter, i) && different(b, winter, i),
    );
    // The original greenArea result measures district foliage with the
    // school hidden. Also report what the player sees, including the school.
    const allVisible = fraction((i) => haze(a, i) && different(a, winter, i));
    const schoolVisible = fraction(
      (i) => haze(a, i) && different(a, winter, i) && different(a, b, i),
    );
    return {
      id,
      label,
      pixels: pixels.length,
      referenceArea,
      removedArea,
      greenArea,
      allVisible,
      schoolVisible,
    };
  });
  console.table(
    distant.map(({ id, referenceArea, greenArea, allVisible, schoolVisible }) => ({
      id,
      referenceArea,
      greenArea,
      allVisible,
      schoolVisible,
    })),
  );
  results[tier] = { report, rows, distant };
}
writeFileSync(join(dir, "canopy-review.json"), JSON.stringify({ hashes, results }, null, 2) + "\n");
for (const [tier, result] of Object.entries(results))
  for (const { id, greenArea } of result.distant)
    assert(greenArea > 0, tier + " missing distant foliage in " + id);
