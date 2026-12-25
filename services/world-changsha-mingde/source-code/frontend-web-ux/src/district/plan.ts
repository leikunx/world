import { streetObjects } from "./xinlian";
import { originalPlan } from "../edition";
import { farTrees, type Belt } from "./tree-belts";
import { streetTrees } from "../plantings";
import { gateZ, zebraZ } from "../box-junction";
import data from "../../../../data/survey/district.json";
import { boundary, gap, inside, seeded, type Footprint, type Point, type Place } from "../site";
import { extent } from "./extent";
import { estimate, measured, samples, squareMetres, type Height } from "./heights";
import {
  marketId,
  marketBounds,
  marketClearance,
  marketPlace,
  marketRing,
  inMarket,
} from "./market-plan";

type Way = [number, number, string, string, number, number, number[]];
type Lot = [number, number, string, string, number[]];
const unpack = (flat: number[]) => {
  const p: Point[] = [];
  for (let i = 0; i < flat.length; i += 2) p.push([flat[i]! / 10, flat[i + 1]! / 10]);
  return p;
};
export const roads = (data.roads as Way[]).map(([id, , name, kind, width, raised, nodes]) => ({
  id,
  name,
  kind,
  width,
  raised,
  p: unpack(nodes),
}));
export const lots = (data.areas as Lot[]).map(([id, , name, kind, nodes]) => ({
  id,
  name,
  kind,
  p: unpack(nodes),
}));
export const { left, top, right, bottom } = extent;
export interface Block extends Height {
  id: number;
  ring: Footprint;
  record?: number;
  x: number;
  z: number;
  w: number;
  d: number;
  angle: number;
  mapped: boolean;
}
type Hull = {
  ring: Footprint;
  l: number;
  r: number;
  t: number;
  b: number;
  high: number;
  low: number;
};
export const blocks: Block[] = [];
export const plants: { x: number; z: number; h: number; group?: Belt }[] = [];
const zones = new Map<number, Hull[]>();
const bucket = (a: number) => Math.floor(a / 48);
const key = (x: number, z: number) => x * 100 + z;
function bound(p: Footprint) {
  const x = p.map((q) => q[0]),
    z = p.map((q) => q[1]);
  return { l: Math.min(...x), r: Math.max(...x), t: Math.min(...z), b: Math.max(...z) };
}
function index(ring: Footprint, high: number, low = 0) {
  const obj = { ...bound(ring), ring, high, low };
  for (let i = bucket(obj.l - 0.5); i <= bucket(obj.r + 0.5); i++)
    for (let j = bucket(obj.t - 0.5); j <= bucket(obj.b + 0.5); j++) {
      const k = key(i, j);
      if (!zones.has(k)) zones.set(k, []);
      zones.get(k)!.push(obj);
    }
}
function touches(x: number, z: number, p: Footprint, r: number) {
  if (inside(x, z, p)) return true;
  return r > 0 && p.some((q, i) => gap(x, z, q, p[(i + 1) % p.length]!) < r);
}
function blocked(x: number, z: number, altitude: number) {
  const group = zones.get(key(bucket(x), bucket(z)));
  if (!group) return false;
  for (const o of group) {
    if (
      x < o.l - 0.34 ||
      x > o.r + 0.34 ||
      z < o.t - 0.34 ||
      z > o.b + 0.34 ||
      altitude > o.high ||
      altitude + 1.93 < o.low
    )
      continue;
    if (touches(x, z, o.ring, 0.34)) return true;
  }
  return false;
}
export function clear(x: number, z: number, altitude: number) {
  return x > left + 4 && x < right - 4 && z > top + 4 && z < bottom - 4 && !blocked(x, z, altitude);
}
export function rectangle(x: number, z: number, w: number, d: number, a: number): Point[] {
  const c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => [x + (c * w * u! + s * d * v!) / 2, z + (c * d * v! - s * w * u!) / 2]);
}
function aligned(points: Footprint) {
  let best = 0,
    angle = 0;
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i]!,
      [u, v] = points[(i + 1) % points.length]!;
    const len = Math.hypot(x - u, z - v);
    if (len > best) {
      best = len;
      angle = Math.atan2(z - v, u - x);
    }
  }
  // Typical slabs face the sun. Follow the long parcel edge modulo a quarter turn.
  const a = angle - (Math.round(angle / (Math.PI / 2)) * Math.PI) / 2;
  const c = Math.cos(a),
    s = Math.sin(a);
  const { l, r, t, b } = bound(points.map(([x, z]) => [x * c - z * s, x * s + z * c]));
  const x = (l + r) / 2,
    z = (t + b) / 2;
  return { x: x * c + z * s, z: z * c - x * s, w: r - l, d: b - t, angle: a };
}
function add(b: Block) {
  blocks.push(b);
  index(b.ring, b.h + 2.6);
}
const green = lots.filter((a) => a.kind === "park" || a.kind === "water");
for (const area of lots) {
  if (area.kind === "water") index(area.p, 0.6);
  if (area.kind !== "building") continue;
  const dim = aligned(area.p);
  if (dim.w < 1 || dim.d < 1) continue;
  const floors = dim.w * dim.d > 6000 ? 5 : dim.d > 23 ? 12 : 7;
  const match = measured.get(area.id);
  add({
    ...dim,
    id: area.id,
    ...estimate(
      match?.object ?? 0,
      match?.raster ?? 0,
      floors * 3.12,
      area.id,
      squareMetres(area.p),
    ),
    record: match?.record || undefined,
    ring: area.p,
    mapped: true,
  });
}
// Keep the mapped OSM outline where present. Additional 2020 footprints
// have already been clipped to this extent and checked against roads, the
// school, water, the market forecourt and all original OSM structures.
for (const [record, id, object, raster, nodes] of samples) {
  const ring = unpack(nodes);
  const dim = aligned(ring);
  add({
    ...dim,
    id,
    record,
    ring,
    ...estimate(object, raster, 0, id, squareMetres(ring)),
    mapped: true,
  });
}
export const spans = roads.flatMap((road) =>
  road.p.slice(1).map((b, i) => {
    const a = road.p[i]!;
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      length = Math.hypot(dx, dz),
      angle = -Math.atan2(dz, dx);
    const supports: number[] = [];
    if (road.raised) {
      index(rectangle(x, z, length + 0.5, road.width + 0.9, angle), 9.4, 7);
      for (let k = 12; k < length; k += 31) {
        const u = k - length / 2;
        supports.push(u);
        index(rectangle(x + Math.cos(angle) * u, z - Math.sin(angle) * u, 2.1, 2.6, angle), 7.06);
      }
    }
    return { a, b, road, x, z, length, angle, supports };
  }),
);
// Reserve the widest setback when assigning segments to the same 48 m
// grid used for building collisions. Keep the exact segment test for the
// narrower tree and building clearances, including beyond a road end.
const clusterSetback = 7;
const lanes = new Map<number, typeof spans>();
for (const span of spans) {
  const { a, b, road } = span;
  const pad = road.width / 2 + clusterSetback;
  const east = bucket(Math.max(a[0], b[0]) + pad);
  const south = bucket(Math.max(a[1], b[1]) + pad);
  for (let i = bucket(Math.min(a[0], b[0]) - pad); i <= east; i++)
    for (let j = bucket(Math.min(a[1], b[1]) - pad); j <= south; j++) {
      const k = key(i, j);
      const group = lanes.get(k);
      if (group) group.push(span);
      else lanes.set(k, [span]);
    }
}
export function nearLane(x: number, z: number, clearance: 0.9 | 3 | typeof clusterSetback) {
  const group = lanes.get(key(bucket(x), bucket(z)));
  if (!group) return false;
  for (const { a, b, road } of group) if (gap(x, z, a, b) < clearance + road.width / 2) return true;
  return false;
}
// A parcel without mapped buildings receives low-detail context only.
// Keep its open space, reserve the actual roads and separate towers.
for (const lot of lots) {
  if (lot.id === marketId) continue;
  const school = ["school", "kindergarten"].includes(lot.kind);
  if (!school && !["residential", "commercial", "industrial", "retail"].includes(lot.kind))
    continue;
  if (blocks.some((b) => b.mapped && inside(b.x, b.z, lot.p))) continue;
  const p = aligned(lot.p),
    angle = p.angle;
  const rand = seeded(lot.id);
  const low =
    school || lot.kind !== "residential" || [1012025283, 471129167, 647195828].includes(lot.id);
  const stepX = low ? 51 : 61,
    stepZ = low ? 36 : 55;
  const nx = Math.max(1, Math.floor(p.w / stepX)),
    nz = Math.max(1, Math.floor(p.d / stepZ));
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const floors = school ? 4 : low ? 5 + Math.floor(rand() * 2) : 14 + Math.floor(rand() * 11);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const u = (i - (nx - 1) * 0.5) * stepX + ((j % 2) - 0.5) * 7;
      const v = (j - (nz - 1) * 0.5) * stepZ + (rand() - 0.5) * 6;
      const x = p.x + c * u + s * v,
        z = p.z + c * v - s * u;
      const w = (low ? 32 : 35) + rand() * 9,
        d = (low ? 13 : 17) + rand() * 4;
      const ring = rectangle(x, z, w, d, angle);
      const pads = rectangle(x, z, w + 7, d + 6, angle);
      if (
        [...pads, [x, z] as Point].some(
          ([a, b]) =>
            !inside(a, b, lot.p) ||
            inside(a, b, boundary) ||
            blocked(a, b, 0) ||
            nearLane(a, b, 3) ||
            green.some((g) => inside(a, b, g.p)),
        )
      )
        continue;
      if (
        blocks.some(
          (o) =>
            Math.hypot(o.x - x, o.z - z) < (Math.min(w, d) + Math.min(o.w, o.d)) * 0.5 + 6 ||
            inside(o.x, o.z, pads),
        )
      )
        continue;
      const h = (floors + Math.floor(rand() * (low ? 2 : 5))) * 3.08;
      add({ id: lot.id, x, z, w, d, angle, ring, h, source: "分区估算", mapped: false });
    }
}

