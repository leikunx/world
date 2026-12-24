import { distance, type Point, type Ground } from "./places";

// Offline flood-fill keeps the component connected to the south gate. One
// bit per metre includes space for turns and rejects jumps larger than a step.
const width = 1536,
  height = 1344;
const index = (x: number, z: number) =>
  (Math.round(z) + height / 2) * width + Math.round(x) + width / 2;
const point = (id: number) => ({
  x: (id % width) - width / 2,
  z: Math.floor(id / width) - height / 2,
});
const offsets = [-1, 1, -width, width, -width - 1, -width + 1, width - 1, width + 1];

export async function plan(
  start: Point,
  goal: Point,
  roads: Uint8Array,
  ground: Ground,
  stillCurrent: () => boolean,
) {
  if (roads.length !== (width * height) / 8) throw Error("Unexpected path dimensions");
  const open = (id: number) => !!(roads[id >> 3] & (1 << (id & 7)));
  const end = index(goal.x, goal.z);
  if (!stillCurrent() || !open(end)) return [];
  const clear = (a: Point, b: Point, approach = false) => {
    const n = Math.max(1, Math.ceil(distance(a, b) * 4));
    let prev = approach ? ground(a.x, a.z) : 0;
    if (prev == null) return false;
    for (let i = 1; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n,
        z = a.z + ((b.z - a.z) * i) / n;
      if (approach) {
        const next = ground(x, z);
        if (next == null || Math.abs(prev - next) > 0.73) return false;
        prev = next;
      } else if (!open(index(x, z))) return false;
    }
    return true;
  };
  // A saved position may be closer to a wall than the guide normally allows.
  // Only this first short leg needs the current district's precise heights.
  let first = index(start.x, start.z);
  const onGraph = open(first);
  if (!onGraph) {
    let best = Infinity;
    for (let x = -9; x <= 9; x++)
      for (let z = -9; z <= 9; z++) {
        const id = index(start.x + x, start.z + z);
        if (!open(id)) continue;
        const p = point(id),
          d = distance(start, p);
        if (d < best && clear(start, p, true)) {
          best = d;
          first = id;
        }
      }
    if (!Number.isFinite(best)) return [];
  }
  if (clear(start, goal)) return [goal];

  // A* with integer metre costs. Keep only a direction per predecessor, and
  // yield during long cross-campus searches so a second selection can cancel.
  type Node = { id: number; g: number; f: number };
  const costs = new Uint16Array(width * height);
  const parents = new Uint8Array(width * height);
  const heap: Node[] = [];
  function push(id: number, g: number) {
    costs[id] = g;
    const dx = Math.abs((id % width) - (end % width)),
      dz = Math.abs(Math.floor(id / width) - Math.floor(end / width));
    const f = g + 1.15 * (10 * Math.max(dx, dz) + 4 * Math.min(dx, dz));
    let i = heap.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up].f <= f) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = { id, g, f };
  }
  function pop() {
    const best = heap[0],
      last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let j = i * 2 + 1;
        if (j + 1 < heap.length && heap[j + 1].f < heap[j].f) j++;
        if (heap[j].f >= last.f) break;
        heap[i] = heap[j];
        i = j;
      }
      heap[i] = last;
    }
    return best;
  }
  push(first, 1);
  let until = performance.now() + 7;
  for (let n = 0; heap.length; n++) {
    if (n % 512 === 0 && performance.now() > until) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (!stillCurrent()) return [];
      until = performance.now() + 7;
    }
    const { id, g } = pop();
    if (costs[id] !== g) continue;
    if (id === end) {
      const raw: Point[] = [goal];
      for (let at = end; at !== first; at -= offsets[parents[at]]) raw.push(point(at));
      raw.push(onGraph ? start : point(first));
      raw.reverse();
      const route: Point[] = onGraph ? [] : [raw[0]];
      for (let i = 0; i < raw.length - 1; ) {
        let j = Math.min(raw.length - 1, i + 120);
        while (j > i + 1 && !clear(raw[i], raw[j])) j = i + Math.floor((j - i) / 2);
        route.push(raw[j]);
        i = j;
      }
      return route;
    }
    for (let d = 0; d < offsets.length; d++) {
      const next = id + offsets[d],
        cost = g + (d < 4 ? 10 : 14);
      if (!open(next) || (costs[next] && costs[next] <= cost)) continue;
      if (d >= 4 && (!open(id + offsets[d % 2]) || !open(id + offsets[2 + ((d - 4) >> 1)])))
        continue;
      parents[next] = d;
      push(next, cost);
    }
  }
  return [];
}
