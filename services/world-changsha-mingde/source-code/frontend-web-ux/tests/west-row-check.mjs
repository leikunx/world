import assert from "node:assert/strict";
import west from "../../../test/实景增补/S36-西侧树列.json";
import { photoTrees } from "../src/plantings";
import { allowed, surface, saveKey } from "../src/navigation";
import { fieldCoords, pitchY } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { inside } from "../src/site";
import { hallEntrances } from "../src/hall-directory";
import { rostrumSurface } from "../src/hall-plan";
import { catalog, buildings } from "../src/atlas/catalog";
import { fronts } from "../src/atlas/elevation-list";
import { trails } from "../src/trails";
import { routes, simulate } from "./dataset/routes.mjs";
import { beforeStand, edition } from "../src/edition";

const strip = photoTrees.filter((t) => t.plot === "straight");
assert.equal(beforeStand, process.env.MINGDE_EDITION === "2012");
assert.equal(saveKey, "world-changsha-mingde." + edition + ".walk.v1");
assert.equal(strip.length > 0, beforeStand);
assert.equal(fronts.has("podium"), !beforeStand);
const landmark = catalog.find((l) => l.place.id === "podium");
assert.equal(buildings.includes(landmark), !beforeStand);
assert.equal(landmark.osm === "470178173", !beforeStand);
assert.equal(landmark.place.name, beforeStand ? "西直道树带" : "主席台");
assert.equal(trails.find((t) => t.id === "R08").ends[1], landmark.place.name);
const exit = hallEntrances.find((p) => p.id === "hall-rostrum");
assert.equal(exit.name, beforeStand ? "西直道树带" : "主席台双梯");
assert(allowed(exit.x, exit.z));
assert.equal(rostrumSurface(...offset(track, -53, 0)) === undefined, beforeStand);
assert.equal(allowed(...offset(track, -53, 0), 8.8), beforeStand);
assert.equal(allowed(...offset(track, -58, 26)), beforeStand);
const [l, n, r, s] = west.像素基准.范围XZ米;
const [w, h] = west.像素基准.画幅;
const project = (t) => [((t.x - l) * w) / (r - l), ((t.z - n) * h) / (s - n)];
if (beforeStand) {
  for (const [name, p] of west.像素基准.分段)
    assert(
      strip.some((t) => inside(...project(t), p)),
      name,
    );
  for (const t of strip) {
    const [u, v] = fieldCoords(t.x, t.z);
    assert(u + t.r < -46 && u - t.r > -62 && Math.abs(v) + t.r < 78);
    assert(
      west.像素基准.分段.some(([, p]) => inside(...project(t), p)),
      "outside W " + [t.number, ...project(t)],
    );
    assert.equal(t.y, pitchY);
    assert.equal(surface(t.x, t.z), pitchY);
    assert(!allowed(t.x, t.z));
  }
  for (let i = -70; i < 70; i += 0.2) assert(allowed(...offset(track, -49, i)));
  for (const [id, x, z, , , alt] of west.视角.slice(1))
    assert(allowed(x, z, alt), id + " in " + edition);
}
for (const id of west.路线)
  for (const reverse of [false, true])
    simulate(
      routes.find((t) => t.编号 === id),
      reverse,
    );
