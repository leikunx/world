import assert from "node:assert/strict";
import ref from "../../../test/实景增补/2012西南健身区.json";
import { equipment, deckLevel } from "../src/exercise-deck";
import { beforeStand } from "../src/edition";
import { bars } from "../src/cultural-stops";
import { allowed, initial, move, readSave, surface, landOrFly } from "../src/navigation";
import { arrivalAt, retainSpot, spotsFor } from "../src/photo-spots";
import { inField } from "../src/field-plan";
assert(beforeStand);
const views = spotsFor("bars").slice(5);
assert.equal(views.length, 5);
for (const [i, shot] of views.entries()) {
  assert.deepEqual(shot.pose, ref.视角[i].slice(1));
  const [x, z, , , h] = shot.pose;
  assert(allowed(x, z, h), shot.label);
  assert(retainSpot(shot, "2012"));
  for (const target of ["", "plan", "memory"]) assert(!retainSpot(shot, target));
  const st = initial(arrivalAt(bars, shot.id));
  assert(!st.flying && allowed(st.x, st.z));
  if (h) assert(shot.walk && st.x === shot.walk[0] && st.z === shot.walk[1]);
  else assert(x === st.x && z === st.z);
}
const start = initial(arrivalAt(bars, "film"));
for (const [fps, running] of [
  [10, false],
  [30, false],
  [60, true],
]) {
  const st = { ...start };
  const profile = () => Number(surface(st.x, st.z).toFixed(3));
  const steps = [profile()];
  for (const dir of [1, -1]) {
    for (let i = 0; i < fps * 2; i++) {
      if (dir === 1 ? st.z >= 27.38 : st.z < 22) break;
      move(st, 1 / fps, dir, 0, 0, running);
      assert(allowed(st.x, st.z));
      const h = profile();
      if (h !== steps.at(-1)) steps.push(h);
    }
    assert(dir === 1 ? st.z >= 27.38 : st.z < 22);
  }
  // At low frame rates a narrow tread can be crossed between two samples.
  if (fps >= 30) assert.deepEqual(steps, [0.095, 0.235, 0.375, 0.515, 0.375, 0.235, 0.095]);
  else assert(steps.includes(0.515) && steps.at(-1) === 0.095);
}
const {
  pivot: [x, z],
  seat,
  ends,
  rails,
  high,
  beds,
} = equipment;
const blocked = [
  [x, z],
  [x + seat, z],
  [x - seat, z],
  ...beds,
  ...high,
  ...rails.flatMap((v) => [...ends, (ends[0] + ends[1]) / 2].map((u) => [u, v])),
];
for (const [u, v] of blocked) {
  assert(!inField(u, v));
  assert.equal(surface(u, v), deckLevel);
  assert(!allowed(u, v), [u, v].join());
  const save = {
    v: 1,
    layout: 6,
    landscape: 1,
    ...start,
    x: u,
    z: v,
    dusk: true,
    visited: ["gate", "gym"],
  };
  const pose = readSave(JSON.stringify(save));
  assert(pose && allowed(pose.x, pose.z));
  assert.deepEqual(pose.visited, save.visited);
  assert(pose.dusk && pose.yaw === start.yaw && Math.hypot(pose.x - u, pose.z - v) < 1.8);
  assert(!readSave(JSON.stringify({ ...save, landscape: 2 })));
}
const a = (high[0][0] + high[1][0]) / 2,
  b = (high[0][1] + high[1][1]) / 2;
assert(allowed(a, b) && !allowed(a, b, 1.8));
assert(!landOrFly({ ...start, x: a, z: b }));
assert(landOrFly({ ...start, x: -137.3, z: 27.83 }));
const walk = { ...start, x: -136.5, z: 28.77, yaw: Math.PI / 2 };
assert(allowed(walk.x, walk.z));
for (let i = 0; i < 50; i++) {
  move(walk, 1 / 60, 1, 0, 0);
  assert(allowed(walk.x, walk.z));
}
assert(walk.x > -132.8 && walk.z === 28.77);
