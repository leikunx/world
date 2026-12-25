import roads from "./roads.json";
import { crossings } from "./crossings";
import { elevation } from "./elevation";
import * as T from "three";
export const collegeRoads = [
  [
    [-345, 282],
    [-225, 227],
    [-131, 178],
    [-67, 158],
    [1, 158],
    [114, 166],
    [228, 175],
    [260, 150],
  ],
  [
    [1, 158],
    [0, -10],
  ],
  [
    [114, 166],
    [130, -3],
  ],
  [
    [228, 175],
    [243, 2],
  ],
  [
    [-345, 282],
    [-394, 278],
  ],
  [
    [-225, 227],
    [-145, 270],
  ],
];
// Remaining GLB carriageways, in the same local coordinates as the campus survey.
// Keep the activity centre and all four bridge spans out of the road meshes.
const central = [
  [
    [-145, 270],
    // Follow the rotated southern edge of SouthAxisPlaza, with a flush pedestrian crossing.
    [-90, 276.56],
    [-37.5, 271.05],
    [125, 205],
    [300, 200],
    [407.5, 220],
  ],
  [
    [-345, 60],
    [-181, 0],
    [-39.5, -11],
    [270, 3],
  ],
  [
    [50, -150],
    [62.5, -205.5],
    [62.5, -430],
    [52, -467],
  ],
  [
    [-345, -198.5],
    [62.5, -198.5],
  ],
  [
    [62.5, -268],
    [140, -301.5],
  ],
  [
    [-179, -198.5],
    [-179, -290],
    [-52.5, -290],
    [-52.5, -198.5],
  ],
];
const south = [
  [
    [260, 150],
    [425, 150],
    [407.5, 220],
    [407.5, 430],
  ],
  [
    [407.5, 268],
    [525, 268],
    [687.5, 265],
    [710, 250],
    [710, 150],
  ],
  [
    [525, 150],
    [525, 268],
  ],
  [
    [350, 310],
    [495, 300],
    [625, 310],
    [735, 335],
  ],
  [
    [735, 175],
    [735, 430],
  ],
];
const east = [
  [
    [267.5, 2.5],
    [570, 2.5],
  ],
  [
    [267.5, 3],
    [267.5, -247],
    [415, -247],
    [415, -300],
  ],
  [
    [415, -247],
    [399, -158],
    [399, -80],
    [435, 2.5],
    [440, 77],
    [425, 150],
    [710, 150],
  ],
  [
    [399, -158],
    [744, -158],
  ],
  [
    [570, -158],
    [570, 150],
  ],
  [
    [710, 150],
    [706, -35],
    [701, -112],
    [701, -158],
  ],
  [
    [735, 175],
    [744, -158],
    [750, -407],
  ],
  [
    [385, -378],
    [415, -396],
    [421, -406],
  ],
  [
    [570, -35],
    [706, -35],
  ],
];
// Connectors traced between the larger roads. Widths and exact bends are estimates.
export const links = [
  [
    [-350, -216],
    [-345, -198.5],
    [-345, 0],
    [-345, 60],
  ],
  [
    [-352, -424],
    [-348, -400],
    [-350, -216],
  ],
  [
    [-610, -354],
    [-631, -414],
  ],
  [
    [-631, -590],
    [-631, -770],
  ],
  [
    [-766, -395],
    [-631, -395],
    [-631, -414],
  ],
  [
    [-785, -492],
    [-631, -492],
  ],
  [
    [-345, 60],
    [-383, 60],
  ],
  [
    [-803, -67],
    [-840, -72],
    [-840, -238],
  ],
  [
    [-375, -216],
    [-375, -324],
    [-481, -324],
    [-481, -216],
  ],
  [
    [-926, -45],
    [-938, -85],
  ],
  [
    [-604, 293],
    [-552, 293],
    [-537, 320],
  ],
  [
    [-513, -603],
    [-434, -603],
    [-434, -640],
    [-513, -640],
  ],
  [
    [-513, -603],
    [-631, -603],
  ],
  [
    [416, -572],
    [348, -594],
    [271, -594],
    [271, -507],
  ],
  [
    [348, -594],
    [348, -677],
    [415, -677],
  ],
  [
    [415, -677],
    [700, -677],
    [700, -562],
    [565, -562],
  ],
  [
    [700, -562],
    [774, -562],
  ],
  [
    [707, -562],
    [707, -460],
  ],
  [
    [568, -677],
    [568, -562],
  ],
  [
    [-766, -311],
    [-640, -311],
    [-640, -238],
  ],
  [
    [-766, -350],
    [-641, -350],
    [-640, -311],
  ],
  [
    [-864, -282],
    [-766, -282],
  ],
  [
    [-864, -394],
    [-766, -394],
  ],
  [
    [-864, -536],
    [-785, -536],
  ],
  [
    [-854, -492],
    [-864, -492],
    [-864, -578],
    [-785, -578],
  ],
  [
    [-631, -640],
    [-513, -640],
  ],
  [
    [-631, -677],
    [-513, -677],
  ],
  [
    [415, -636],
    [568, -636],
  ],
  [
    [416, -601],
    [568, -601],
  ],
  [
    [568, -632],
    [700, -632],
  ],
  [
    [568, -597],
    [700, -597],
  ],
  [
    [575, -528],
    [774, -528],
  ],
  [
    [575, -494],
    [774, -494],
  ],
  [
    [275, -633],
    [415, -633],
  ],
  [
    [275, -594],
    [275, -633],
  ],
];

