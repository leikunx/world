import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { packHeights } from "../mesh-pack";
import { heights } from "../../frontend-web-ux/mesh-stream";
import { plan } from "../../frontend-web-ux/directions";
import { options, distance, spawn, inside, type Point } from "../../frontend-web-ux/places";
const data = (name: string) =>
  new Uint8Array(gunzipSync(readFileSync(join(import.meta.dir, "../../../models", name + ".bin"))));
const paths = data("paths");
const grid = Array.from({ length: 16 }, (_, i) => {
  const suffix = (i >> 2).toString() + (i % 4);
  const map = data("nav-" + suffix);
  const tile = packHeights("walk-" + suffix + ".bin", data("walk-" + suffix));
  const floor = heights(tile, 768, 672);
  return { map, floor };
});
function ground(x: number, z: number) {
  if (!inside(x, z)) return null;
  const i = Math.round(1536 + 2 * x),
    j = Math.round(1344 + 2 * z),
    k = (j % 672) * 768 + (i % 768);
  const { map, floor } = grid[Math.floor(i / 768) * 4 + Math.floor(j / 672)];
  return map[k >> 3] & (1 << k % 8) ? null : floor[k] / 32;
}
async function verify(start: Point, goal: Point, name: string) {
  const route = await plan(start, goal, paths, ground, () => true);
  expect(route.at(-1), name).toEqual(goal);
  let a = start,
    last = ground(a.x, a.z);
  for (const b of route) {
    const n = Math.max(1, Math.ceil(distance(a, b) / 0.12));
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      const h = ground(x, z);
      if (last === null || h === null || Math.abs(h - last) > 0.73)
        throw Error(name + " blocked at " + x + "," + z + " from " + last + " to " + h);
      last = h;
    }
    a = b;
  }
}
test("all 64 guides from the south gate and the northern terrace pass the real collision map", async () => {
  for (const p of options) await verify(spawn, p.landing!, p.name);
  await verify(options[0].landing!, options[1].landing!, "Bei Dalou to auditorium");
  await verify(options[39].landing!, options[0].landing!, "Ren Yuan to Bei Dalou");
  expect(await plan(spawn, options[0].landing!, paths, ground, () => false)).toEqual([]);
}, 20000);
