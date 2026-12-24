import { clippedHeight, edgeOffset, type HeightAt, type BankCut } from "./bank-surface";

// The 2025 completion photograph puts the low wall behind the parking
// apron, in front of the planted terraces. Keep bends on whole-metre
// columns so the terrain and the model turn in exactly the same places.
export const lawLip: [number, number][] = [
  [185, 336.35],
  [203, 338.73],
  [215, 341.92],
  [223, 345.46],
  [237, 350.29],
  [248, 354.62],
  [259, 357.08],
];

function edgeZ(x: number) {
  if (x <= lawLip[0]![0]) return lawLip[0]![1];
  for (let i = 1; i < lawLip.length; i++) {
    const [u, v] = lawLip[i]!;
    if (x > u) continue;
    const [a, b] = lawLip[i - 1]!;
    return b + ((x - a) * (v - b)) / (u - a);
  }
  return lawLip.at(-1)![1];
}

export const lawBank: BankCut = { west: 184, east: 260, north: 328, south: 364, edgeZ };

// Extend the upper planting bed and lower apron to the wall. Retain
// both original grades outside the narrow strip. Fade the step out
// before the flanking hedges, which have no tall supporting masonry.
function profile(x: number, z: number, y: number) {
  const gap = z - edgeZ(x);
  const reach = gap > 0 ? 5.75 : 5;
  if (Math.abs(gap) >= reach) return y;
  const along = Math.max(0, Math.min(1, (x - lawLip[0]![0]) / 9, (lawLip.at(-1)![0] - x) / 9));
  const across = Math.min(1, (reach - Math.abs(gap)) / 3.7);
  // The coarse grid undulates between the building pads. Resolve
  // their central dip over the bay, not in every individual panel.
  // These section heights are model estimates from the two shoulders.
  const dip = Math.max(0, 1 - Math.abs(x - 229) / 22);
  const shoulder = gap > 0 ? 18.47 - dip * 1.52 : 21.82 - dip * 1.51;
  return y + (shoulder - y) * along * across;
}

export function lawBankHeight(x: number, z: number, y: number, sample: HeightAt) {
  const dz = z - edgeZ(x);
  if (Number.isInteger(x) && (Number.isInteger(z) || Math.abs(dz) < 2 * edgeOffset))
    return profile(x, z, y);
  return clippedHeight(x, z, dz > 0, sample, edgeZ, profile);
}
