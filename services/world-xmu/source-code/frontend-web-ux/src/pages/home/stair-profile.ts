import type { Support } from "./walk-surfaces";
import { terrainHeight } from "./relief";

// Only the view follows this continuous profile. A foot, a collision probe and
// a saved walk all keep the discrete height() of the actual piece of stone.
// v increases going DOWN the flight, measured from its upper landing.
export function stairCameraHeight({ deck: p, y }: Support, x: number, z: number) {
  if (!p.count) return y;
  const line = stairLine(p, x, z);
  return Math.min(y, p.floor ? line : Math.max(line, terrainHeight(x, z)));
}

// The top of any tread is between this line and at most one rise above
// it. It also bounds an oblique camera ray on a curved or splayed flight.
export function stairLine(p: Support["deck"], x: number, z: number) {
  const dx = x - p.x,
    dz = z - p.z;
  const distance = p.arc
    ? Math.hypot(x - p.arc.x, z - p.arc.z) - p.arc.inner
    : dx * p.s + dz * p.c + p.depth;
  const v = Math.max(0, Math.min(p.depth * 2, distance));
  let course: number;
  if (p.nosings) {
    let i = 0;
    while (i < p.count - 1 && v > p.nosings[i]!) i++;
    const start = i ? p.nosings[i - 1]! : 0;
    course = i + (v - start) / (p.nosings[i]! - start);
  } else {
    const first = p.profile?.first ?? p.run;
    course = v < first ? v / first : 1 + (v - first) / p.run;
  }
  if (p.profile && p.profile.flare > 0) {
    const u = Math.abs(dx * p.c - dz * p.s);
    // The wider lower courses can also be climbed from their exposed sides.
    const side = p.count - (p.half - u) / p.profile.flare;
    course = Math.max(course, side);
  }
  return p.top - p.rise * Math.min(p.count, course);
}
