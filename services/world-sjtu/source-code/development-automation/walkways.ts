// Validate the original road graph against v11 street furniture. Where a
// straight centreline crosses a trunk, insert the closest walkable detour.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { resolve } from "node:path";
import { Ground } from "../frontend-web-ux/ground.js";
import { RoadNetwork } from "../frontend-web-ux/network.js";
import { cell, origin, row } from "../../data/scene.json";
type V = [number, number];
const base = resolve(import.meta.dir, "../../models");
const data = (n: string) =>
  JSON.parse(gunzipSync(readFileSync(resolve(base, n + ".bin"))).toString("utf8"));
const places = data("places");
const graph = new RoadNetwork(data("paths"), 1);
const loaded = new Map<number, Ground>();
const point = (id: number) => places[id - 1].slice(7, 9) as V;
function floor([x, y]: V) {
  const k = Math.floor((x - origin) / cell / 3) + row * Math.floor((y - origin) / cell / 3);
  if (!loaded.has(k)) loaded.set(k, new Ground(data("floor-" + k)));
  return loaded.get(k)!.floor(x, y);
}
const distance = (a: V, b: V) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mix = (a: V, b: V, t: number): V => [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t];
function clear(a: V, b: V, margin = 0) {
  const n = Math.max(1, Math.ceil(distance(a, b) / 0.065));
  let h = floor(a);
  for (let i = 0; i <= n; i++) {
    const p = mix(a, b, i / n);
    const z = floor(p);
    if (z < 0 || Math.abs(z - h) > 0.57) return false;
    if (margin)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (floor([p[0] + margin * dx, p[1] + margin * dy]) < 0) return false;
      }
    h = z;
  }
  return true;
}
function gate(u: number, v: number): V {
  return [
    -360.988 + u * Math.cos(0.355) - v * Math.sin(0.355),
    -571.699 + u * Math.sin(0.355) + v * Math.cos(0.355),
  ];
}
function visibility(a: V, b: V, margin: number) {
  const length = distance(a, b);
  if (clear(a, b, margin)) return [b];
  const ux = (b[1] - a[1]) / length,
    uy = (a[0] - b[0]) / length;
  for (let w = 0.45; w <= 6; w += 0.4)
    for (const d of [w, -w])
      for (const t of [0.5, 0.35, 0.65, 0.18, 0.82]) {
        const v = mix(a, b, t),
          p: V = [v[0] + d * ux, v[1] + d * uy];
        if (clear(a, p, margin) && clear(p, b, margin)) return [p, b];
      }
  return [];
}
function path(from: number, to: number) {
  const a = point(from),
    b = point(to);
  let line = [a, ...(graph.path(graph.snap(a), graph.snap(b)) as V[]), b];
  if (from === 339 && to === 370) line = [a, gate(2.7, -15), gate(2.7, 17), gate(4.4, 41), b];
  if (from === 343 && to === 369) line = [a, b];
  const walk = [a];
  for (let k = 1; k < line.length; k++) {
    const last = walk.at(-1)!,
      end = line[k];
    if (distance(last, end) < 0.012) {
      // A snap point can be millimetres from a door. Keep the door exact,
      // so a reversed leg begins at the same location as the prior arrival.
      if (k === line.length - 1 && walk.length > 1) walk[walk.length - 1] = end;
      continue;
    }
    if (k < line.length - 1 && floor(end) < 0) continue;
    let route = visibility(last, end, 0.12);
    if (!route.length) route = visibility(last, end, 0);
    if (!route.length) throw Error(JSON.stringify({ from, to, last, end }));
    walk.push(...route);
  }
  let length = 0;
  for (let i = 1; i < walk.length; i++) {
    const x = walk[i - 1],
      y = walk[i];
    if (!clear(y, x) || !clear(x, y)) throw Error("Invalid road " + from + " " + to);
    length += distance(x, y);
  }
  console.log(from, to, walk.length, Math.round(length) + " m");
  return { from, to, points: walk };
}
export const journeys = [
  { name: "新生报到", places: [339, 370, 343, 369] },
  { name: "沿湖散步", places: [341, 155, 369, 342, 17] },
  { name: "去主图自习", places: [369, 10] },
  { name: "自习后就餐", places: [10, 371, 373, 8] },
  { name: "午间散心", places: [8, 373, 372, 234] },
];
if (import.meta.main) {
  const edges = journeys.flatMap((r) => r.places.slice(1).map((id, i) => path(r.places[i], id)));
  writeFileSync(
    resolve(base, "walkways.bin"),
    gzipSync(JSON.stringify({ journeys, edges }), { level: 9 }),
  );
}
