import type { Bus } from "./transit-fleet";
import type { Lane } from "./transit-path";

// In these parts of the game road network two full coaches can clear
// each other at wheel height while their front mirrors still cross.
// The circles delimit the approaches, not collision or road geometry.
const narrowRoads = [
  [-911, -585, 33], // Danan, alongside the parked bus
  [-1158, -547, 14], // West Village
  [1254, -61, 25], // between Qiantian and the student apartments
  [-1597, -812, 39], // beyond the two Fengchaoshan stops
  [-1409, 62, 23], // detour
  [-1389, 12, 11], // merge before the detour
] as const;

type Passage = { section: number; entry: number; exit: number; x: number; z: number };
const cache = new WeakMap<Lane, Passage[]>();

// Intersect each segment with the circle, then join successive pieces.
// A single service can pass through the same section in both directions.
function passages(track: Lane) {
  const cached = cache.get(track);
  if (cached) return cached;
  const result: Passage[] = [];
  for (const [section, [x, z, radius]] of narrowRoads.entries()) {
    for (let i = 1; i < track.points.length; i++) {
      const a = track.points[i - 1]!,
        b = track.points[i]!;
      const length = b.s - a.s;
      const dx = (b.x - a.x) / length,
        dz = (b.z - a.z) / length;
      const along = (x - a.x) * dx + (z - a.z) * dz;
      const across = (x - a.x) * dz - (z - a.z) * dx;
      if (Math.abs(across) >= radius) continue;
      const half = Math.sqrt(radius * radius - across * across);
      if (along + half <= 0 || along - half >= length) continue;
      const entry = Math.max(a.s, a.s + along - half);
      const exit = Math.min(b.s, a.s + along + half);
      const last = result.at(-1);
      if (last?.section === section && last.exit >= entry - 0.01) last.exit = exit;
      else
        result.push({
          section,
          entry,
          exit,
          x: a.x + (entry - a.s) * dx,
          z: a.z + (entry - a.s) * dz,
        });
    }
  }
  cache.set(track, result);
  return result;
}

// Coaches on the same approach keep using ordinary following distances.
// From another approach, let a coach already inside finish its turn.
// When both are waiting at the entry, admit the earlier arrival. A
// steady stream of lower-numbered coaches must not keep cutting in.
export function passingLimit(bus: Bus, fleet: readonly Bus[]) {
  let limit = Infinity;
  for (const way of passages(bus.track)) {
    const distance = way.entry - bus.s;
    if (distance < 0 || distance > 44 || distance >= limit) continue;
    for (const other of fleet) {
      if (other === bus || other.away) continue;
      for (const lane of passages(other.track)) {
        if (lane.section !== way.section || other.s >= lane.exit) continue;
        if (Math.abs(way.x - lane.x) < 1 && Math.abs(way.z - lane.z) < 1) continue;
        const remaining = lane.entry - other.s;
        const lead = distance === 0 ? (other.queued ?? 0) - (bus.queued ?? 0) : 0;
        if (
          remaining < distance ||
          (remaining === distance && (lead > 0 || (!lead && other.index < bus.index)))
        )
          limit = distance;
      }
      if (limit === distance) break;
    }
  }
  return limit;
}