type Segment = {
  x: number;
  z: number;
  dx: number;
  dz: number;
  len: number;
  half: number;
  name: string;
  path: boolean;
};
export const segments: Segment[] = [];
function route(points: number[][], width: number, name: string, path = false) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [u, v] = points[i];

    if (crossings.some((b) => b.from[0] === x && b.from[1] === z && b.to[0] === u && b.to[1] === v))
      continue;
    if (
      segments.some(
        (q) =>
          Math.hypot(q.x - u, q.z - v) < 0.01 &&
          Math.hypot(q.x + q.dx * q.len - x, q.z + q.dz * q.len - z) < 0.01,
      )
    )
      continue;
    const len = Math.hypot(u - x, v - z);
    if (len < 0.01) continue;
    segments.push({ x, z, dx: (u - x) / len, dz: (v - z) / len, len, half: width / 2, name, path });
  }
}
for (const p of collegeRoads) route(p, 10, "CollegeRoads");
for (const p of central) route(p, 10, "Roads");
for (const p of south) route(p, 12, "XA15_South_One");
for (const p of east) route(p, 11.5, "XA05_East_roads");
for (const r of roads) route(r.points, r.width, "Ground", r.width === 4);
for (const p of links) route(p, 3, "Walk", true);

const clamp = (v: number, max = 1) => Math.min(max, Math.max(0, v));
function projection(s: Segment, x: number, z: number) {
  return clamp((x - s.x) * s.dx + (z - s.z) * s.dz, s.len);
}
function distance(s: Segment, x: number, z: number) {
  const t = projection(s, x, z);
  return Math.hypot(x - s.x - s.dx * t, z - s.z - s.dz * t);
}
const bins = new Map<string, Segment[]>();
const cell = (v: number) => Math.floor(v / 40);
for (const s of segments) {
  const x = s.x + s.len * s.dx,
    z = s.z + s.len * s.dz;
  for (let i = cell(Math.min(x, s.x) - 18); i <= cell(Math.max(x, s.x) + 18); i++)
    for (let j = cell(Math.min(z, s.z) - 18); j <= cell(Math.max(z, s.z) + 18); j++) {
      const key = i + "," + j;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key)!.push(s);
    }
}
const nearby = (x: number, z: number) => bins.get(cell(x) + "," + cell(z)) ?? [];
export function onStreet(x: number, z: number, margin = 0) {
  if (x <= -348 && x >= -1202 && Math.abs(z - 430.11 + (x + 350.485) * 0.16938) < (13.5 + margin) * 1.015) return true;
  return nearby(x, z).some((s) => distance(s, x, z) < s.half + (s.path ? 0 : 2) + margin);
}
// Use a single longitudinal profile. The whole cross section samples the
// centreline, including the raised walks and the paint on the carriageway.
function lift(s: Segment, x: number, z: number) {
  if (s.path) return 0.145;
  if (s.name === "Ground") return 0.22;
  const west = clamp((-x - 360) / 30);
  const north = clamp((-z - 405) / 26);
  const join = clamp((-z - 352) / 26) * clamp((x - 330) / 20);
  const westGate = clamp((-x - 315) / 30) * clamp((-z - 130) / 60);
  return 0.55 - 0.33 * Math.max(west, north, join, westGate);
}
// A shared row of samples across a junction prevents one branch cutting a step
// through another. Link only sections whose paved footprints actually meet.
type Node = { h: number; parent?: Node; n: number };
function root(p: Node): Node {
  if (p.parent) p.parent = root(p.parent);
  return p.parent ?? p;
}
function join(a: Node, b: Node) {
  a = root(a);
  b = root(b);
  if (a === b) return;
  if (a.n < b.n) [a, b] = [b, a];
  b.parent = a;
  a.h = (a.h * a.n + b.h * b.n) / (a.n + b.n);
  a.n += b.n;
}
const rows = new Map<Segment, Node[]>();
for (const s of segments) {
  const n = Math.ceil(s.len / 1.6);
  rows.set(
    s,
    Array.from({ length: n + 1 }, (_, i) => {
      const x = s.x + (s.dx * s.len * i) / n,
        z = s.z + (s.dz * s.len * i) / n;
      return { h: elevation(x, z) + lift(s, x, z), n: s.path ? 1 : 3 };
    }),
  );
}
function at(s: Segment, t: number) {
  const p = rows.get(s)!;
  return p[Math.round(clamp(t / s.len) * (p.length - 1))];
}
for (const s of segments) {
  const data = rows.get(s)!;
  data.forEach((p, i) => {
    const t = (i * s.len) / (data.length - 1),
      x = s.x + s.dx * t,
      z = s.z + s.dz * t;
    for (const q of nearby(x, z)) {
      if (q === s) continue;
      const sin = Math.abs(s.dx * q.dz - s.dz * q.dx);
      const d = distance(q, x, z);
      if (d > q.half + s.half + 3) continue;
      if (sin < 0.02 && d > 0.1) continue;
      // A cross section must agree with every other surface lying under it.
      for (const side of [-1, -0.5, 0, 0.5, 1]) {
        const r = (s.half + (s.path ? 0 : 2)) * side;
        const u = x + r * s.dz,
          v = z - r * s.dx;
        if (distance(q, u, v) > q.half + (q.path ? 0 : 2) + 0.85) continue;
        const f = projection(q, u, v);
        join(p, at(q, f));
        if (sin > 0.12) {
          join(p, at(q, f - 0.8));
          join(p, at(q, f + 0.8));
        }
      }
    }
  });
}
// Keep the downhill lip of the western junction within the roadside cut.
for (const [s, data] of rows) {
  for (const [i, p] of data.entries()) {
    const t = (i * s.len) / (data.length - 1),
      x = s.x + t * s.dx,
      z = s.z + t * s.dz;
    if (x < -357 && x > -410 && z > 259 && z < 294)
      root(p).h = Math.min(root(p).h, elevation(x, z) + 0.18);
  }
}
// Anchor bridge approaches. Blend the grade locally without excavating long
// hillside cuts just to impose a single slope limit on the whole campus.
const anchors = new Set<Node>();
for (const [s, data] of rows)
  for (const t of [0, s.len]) {
    const x = s.x + s.dx * t,
      z = s.z + s.dz * t;
    for (const b of crossings)
      for (const [u, v] of [b.from, b.to]) {
        if (Math.hypot(x - u, z - v) > 0.1) continue;
        const p = root(at(s, t));
        p.h = elevation(x, z) + b.road;
        anchors.add(p);
      }
  }
