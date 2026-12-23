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
  checkWalk(start, route, name);
}
function checkWalk(start: Point, route: Point[], name: string) {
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

test("garden landings use the stone terrace above the planting bed and stop at water", () => {
  const terrace = options.find((p) => p.key === "s09")!.landing!;
  // The source granite top sits at 0.676 m, above the 0.277 m grass base.
  for (const dx of [-1, 0, 1]) {
    for (const dz of [-1, 0, 1]) {
      const h = ground(terrace.x + dx, terrace.z + dz);
      expect(h).not.toBeNull();
      expect(Math.abs(h! - 0.676)).toBeLessThanOrEqual(1 / 64);
    }
  }
  expect(ground(634, 349)).toBeNull();
  expect(ground(537, 360)).toBeNull();

  // Follow each stone bridge from dry land to dry land. The ramps must
  // remain connected even though the pools under the spans are blocked.
  for (const route of [
    [
      [607, 342],
      [610, 342],
      [613.5, 342],
      [616, 346.5],
      [620, 347],
      [622, 351.5],
      [622.5, 353],
    ],
    [
      [545, 355],
      [547, 357],
      [550, 359],
      [550, 361],
      [551, 363],
      [555, 363],
      [557, 363],
    ],
  ]) {
    const [start, ...span] = route.map(([x, z]) => ({ x, z }));
    checkWalk(start, span, "garden bridge");
  }
});
