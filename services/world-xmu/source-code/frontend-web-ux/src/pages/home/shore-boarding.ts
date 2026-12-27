import { edgeDistance, furong, furongIslands, inside, onIsland, span } from "./geography";
import type { Point } from "./game";

const reach = 3;
const inset = 1.2;
const lake = span(furong);
const withinLakeBounds = (x: number, z: number, margin = 0) =>
  Math.abs(x - lake.x) <= lake.w / 2 + margin && Math.abs(z - lake.z) <= lake.d / 2 + margin;

export function isFurongWater(x: number, z: number) {
  return withinLakeBounds(x, z) && inside(furong, x, z) && !onIsland(furong, x, z);
}

export function nearFurong(x: number, z: number) {
  return withinLakeBounds(x, z, reach);
}

const shorelines = [furong, ...furongIslands];
const banks = shorelines.flatMap((ring) => {
  let area = 0;
  for (const [i, [x, z]] of ring.entries()) {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    area += x * nz - z * nx;
  }
  const waterSide = Math.sign(area) * (ring === furong ? 1 : -1);
  return ring.flatMap(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    const dx = nx - x;
    const dz = nz - z;
    const length = Math.hypot(dx, dz);
    if (!length) return [];
    return [{ x, z, ux: dx / length, uz: dz / length, length, waterSide }];
  });
});

export function furongLaunch(from: Point, clear: (x: number, z: number) => boolean) {
  if (isFurongWater(from.x, from.z)) return;
  let closest: Point | undefined;
  let best = reach ** 2;
  for (const bank of banks) {
    // Project to the surveyed bank, then step a short distance into water.
    const along = (from.x - bank.x) * bank.ux + (from.z - bank.z) * bank.uz;
    const t = Math.max(0, Math.min(bank.length, along));
    const x = bank.x + t * bank.ux - bank.uz * inset * bank.waterSide;
    const z = bank.z + t * bank.uz + bank.ux * inset * bank.waterSide;
    const dx = x - from.x;
    const dz = z - from.z;
    const distanceSq = dx * dx + dz * dz;
    if (distanceSq >= best || !isFurongWater(x, z)) continue;
    // At a bend, a neighbouring edge can sit closer than the launch edge.
    if (shorelines.some((ring) => edgeDistance(ring, x, z) < 0.8)) continue;
    // Use the ordinary travel collision and cover the whole step, so the
    // action cannot put a rider through a railing or across a parked car.
    let pass = true;
    const count = Math.ceil(Math.sqrt(distanceSq) / 0.3);
    for (let i = 1; i <= count; i++) {
      if (!clear(from.x + (dx * i) / count, from.z + (dz * i) / count)) {
        pass = false;
        break;
      }
    }
    if (!pass) continue;
    best = distanceSq;
    closest = { x, z };
  }
  return closest;
}
