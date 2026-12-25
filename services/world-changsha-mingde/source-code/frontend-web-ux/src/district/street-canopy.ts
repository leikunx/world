import { gateZ } from "../box-junction";
import { seeded } from "../site";
import type { Belt } from "./tree-belts";
import type { Block } from "./plan";

// Crown diameter relative to overall tree height. Slender crowns in the
// dark cut between housing blocks and spreading crowns along the avenue.
const crownWidth: Record<Belt, number> = {
  F1: 0.418,
  F2: 0.435,
  F3: 0.55,
  F5: 1.29,
  F6: 1.32,
  F7: 1.246,
  F8: 1.138,
  F9: 1.06,
  F10: 0.55,
};

// Trace the approaches into the next block beyond the pond. The
// outer neighbourhood keeps its low-detail vegetation.
export function alongAvenue(x: number, z: number) {
  return (
    (x > 159 && x < 325 && z > -160 && z < 24) ||
    (x > 120 && x < 200 && z > -234 && z < -150) ||
    (x >= 325 && x < 437 && z > -61 && z < 12) ||
    (x > -225 && x < -84 && z > -157 && z < 80)
  );
}

// Project onto the nearest facade segment. Keep even the outer corners of
// the folded leaf sprays on the street side of that wall.
function nearestWall(x: number, z: number, extent: number, buildings: Block[]) {
  let distance = extent;
  let nx = 0,
    nz = 0;
  for (const b of buildings) {
    const dx = x - b.x,
      dz = z - b.z;
    // Squared conservative bounds for the footprint and the tree.
    if (dx * dx + dz * dz > (b.w * b.w + b.d * b.d) / 2 + 2 * extent * extent) continue;
    for (let i = 0; i < b.ring.length; i++) {
      const [a, c] = b.ring[i]!,
        [e, f] = b.ring[(i + 1) % b.ring.length]!;
      const u = e - a,
        v = f - c;
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - c) * v) / (u * u + v * v || 1)));
      const rx = x - a - u * t,
        rz = z - c - v * t;
      const len = Math.hypot(rx, rz);
      if (len >= distance || !len) continue;
      nx = rx / len;
      nz = rz / len;
      distance = len;
    }
  }
  return { nx, nz, distance };
}

// Build all four outer sprays before selecting the quality tier. Removing
// alternate details must never reseed the next branch or move its tip.
export function streetCrown(
  x: number,
  z: number,
  h: number,
  group: Belt | undefined,
  buildings: Block[],
) {
  const rnd = seeded(Math.round((x + 985) * 168 + z * 54));
  const roll = rnd() * Math.PI;
  const shuxiang = x > 159 && x < 219 && z > -153 && z < 19;
  // Sunlight reaches the upper limbs through the open east junction.
  const verge = x > 159 && x < 223 && z > gateZ - 40 && z < gateZ + 31;
  const extent = h * (verge ? 1.54 : group ? crownWidth[group] : shuxiang ? 1.21 : 1.036);
  const { nx, nz, distance } = nearestWall(x, z, extent, buildings);
  // Shrink the short, wall-side limbs first, then grow over the pavement.
  const size = Math.min(extent, extent * 0.89 + distance * 0.55);
  const lean = verge ? Math.sign(gateZ - z) * h * 0.27 : 0;
  return Array.from({ length: 7 }, (_, i) => {
    const angle = roll + i * 2.4;
    const reach = i === 6 ? 0 : size * (0.14 + rnd() * 0.07);
    const w = (0.39 + rnd() * 0.13) * size;
    const dx = Math.cos(angle) * reach;
    const dz = Math.sin(angle) * reach + lean * (0.42 + i * 0.126);
    const dy = size * (0.42 + rnd() * 0.096) * (verge ? 0.932 : 1);
    const sprays = Array.from({ length: 4 }, () => (0.64 + rnd() * 0.11) * size);
    // Support of a folded leaf card on the ground, at the steeper
    // inclination. Include its displacement from the tip of the branch.
    const spread = Math.max(...sprays);
    const radius = spread * Math.hypot(0.5, 0.5 * Math.sin(1.09)) + w * 0.215;
    const shift = Math.max(0, radius + 0.16 - distance - nx * dx - nz * dz);
    const cx = x + dx + nx * shift;
    const cz = z + dz + nz * shift;
    const fork = Math.max(2.12, h * (0.32 + 0.043 * i));
    const y = Math.max(fork, 2.15 + spread * 0.47 - dy * 0.5);
    return { angle, cx, cz, y, fork, dy, size, w, sprays };
  });
}
