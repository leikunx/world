import { terrainHeight } from "./relief";

export const dananFrame = [-745.8, -510, -1.972] as const;
export const hedge = { step: 0.83, y: 0.45, width: 2.63, height: 1.52, roll: 0.06, tilt: 0.21 };
export const flowerBed = { x: 8.46, depths: [2.1, 5.7, 9.3], width: 6.07, depth: 1.52 };

export function gateHedges(side: number) {
  return [
    [side * 12.2, 1.8, 18, side > 0 ? 0 : Math.PI],
    [side * 6.63, -5, 38, Math.PI / 2],
    [side * 6.76, 11.8, 14, -Math.PI / 2],
  ] as const;
}

const [gateX, gateZ, gateYaw] = dananFrame;
const cos = Math.cos(gateYaw),
  sin = Math.sin(gateYaw);
const halfWidth = hedge.width / 2;
const halfHeight = (hedge.height + hedge.width * Math.sin(hedge.roll)) / 2;
const castStep = 0.18;
const hedges = [-1, 1].flatMap((side) =>
  gateHedges(side).map(([x, z, n, yaw]) => ({
    x,
    z,
    length: (n - 1) * hedge.step,
    cos: Math.cos(yaw),
    sin: Math.sin(yaw),
  })),
);

export function nearDananPlanting(x: number, z: number, reach: number) {
  return Math.abs(x - gateX) < 37 + reach && Math.abs(z - gateZ) < 37 + reach;
}

// The rendered foliage uses two crossed, slightly tilted planes per shrub.
// A low camera volume follows the dense leaves. The edge narrows toward
// the top, so a lens above the shrubs still gets the normal walking view.
function plantingGap(x: number, y: number, z: number) {
  const dx = x - gateX,
    dz = z - gateZ;
  const u = dx * cos - dz * sin,
    v = dx * sin + dz * cos;
  const h = y - terrainHeight(x, z);
  const up = Math.max(0, h - hedge.y) / halfHeight;
  let gap = Infinity;
  for (const row of hedges) {
    const du = u - row.x,
      dv = v - row.z;
    const along = du * row.cos - dv * row.sin;
    const across = du * row.sin + dv * row.cos;
    const end = Math.max(-along, along - row.length, 0);
    const width = (across * across + end * end) / (halfWidth * halfWidth);
    gap = Math.min(gap, (Math.sqrt(width + up * up) - 1) * halfHeight);
  }
  // The stone rim and the flowers share the planter's low footprint.
  const side = Math.abs(Math.abs(u) - flowerBed.x) - flowerBed.width / 2;
  for (const depth of flowerBed.depths)
    gap = Math.min(gap, Math.max(side, Math.abs(v - depth) - flowerBed.depth / 2, h - 1.23));
  return gap;
}

export function dananPlantingBlocks(x: number, y: number, z: number, gap: number) {
  return plantingGap(x, y, z) < gap;
}

export function dananPlantingReach(
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  ideal: number,
  gap: number,
  previous: number,
  step: number,
) {
  let clear = 0;
  let reach = ideal;
  let limit = ideal;
  const steps = Math.ceil(ideal / castStep);
  const gapAt = (back: number) => plantingGap(x + dx * back, y + dy * back, z + dz * back);
  // A nearby shrub should not pull in a boom that points away from it.
  const buffer = Math.min(0.75, 0.06 + Math.max(0, -dy) * 3.1, Math.max(0.06, gapAt(0) - gap));
  for (let i = 1; i <= steps; i++) {
    let back = (ideal * i) / steps;
    const space = gapAt(back);
    if (space >= gap) {
      // Ease in before the silhouette comes onto the boom. A hard hit
      // always caps the result, including after a fast drag.
      const t = Math.min(1, (space - gap) / buffer);
      const start = Math.max(0, back - castStep);
      reach = Math.min(reach, start + (ideal - start) * t * t * (3 - 2 * t));
      clear = back;
      continue;
    }
    // Keep the last safe point to within a few millimetres as the view turns.
    for (let j = 0; j < 6; j++) {
      const middle = (clear + back) / 2;
      if (gapAt(middle) < gap) back = middle;
      else clear = middle;
    }
    limit = clear;
    break;
  }
  return Math.min(limit, previous + step, Math.max(reach, previous - step));
}
