import assert from "node:assert/strict";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../../../../services/world-xmu-zhangzhou");
const { ground, project } = await import(resolve(root, "source-code/frontend-web-ux/src/survey.ts"));
const dir = resolve(root, "data/survey");
const grid = await Bun.file(resolve(dir, "grid.json")).json();
const current = await Bun.file(resolve(dir, "z19-sha256.json")).json();
const ids = new Set<string>();
assert.equal(grid.campus, 377509);
assert.equal(grid.zoom, 19);
assert.equal(grid.tileSize, 256);
for (const [row, start, end] of grid.rows) {
  assert(start <= end && [row, start, end].every(Number.isInteger));
  for (let column = start; column <= end; column++) {
    const key = `${grid.origin[0] + column}-${grid.origin[1] + row}.png`;
    assert(!ids.has(key), "Duplicate grid cell " + key);
    ids.add(key);
    assert.match(current[key], /^[a-f0-9]{64}$/);
    for (const h of [0, 8, 35, 55]) {
      const u = column * grid.tileSize + 128;
      const v = row * grid.tileSize + 128;
      const p = ground(u, v, h);
      const q = project(p.x, p.z, h);
      assert(Math.hypot(q.u - u, q.v - v) < 1e-8);
    }
  }
}
assert.equal(ids.size, 398, "Revisit the pinned coverage before changing the test set");
assert.deepEqual([...ids].sort(), Object.keys(current).sort());
assert.deepEqual(ground(5110, 5150, 20), { x: -20, z: 20 });
const args = process.argv.slice(2).map(Number);
if (args.length) {
  assert(args.length === 3 && args.every(Number.isFinite), "Expected u v heightMetres");
  console.log(ground(...args));
} else {
  console.log(ids.size, "unique cells, coordinate checks passed. No visual score computed.");
}