for (const { ring, high, low } of marketBounds) index(ring, high, low);
const rnd = seeded(1024);
function plant(x: number, z: number, h: number) {
  if (
    marketClearance(x, z) ||
    x < left + 5 ||
    x > right - 5 ||
    z < top + 5 ||
    z > bottom - 5 ||
    blocked(x, z, 0) ||
    touches(x, z, boundary, 3) ||
    nearLane(x, z, 0.9)
  )
    return;
  // Keep both the gate and its crossing clear, including the median.
  // Do it before indexing trunks so the walk and the view agree.
  if (x > 150 && x < 220 && z > gateZ - 9 && z < zebraZ + 4) return;
  if (Math.hypot(x + 29, z - 114) < 13) return;
  // The oblique records both sidewalks here. Keep the procedural streets
  // from planting an extra row (and invisible collision boxes) between them.
  // The two map ways for Xinlian Rd bound the carriageways. The
  // photographed centre divider is unplanted along the west stand.
  const divider = -184.25 - 0.052 * z;
  if (!originalPlan && x < -160 && x > -181 && z > 22 && z < 53) return;
  if (!originalPlan && z > -158 && z < 27 && Math.abs(x - divider) < 4.1) return;
  if (
    x < -87 &&
    x > -218 &&
    z > -154 &&
    z < 80 &&
    streetTrees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 4.6)
  )
    return;
  plants.push({ x, z, h });
  index(rectangle(x, z, 0.42, 0.42, 0), h * 0.68);
}
for (const { a, b, road, length } of spans) {
  if (road.raised || road.kind === "rail" || road.width < 7) continue;
  for (let i = 8; i < length - 7; i += 13 + 3 * rnd()) {
    const dx = (b[0] - a[0]) / length,
      dz = (b[1] - a[1]) / length;
    for (const side of [-1, 1]) {
      const offset = (road.width * 0.5 + 2.8) * side;
      plant(a[0] + dx * i - dz * offset, a[1] + dz * i + dx * offset, 5.8 + rnd() * 4.2);
    }
  }
}
for (let i = 0; i < 1250; i++) {
  const x = left + rnd() * (right - left),
    z = top + rnd() * (bottom - top);
  if (nearLane(x, z, clusterSetback) || green.some((o) => o.kind === "water" && inside(x, z, o.p)))
    continue;
  const cluster = green.some((o) => inside(x, z, o.p)) || !lots.some((o) => inside(x, z, o.p));
  for (let k = 0; k < (cluster ? 4 : 1); k++) plant(x + rnd() * 14, z + rnd() * 12, 4 + rnd() * 7);
}
// Preserve the original street-tree stream. These stems stand on unused
// parcels and verges only, never in the entrance or on a crossing.
for (const tree of farTrees) {
  plants.push(tree);
  index(rectangle(tree.x, tree.z, 0.42, 0.42, 0), tree.h * 0.68);
}
const roadside: Hull[] = [];
streetObjects((x, z, w, d, low, high) => {
  const ring = rectangle(x, z, w, d, 0);
  index(ring, high, low);
  roadside.push({ ...bound(ring), ring, low, high });
});
function additionalStem(x: number, z: number, altitude: number) {
  if (
    roadside.some(
      (o) => altitude <= o.high && altitude + 1.93 >= o.low && touches(x, z, o.ring, 0.34),
    )
  )
    return true;
  return farTrees.some(
    (t) => Math.abs(t.x - x) < 0.55 && Math.abs(t.z - z) < 0.55 && altitude <= t.h * 0.68,
  );
}
const badges = roads
  .filter((r) => r.name && !r.raised && r.kind !== "rail")
  .map((r) => ({
    ...r,
    place: {
      id: "street-" + r.id,
      name: r.name,
      x: r.p[0]![0],
      z: r.p[0]![1],
      pin: [r.p[0]![0], 0, r.p[0]![1]],
      heading: 0,
      pitch: 0,
      note: "周边街区",
    } as Place,
  }));
