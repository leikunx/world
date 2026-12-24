import type { Point } from "../geography";
import { clearRoom, type Level } from "./levels";
import { liftDoor } from "./offices";

const distance = ([a, b]: Point, [x, z]: Point) => Math.hypot(a - x, b - z);
export const threshold: Point = [0, -1.15];
// Visibility graph of expanded furniture corners. Routes are computed only
// for a deliberate tap. Actual steps still use the same colliders as walking.
export function aisle(level: Level, start: Point, end: Point) {
  function visible(a: Point, b: Point, departing = false) {
    if (!clearRoom(level, ...b)) return false;
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    // A sampled line can miss a chair corner between samples. Project the
    // segment and each expanded footprint onto X, Z and the segment normal.
    // Reserve space for the walker's final 5 cm of approach to a waypoint.
    for (const [x, z, w, d] of level.blocks) {
      const clearance = Math.max(Math.abs(a[0] - x) - w / 2, Math.abs(a[1] - z) - d / 2);
      const pad = departing ? Math.min(0.36, clearance) : 0.36;
      const u = w / 2 + pad,
        v = d / 2 + pad;
      if (
        Math.max(a[0], b[0]) <= x - u ||
        Math.min(a[0], b[0]) >= x + u ||
        Math.max(a[1], b[1]) <= z - v ||
        Math.min(a[1], b[1]) >= z + v
      )
        continue;
      if (Math.abs((x - a[0]) * dz - (z - a[1]) * dx) < u * Math.abs(dz) + v * Math.abs(dx))
        return false;
    }
    return true;
  }
  if (visible(start, end, true)) return [end];
  const nodes: Point[] = [
    start,
    end,
    threshold,
    liftDoor,
    [0, -6.56],
    [0, -8.94],
    [-2, -8.91],
    [2, -8.91],
  ];
  for (const [u, v, w, d] of level.blocks)
    for (const s of [-1, 1])
      for (const k of [-1, 1]) {
        const x = u + s * (w / 2 + 0.53),
          z = v + k * (d / 2 + 0.53);
        if (clearRoom(level, x, z)) nodes.push([x, z]);
      }
  const costs = nodes.map(() => Infinity),
    prev = nodes.map(() => -1),
    closed = new Set<number>();
  costs[0] = 0;
  for (;;) {
    let next = -1,
      best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (closed.has(i)) continue;
      const score = costs[i]! + distance(nodes[i]!, end);
      if (score < best) {
        next = i;
        best = score;
      }
    }
    if (next < 0) return [];
    if (next === 1) break;
    closed.add(next);
    const a = nodes[next]!;
    for (let i = 1; i < nodes.length; i++) {
      if (closed.has(i)) continue;
      const b = nodes[i]!,
        cost = costs[next]! + distance(a, b);
      if (cost >= costs[i]! || !visible(a, b, next === 0)) continue;
      costs[i] = cost;
      prev[i] = next;
    }
  }
  const path: Point[] = [];
  for (let i = 1; i > 0; i = prev[i]!) path.unshift(nodes[i]!);
  return path;
}