// Smooth the transition between building pads and the DEM along the
// Yingxue perimeter. Average each shared junction once, including its approaches.
const approachSamples = new Map<Node, { total: number; weight: number }>();
for (const [s, data] of rows) {
  if (s.path) continue;
  const step = s.len / (data.length - 1);
  const radius = Math.ceil(20 / step);
  data.forEach((sample, i) => {
    const x = s.x + i * step * s.dx;
    const z = s.z + i * step * s.dz;
    if (x < -440 || x > -200 || z < -780 || z > -500) return;
    const node = root(sample);
    if (anchors.has(node)) return;
    const stats = approachSamples.get(node) ?? { total: 0, weight: 0 };
    for (let j = Math.max(0, i - radius); j <= Math.min(data.length - 1, i + radius); j++) {
      const weight = Math.exp(-(((j - i) * step) ** 2) / 128);
      stats.total += weight * root(data[j]).h;
      stats.weight += weight;
    }
    approachSamples.set(node, stats);
  });
}
for (const [node, stats] of approachSamples) node.h = stats.total / stats.weight;
approachSamples.clear();
const approaches = [...rows].filter(([s]) =>
  !s.path && s.x >= -420 && s.x <= -250 && s.z >= -755 && s.z <= -520);
const approachSet = new Set(approaches.map(([s]) => s));
const constrainedNodes = new Set(approaches.flatMap(([, data]) => data.map(root)));
const connected = [...rows].filter(([, data]) => data.some(p => constrainedNodes.has(root(p))));
for (let pass = 0; pass < 4096; pass++) {
  let changed = false;
  for (const [s, data] of pass < 32 ? rows : connected) {
    const localApproach = approachSet.has(s);
    const limit = (s.len / (data.length - 1)) * (s.path ? 0.19 : localApproach ? 0.08 : 0.14);
    for (let i = 1; i < data.length; i++) {
      const a = root(data[i - 1]),
        b = root(data[i]);
      const diff = b.h - a.h;
      if (Math.abs(diff) <= limit + (localApproach ? 0.0001 : 0.001)) continue;
      changed = true;
      const correction = diff - Math.sign(diff) * limit;
      const ratio = anchors.has(a) ? 0 : anchors.has(b) ? 1 : b.n / (a.n + b.n);
      if (!anchors.has(a)) a.h += correction * ratio;
      if (!anchors.has(b)) b.h -= correction * (1 - ratio);
    }
  }
  if (!changed) break;
}
export function sectionHeight(s: Segment, t: number) {
  const data = rows.get(s)!;
  const f = clamp(t / s.len) * (data.length - 1),
    i = Math.min(data.length - 2, Math.floor(f));
  return root(data[i]).h * (1 - f + i) + root(data[i + 1]).h * (f - i);
}
export function vergeHeight(x: number, z: number, h: number) {
  let target = h;
  for (const s of nearby(x, z)) {
    const d = distance(s, x, z) - s.half - (s.path ? 0 : 2);
    if (d > 8) continue;
    const y = sectionHeight(s, projection(s, x, z)) - 0.48;
    target = Math.min(target, y + clamp((d - 3) / 5) * Math.max(0, h - y));
  }
  return target;
}
// Join pedestrian surfaces to the edge rather than burying the asphalt.
export function pathHeight(x: number, z: number, h: number) {
  let nearest = 9,
    level = h;
  for (const s of nearby(x, z)) {
    const d = distance(s, x, z) - s.half;
    if (d >= nearest) continue;
    nearest = d;
    level = sectionHeight(s, projection(s, x, z)) - 0.025;
  }
  return level + (h - level) * clamp((nearest - 2) / 7);
}