export function here(x: number, z: number): Place {
  if (inMarket(x, z)) return marketPlace;
  let closest = badges[0]!,
    d = Infinity;
  for (const road of badges)
    for (let i = 1; i < road.p.length; i++) {
      const gapToRoad = gap(x, z, road.p[i - 1]!, road.p[i]!);
      if (gapToRoad < d) {
        d = gapToRoad;
        closest = road;
      }
    }
  return closest.place;
}
export function paint(ctx: CanvasRenderingContext2D) {
  function trace(p: Footprint) {
    ctx.beginPath();
    for (const [x, z] of p) ctx.lineTo(x, z);
  }
  ctx.fillStyle = "#d1d7bc";
  ctx.fillRect(left, top, right - left, bottom - top);
  for (const lot of lots) {
    trace(lot.p);
    ctx.fillStyle = lot.kind === "water" ? "#7caaae" : lot.kind === "park" ? "#9bb686" : "#dfd9c9";
    ctx.fill();
  }
  for (const road of roads) {
    trace(road.p);
    ctx.strokeStyle = road.raised ? "#b9ac96" : "#fffaf1";
    ctx.lineWidth = road.width + 2;
    ctx.stroke();
  }
  trace(marketRing);
  ctx.fillStyle = "#549678";
  ctx.fill();
  ctx.fillStyle = "#bfa796";
  for (const b of blocks) {
    trace(b.ring);
    ctx.fill();
  }
}
export const streetMap = { here, clear, paint, additionalStem };
