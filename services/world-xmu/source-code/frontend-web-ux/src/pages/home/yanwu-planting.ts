import type { Campus } from "./campus";
import { hedge } from "./postcard-garden";
import { yanwu } from "./track-plan";

// The basketball courts and track share a path. Leave its central crossing
// and the paved spur from OSM 1213243555 open. Photos 143, 147 and 187
// show low palms in front of the broad crowns. Heights are estimates.
const trackBeds = [
  [-63, -51],
  [-45, -9],
  [2, 65],
] as const;
const trackRow = -52.35;

export function besideYanwu(x: number, z: number) {
  const u = x - yanwu.x,
    v = z - yanwu.z;
  const cos = Math.cos(yanwu.angle),
    sin = Math.sin(yanwu.angle);
  return Math.abs(u * cos + v * sin) < 72 && Math.abs(v * cos - u * sin - trackRow) < 5.2;
}

export function yanwuPalms(c: Campus) {
  const { ox, oz, axis, base, seed } = c;
  c.place(yanwu.x, yanwu.z, -yanwu.angle);
  c.base = undefined;
  c.seed = yanwu.id;
  for (const [start, end] of trackBeds) {
    const n = Math.round((end - start) / 6.35);
    for (let i = 0; i < n; i++) {
      const u = start + ((i + 0.5) / n) * (end - start);
      const v = trackRow + 0.28 * Math.cos(i * 2.4);
      const root = c.project(u, v);
      if (c.game.solid(root.x, root.z, 0.92)) continue;
      c.tree(u, v, true, 0.98);
    }
    // The low, clipped planting and edging stop on both sides of the walk.
    hedge(c, start, -49.8, end - start, 0, 0.83, "#67843e");
    const count = Math.ceil((end - start) / 2.6);
    const step = (end - start) / count;
    for (let i = 0; i < count; i++)
      c.box(start + step * (i + 0.5), 0.046, -49.24, step, 0.17, 0.25, "#c1bdac");
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.seed = seed;
}