type Batch = { p: number[]; indices: number[]; color: string; paint: boolean };
export function streets(model: T.Group, outer: boolean, crosswalks: number[][] = []) {
  const batches = new Map<string, Batch>();
  function batch(name: string, color: string, paint = false) {
    if (!batches.has(name)) batches.set(name, { p: [], indices: [], color, paint });
    return batches.get(name)!;
  }
  for (const s of segments) {
    if ((s.name === "Ground" || s.name === "Walk") !== outer) continue;
    const { x, z, dx, dz, len, half, name, path } = s;
    const lane = batch(
      name === "Ground" ? "Ground737978" : name + "001",
      path ? "d6cbb6" : "747b7b",
    );
    const walk = batch(name === "Ground" ? "StreetWalk" : name, "d6cfc0");
    const curb = batch(name + "Kerb", "ede6d6");
    const paint = batch(name + "002", "fff9db", true);
    function vertex(b: Batch, t: number, u: number, h: number) {
      b.p.push(x + dx * t + dz * u, h, z + dz * t - dx * u);
    }
    function band(
      b: Batch,
      a: number,
      c: number,
      l: number,
      r: number,
      ha: number,
      hc: number,
      va = 0,
      vc = 0,
    ) {
      const i = b.p.length / 3;
      vertex(b, a, l, ha);
      vertex(b, c, l, hc);
      vertex(b, c, r, hc + vc);
      vertex(b, a, r, ha + va);
      b.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    const count = rows.get(s)!.length - 1;
    const step = len / count;
    const samples = Array.from({ length: count + 1 }, (_, i) => {
      const t = i * step,
        u = x + t * dx,
        v = z + t * dz,
        h = sectionHeight(s, t);
      let clearance = Math.min(t, len - t);
      for (const q of nearby(u, v)) {
        if (q === s) continue;
        const d = distance(q, u, v);
        if (d > q.half + half + 9) continue;
        const sin = Math.abs(q.dx * dz - q.dz * dx);
        if (sin < 0.02 && d > q.half + 1) continue;
        clearance = Math.min(clearance, d - q.half - (half + 2) * Math.sqrt(1 - sin * sin) - 1.7);
      }
      for (const [cx, cz] of crosswalks)
        clearance = Math.min(clearance, Math.hypot(u - cx, v - cz) - 2.1);
      if (v > -480 && v < -460 && (Math.abs(u) < 17 || Math.abs(u + 142) < 16)) clearance = 0;
      const ramp = u > -90 && u < -32 && v > 260 && v < 280 ? 0 : clamp((clearance - 0.6) / 2.5);
      return { t, h, ramp, clearance };
    });
    for (let i = 1; i <= count; i++) {
      const a = samples[i - 1],
        b = samples[i];
      band(lane, a.t, b.t, -half, half, a.h, b.h);
      if (!path && s.half >= 3 && i % 6 < 2 && a.clearance > 5 && b.clearance > 5)
        band(paint, a.t, b.t, -0.075, 0.075, a.h + 0.012, b.h + 0.012);
      for (const side of [-1, 1]) {
        const edge = half * side,
          end = (half + (path ? 0 : 2)) * side;
        const ha = a.h + 0.15 * a.ramp,
          hb = b.h + 0.15 * b.ramp;
        if (!path) {
          const inner = (half + 0.18) * side;
          const drop = (t: number) => {
            const u = x + dx * t + dz * end,
              v = z + dz * t - dx * end;
            return v > -477 && v < -472 && Math.abs(u) < 17 ? elevation(u, v) + 0.095 : null;
          };
          const da = (drop(a.t) ?? ha) - ha,
            db = (drop(b.t) ?? hb) - hb;
          if (side > 0) band(walk, a.t, b.t, inner, end, ha, hb, da, db);
          else band(walk, a.t, b.t, end, inner, ha + da, hb + db, -da, -db);
          band(curb, a.t, b.t, Math.min(edge, inner), Math.max(edge, inner), ha, hb);
          band(curb, a.t, b.t, edge, edge, ha, hb, a.h - ha, b.h - hb);
        }
        // Retaining face continues down to the local verge, including hillside cuts.
        const bottom = (t: number, h: number) =>
          Math.min(h - 0.12, elevation(x + dx * t + dz * end, z + dz * t - dx * end) - 0.16);
        const h0 = path ? a.h : ha,
          h1 = path ? b.h : hb;
        band(walk, a.t, b.t, end, end, h0, h1, bottom(a.t, h0) - h0, bottom(b.t, h1) - h1);
      }
    }
    // Round joins at the surveyed polyline nodes without extending across bridges.
    for (const t of [0, len]) {
      const u = x + dx * t,
        v = z + dz * t;
      if (!nearby(u, v).some((q) => q !== s && q.path === path && distance(q, u, v) < 0.15))
        continue;
      // Only fill the uncovered outside wedge of a bend. A whole horizontal
      // disc would create a raised bump on the downhill straight.
      const h = sectionHeight(s, t) - 0.004;
      const i = lane.p.length / 3;
      lane.p.push(u, h, v);
      for (let j = 0; j <= 24; j++) {
        const a = (j * Math.PI) / 12;
        lane.p.push(u + half * Math.cos(a), h, v - half * Math.sin(a));
        if (j) {
          const m = a - Math.PI / 24;
          const rx = Math.cos(m),
            rz = -Math.sin(m);
          const covered = nearby(u, v).some((q) => {
            const f = projection(q, u, v);
            if (distance(q, u, v) > 0.1 || q.path !== path) return false;
            const dot = rx * q.dx + rz * q.dz;
            return (
              (f < 0.1 && dot > 0) || (f > q.len - 0.1 && dot < 0) || (f > 0.1 && f < q.len - 0.1)
            );
          });
          if (covered) continue;
          lane.indices.push(i, i + j, i + j + 1);
          // Continue the lowered footway around the outside of the turn.
          if (path) continue;
          const k = walk.p.length / 3;
          for (const angle of [a - Math.PI / 12, a]) {
            for (const radius of [half, half + 2]) {
              walk.p.push(u + radius * Math.cos(angle), h, v - radius * Math.sin(angle));
            }
          }
          walk.indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
        }
      }
    }
  }
  for (const [name, b] of batches) {
    if (!b.p.length) continue;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3));
    g.setIndex(b.indices);
    g.computeVertexNormals();
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({ name: b.color, color: "#" + b.color, side: T.DoubleSide }),
    );
    m.name = name;
    m.receiveShadow = true;
    m.userData.visualProxy = b.paint;
    model.add(m);
  }
}
