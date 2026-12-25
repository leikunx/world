import assert from "node:assert/strict";
import ref from "../../../test/实景增补/S35-南弯道变迁.json";
const view = process.argv[2];
assert(["memory", "photo", "plan"].includes(view));
globalThis.location = new URL("http://localhost/?edition=" + view);
const { photoTrees } = await import("../src/plantings");
const { allowed, saveKey, move, initial } = await import("../src/navigation");
const { inside, boundary } = await import("../src/site");
const { inField } = await import("../src/field-plan");
const { southVolumes } = await import("../src/south-bend");
const { simulate, routes } = await import("./dataset/routes.mjs");
const { originalPlan, earlyBend, laterBend } = await import("../src/edition");
const { locate } = await import("../src/atlas/catalog");
const { fronts } = await import("../src/atlas/elevation-list");
assert.equal(locate("080")?.place.id, laterBend ? "track-annex" : undefined);
assert.equal(fronts.has("track-annex"), laterBend);
assert.equal(locate("047")?.place.id, "playground");
assert.deepEqual(
  [originalPlan, earlyBend, laterBend],
  [view === "plan", view === "memory", view === "photo"],
);
assert.equal(saveKey, "world-changsha-mingde." + (laterBend ? "" : view + ".") + "walk.v1");
if (view === "memory") {
  const player = { ...initial(), x: -140, z: 30, yaw: 0 };
  for (let j = 0; j < 175; j++) move(player, 1 / 60, 1, 0, 0);
  assert(player.z > 18.7 && player.z < 20, "The old terrace rail must still block the edge");
}
const parts = [];
southVolumes((...box) => parts.push(box));
const group = (id) => photoTrees.filter((t) => t.plot === id);
assert.equal(group("SW").length, laterBend ? 4 : 0);
assert.equal(group("S").length, laterBend ? 9 : 0);
assert.equal(parts.length > 3, laterBend);
assert.equal(parts.length === 0, originalPlan);
const marks = ref.像素基准;
const [left, north, right, south] = marks.范围XZ米;
const [width, height] = marks.画幅;
for (const [id, points] of [
  ["bend", marks.弯道树列],
  ["verge", marks.斜向树列],
]) {
  const stems = group(id);
  assert.equal(stems.length, earlyBend ? points.length : 0);
  stems.forEach(({ x, z, number }, index) => {
    const [u, v] = points[index];
    assert.equal(number, index + 1);
    assert(
      Math.hypot(
        x - left - (u * (right - left)) / width,
        z - north - (v * (south - north)) / height,
      ) <= 10,
    );
    assert(inside(x, z, boundary) && !inField(x, z) && !allowed(x, z));
  });
}
for (const [id, x, z, , , alt] of ref.视角.slice(1))
  assert(allowed(x, z, alt), id + " unavailable in " + view);
const r = routes.find((r) => r.编号 === "R16");
for (const dir of [false, true]) simulate(r, dir);
