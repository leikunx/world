// Adapted from SJTU-Minhang web/app.js, revision 9ae9991.
// Copyright (c) 2026 xiaoxiaowilliamwang and SJTU-Minhang contributors.
// MIT license, see not-code/resources/LICENSE and the in-app credits.
// ENU metres. Source landmark coordinates are intentionally unchanged.
// Partition data per district, omit network/room state and optional light posts.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  { sin, cos, atan2, hypot } = Math,
  dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
export class RoadNetwork {
  constructor(g, flag) {
    this.nodes = g.nodes;
    this.edges = this.nodes.map(() => []);
    let undirected = this.nodes.map(() => []);
    for (let [i, j, f, b] of g.links) {
      if (!((f | b) & flag)) continue;
      let m = dist(this.nodes[i], this.nodes[j]);
      if (f & flag) this.edges[i].push([j, m]);
      if (b & flag) this.edges[j].push([i, m]);
      undirected[i].push(j);
      undirected[j].push(i);
    }
    this.main = [];
    let marked = new Set();
    for (let start in undirected) {
      if (marked.has(+start)) continue;
      let comp = [+start];
      marked.add(+start);
      for (let i of comp)
        for (let j of undirected[i])
          if (!marked.has(j)) {
            marked.add(j);
            comp.push(j);
          }
      if (comp.length > this.main.length) this.main = comp;
    }
  }
  snap(p) {
    let best = Infinity,
      id = -1;
    for (let i of this.main) {
      let l = dist(p, this.nodes[i]);
      if (l < best) {
        best = l;
        id = i;
      }
    }
    return id;
  }
  route(begin, end) {
    const start = this.snap(begin),
      target = this.snap(end);
    if (start < 0 || target < 0) return [];
    const direct = this.path(start, target, new Map());
    if (direct.length) return direct;

    // Opposite lanes have different nodes at a gate. A player just outside
    // the gate can be closer to its exit than to its entrance. Try a nearby
    // departure on the same network, preserving every one-way restriction.
    const alternatives = [];
    for (const id of this.main) {
      if (id === start || !this.edges[id].length) continue;
      const distance = dist(begin, this.nodes[id]);
      if (distance <= 85) alternatives.push({ id, distance });
    }
    alternatives.sort((a, b) => a.distance - b.distance);
    for (const { id } of alternatives) {
      const path = this.path(id, target, new Map());
      if (path.length > 1) return path;
    }
    return [];
  }
  path(s, t, closed = null) {
    let costs = new Float64Array(this.nodes.length).fill(Infinity),
      prev = new Int32Array(this.nodes.length).fill(-1),
      heap = [];
    function push(n) {
      let i = heap.length;
      while (i && heap[(i - 1) >> 1][0] > n[0]) {
        heap[i] = heap[(i - 1) >> 1];
        i = (i - 1) >> 1;
      }
      heap[i] = n;
    }
    function pop() {
      let p = heap[0],
        q = heap.pop();
      if (!heap.length) return p;
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let k = i * 2 + 1;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[k][0] >= q[0]) break;
        heap[i] = heap[k];
        i = k;
      }
      heap[i] = q;
      return p;
    }
    let nearest = s,
      minimum = Infinity;
    costs[s] = 0;
    push([0, s, 0]);
    while (heap.length) {
      let [, i, g] = pop();
      if (i === t) break;
      if (costs[i] < g) continue;
      if (closed) {
        const gap = dist(this.nodes[i], this.nodes[t]);
        if (gap < minimum) {
          nearest = i;
          minimum = gap;
        }
      }
      for (let [j, m] of this.edges[i])
        if (costs[j] > g + m && !closed?.get(i)?.has(j)) {
          costs[j] = g + m;
          prev[j] = i;
          push([g + m + dist(this.nodes[j], this.nodes[t]), j, g + m]);
        }
    }
    // A one-way entry may be unreachable from inside campus. Driving can
    // finish at a nearby reachable junction instead of taking the wrong way.
    if (!isFinite(costs[t])) {
      if (!closed || minimum > 85) return [];
      t = nearest;
    }
    let a = [];
    for (let i = t; i !== -1; i = prev[i]) a.push(this.nodes[i]);
    return a.reverse();
  }
}
