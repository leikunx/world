import type { Campus } from "./campus";
import { brick, granite, sill } from "./living-palette";
import { walks } from "./walk-surfaces";

const high = 8.66;
const run = 0.398;
const count = 20;
export const qinyeFlight = {
  high,
  depth: 16.93,
  width: 3.75,
  run,
  rise: 0.195,
  count,
  top: 4.05,
  parapet: 18.72,
  foot: high + (count - 1) * run + 0.205,
};
const platform = { left: 4.55, right: 8.54, back: 16.23, front: 19.43, top: 4.06 };
const rail = "#514c44";

// Retain the source transforms used by the existing Blender batches and
// their terrain bindings. The live landing uses those treads unchanged.
export function recordQinyeFlight(c: Campus) {
  c.box(7.1, 2.02, 16.71, 2.86, 4.04, 4.36, brick);
  const { high, depth, width, run, rise, count, top, parapet } = qinyeFlight;
  for (let i = 0; i < count; i++) {
    const x = high + i * run;
    const h = top - i * rise;
    c.box(x, h / 2, depth, 0.41, h, width, granite);
    c.box(x, (h + 0.74) / 2, parapet, 0.41, h + 0.74, 0.38, brick);
    c.box(x, h + 0.74, parapet, 0.41, 0.117, 0.42, sill);
  }
}

function platformRail(c: Campus, x: number, z: number, w: number, d: number) {
  const y = platform.top;
  const length = Math.max(w, d);
  const count = Math.ceil(length / 0.42);
  for (let i = 0; i <= count; i++) {
    const t = i / count - 0.5;
    c.box(x + t * (w > d ? w : 0), y + 0.49, z + t * (w > d ? 0 : d), 0.054, 0.86, 0.054, rail);
  }
  c.box(x, y + 0.071, z, w, 0.142, d, granite);
  c.box(x, y + 0.89, z, w, 0.08, d, rail);
  walks(c).wall(c, x, z, w, d, c.base! + y, c.base! + y + 0.93);
}

function upperBoundary(c: Campus) {
  const { left, right, back, top } = platform;
  const z = back - 0.035;
  const door = 6.86;
  const half = 0.82;
  for (const [a, b] of [
    [left, door - half],
    [door + half, right],
  ] as const) {
    c.box((a + b) / 2, top + 1.21, z - 0.105, b - a, 2.42, 0.22, brick);
  }
  c.box(door, top + 1.15, z - 0.065, half * 2, 2.3, 0.14, "#343b37");
  for (const x of [door - half, door, door + half]) {
    c.box(x, top + 1.17, z + 0.021, 0.065, 2.34, 0.079, rail);
  }
  for (const y of [0.039, 1.06, 2.34]) c.box(door, top + y, z + 0.025, half * 2, 0.079, 0.1, rail);
  for (const side of [-1, 1]) {
    c.box(door + 0.093 * side, top + 1.04, z + 0.088, 0.026, 0.22, 0.062, "#ada291");
  }
  c.sign(
    "上层未开放 · 沿外梯返回",
    door,
    top + 1.78,
    z + 0.032,
    1.38,
    0.178,
    "#d7d1be",
    "#44473f",
    0,
    "qinye-landing-exit",
  );
  walks(c).wall(c, (left + right) / 2, z, right - left, 0.17, c.base! + top, c.base! + top + 2.42);
}

export function qinyeLanding(c: Campus) {
  const { left, right, back, front, top } = platform;
  const x = (left + right) / 2;
  const z = (back + front) / 2;
  const width = right - left;
  const depth = front - back;
  // The stone slab continues from the existing brick plinth and presents a
  // level cross-turn between the door plane, lookout and descending flight.
  c.box(x, top - 0.17, z, width, 0.34, depth, granite);
  walks(c).landing(c, x, z, width, depth, c.base! + top, 0, true);
  upperBoundary(c);
  platformRail(c, x, front - 0.057, width - 0.07, 0.11);
  platformRail(c, left + 0.057, z, 0.11, depth - 0.07);
  // Connect the outer edge to the brick flight wall. The centre of the
  // full-width top tread stays open to the stair below.
  platformRail(c, right - 0.057, (front + 18.56) / 2, 0.11, front - 18.56);
}

export function qinyeFlightGuards(c: Campus) {
  const { high, depth, width, run, rise, count, top, parapet } = qinyeFlight;
  const walksAt = walks(c);
  const inner = depth - width / 2;
  const base = c.base!;
  const drop = (count - 1) * rise;
  const length = (count - 1) * run;
  // Retain the stepped brick outer rail. Add a slim inner handrail where
  // the flight separates from the building, instead of another solid wall.
  const slope = -Math.atan2(drop, length);
  c.box(
    high + length / 2,
    top + 0.85 - drop / 2,
    inner,
    Math.hypot(drop, length),
    0.064,
    0.062,
    rail,
    0,
    slope,
  );
  for (let i = 0; i < count; i++) {
    const x = high + i * run;
    const h = top - i * rise;
    if (i % 3 === 0 || i === count - 1) c.box(x, h + 0.438, inner, 0.047, 0.876, 0.047, rail);
    walksAt.wall(c, x, inner, run + 0.012, 0.056, base + h - rise, base + h + 0.885);
    walksAt.wall(c, x, parapet, run + 0.012, 0.42, base - 0.08, base + h + 0.799);
  }
}
