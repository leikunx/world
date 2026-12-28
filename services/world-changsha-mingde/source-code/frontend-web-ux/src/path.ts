import { revisedGround } from "./edition";
import { type Point, type Place, places } from "./site";
import { allowed, obstacles, type State } from "./navigation";

// A small, lazy 1 m walking grid for optional guided walks. Every smoothed
// segment is checked again against exactly the same collision rules as WASD.
const size = 401,
  offset = 200,
  count = size * size;
const encode = (x: number, z: number) => (Math.round(z) + offset) * size + Math.round(x) + offset;
const decode = (i: number): Point => [(i % size) - offset, Math.floor(i / size) - offset];
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cells = new Int8Array(count);
function free(x: number, z: number) {
  if (Math.abs(x) > offset || Math.abs(z) > offset) return false;
  const i = encode(x, z);
  if (!cells[i]) cells[i] = allowed(x, z) ? 1 : -1;
  return cells[i] === 1;
}
const steps = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;
export function unobstructed(a: Point, b: Point, rise = 0, foot = 0) {
  // Test against the whole segment. Discrete frame samples can miss the
  // tip of a wall and leave guided walks stuck at some display refresh rates.
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const mx = (a[0] + b[0]) * 0.5,
    mz = (a[1] + b[1]) * 0.5;
  // Express the whole segment in the obstacle's orientation. A world-axis
  // bounding box would close off usable spaces beside a diagonal facade.
  for (const box of obstacles) {
    if (box.lo >= 1.8 + rise + foot || box.hi <= rise) continue;
    const x = box.x - mx,
      z = box.z - mz;
    const u = box.c * x - box.s * z,
      du = box.c * dx - box.s * dz;
    if (Math.abs(u) > box.rx + Math.abs(du) / 2) continue;
    const v = box.s * x + box.c * z,
      dv = box.s * dx + box.c * dz;
    if (Math.abs(v) > box.rz + Math.abs(dv) / 2) continue;
    if (Math.abs(u * dv - v * du) <= box.rx * Math.abs(dv) + box.rz * Math.abs(du)) return false;
  }
  return true;
}
export function clear(a: Point, b: Point) {
  if (!unobstructed(a, b)) return false;
  const n = Math.ceil(dist(a, b) / 0.12);
  for (let i = 0; i <= n; i++)
    if (!allowed(a[0] + (b[0] - a[0]) * (i / (n || 1)), a[1] + (b[1] - a[1]) * (i / (n || 1))))
      return false;
  return true;
}
function snap(v: Point) {
  const x = Math.round(v[0]),
    z = Math.round(v[1]);
  for (const [dx, dz] of [[0, 0] as const, ...steps]) {
    const p: Point = [x + dx, z + dz];
    if (free(...p) && clear(p, v)) return encode(...p);
  }
}
type Entry = { cell: number; cost: number; estimate: number };
class Queue {
  items: Entry[] = [];
  add(entry: Entry) {
    let i = this.items.length;
    this.items.push(entry);
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (this.items[j]!.estimate <= entry.estimate) break;
      this.items[i] = this.items[j]!;
      i = j;
    }
    this.items[i] = entry;
  }
  pop() {
    const first = this.items[0],
      last = this.items.pop();
    if (!last || !this.items.length) return first;
    let i = 0;
    while (i * 2 + 1 < this.items.length) {
      let child = i * 2 + 1;
      if (this.items[child + 1] && this.items[child + 1]!.estimate < this.items[child]!.estimate)
        child++;
      if (this.items[child]!.estimate >= last.estimate) break;
      this.items[i] = this.items[child]!;
      i = child;
    }
    this.items[i] = last;
    return first;
  }
}
export function path(from: Point, to: Point): Point[] | undefined {
  if (clear(from, to)) return [to];
  const start = snap(from),
    end = snap(to);
  if (!start || !end) return;
  const cost = new Float64Array(count).fill(Infinity),
    back = new Int32Array(count);
  cost[start] = 0;
  const queue = new Queue();
  queue.add({ cell: start, cost: 0, estimate: 0 });
  for (let e = queue.pop(); e; e = queue.pop()) {
    const { cell, cost: d } = e;
    if (d > cost[cell]!) continue;
    if (cell === end) {
      const result = [to];
      for (let node = end; node !== start; node = back[node]!) result.push(decode(node));
      result.push(decode(start));
      const points: Point[] = [];
      let at = from,
        i = result.length - 1;
      while (i >= 0) {
        let j = i;
        while (j > 0 && clear(at, result[j - 1]!)) j--;
        if (!clear(at, result[j]!)) return;
        at = result[j]!;
        points.push(at);
        i = j - 1;
      }
      return points;
    }
    const [x, z] = decode(cell);
    for (const [dx, dz] of steps) {
      const u = x + dx,
        v = z + dz;
      if (!free(u, v) || (dx && dz && (!free(u, z) || !free(x, v)))) continue;
      const next = encode(u, v),
        k = d + (dx && dz ? Math.SQRT2 : 1);
      if (k >= cost[next]! || !clear([x, z], [u, v])) continue;
      back[next] = cell;
      cost[next] = k;
      queue.add({ cell: next, cost: k, estimate: k + dist([u, v], to) });
    }
  }
}
// Keep the standard circuit on the planted paths, with deliberate crossings
// under the tower and over the lake. From elsewhere use the nearest open way.
const northWalk: Point[] = [
  [62, -34],
  [62, -50.5],
  [49.6, -50.5],
  [49.6, -66],
];
const trails: Record<string, Point[]> = {
  library: [[116, -45]],
  lake: [
    [146.6, -44],
    [146.6, -99],
  ],
  walk: [
    [110, -101.6],
    [68.8, -101.6],
  ],
  garden: [
    [69, -83],
    [75.7, -73],
    [87, -61],
    [87, -34],
    [60, -34],
    ...(revisedGround ? northWalk : [[60, -53.9] as Point]),
  ],
  track: [...(revisedGround ? [[0, -66] as Point] : []), [0, -53.9], [-53, -53.9]],
  gym: [
    [-59, -9],
    [-53, -4.5],
  ],
  arts: [
    [-6, -6],
    [-6, 31],
    [20, 31],
  ],
  sizhen: [
    [66, 31],
    [76, 26],
    [76, -4],
    [115, -4],
  ],
  gate: [[116, -34]],
};
export function itinerary(st: Pick<State, "x" | "z">, place: Place) {
  const previous = places[(places.indexOf(place) + places.length - 1) % places.length]!;
  const via = Math.hypot(st.x - previous.x, st.z - previous.z) < 7 ? (trails[place.id] ?? []) : [];
  let last: Point = [st.x, st.z];
  const pts: Point[] = [];
  const arrival: Point = [place.x, place.z];
  for (const p of [...via, arrival]) {
    if (!allowed(...p)) continue;
    const segment = path(last, p);
    if (!segment) return path([st.x, st.z], arrival);
    pts.push(...segment);
    last = p;
  }
  return pts;
}
