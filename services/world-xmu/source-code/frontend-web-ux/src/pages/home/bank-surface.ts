export type HeightAt = (x: number, z: number) => number;
export interface BankCut {
  west: number;
  east: number;
  north: number;
  south: number;
  edgeZ: (x: number) => number;
}

// Probe each side of a shared lip, including cuts on an integer row.
export const edgeOffset = 0.0001;

// Mirror the clipped one-metre triangle strip used by bankGeometry.
// Adjacent lip samples change by less than a metre in Z. Sample the
// two sides independently, even when a lip coincides with a grid row.
export function clippedHeight(
  x: number,
  z: number,
  south: boolean,
  sample: HeightAt,
  edgeZ: BankCut["edgeZ"],
  profile: (x: number, z: number, y: number, sample: HeightAt) => number,
) {
  const a = Math.floor(x),
    b = a + 1,
    u = x - a;
  const left = edgeZ(a),
    right = edgeZ(b);
  const trim = south ? Math.max : Math.min;
  const across = (l: number, r: number) => l * (1 - u) + r * u;
  let row = Math.floor(z);
  // Adjacent cuts differ by less than one metre. The slanted lip can
  // extend a pinched cell into the next row on either side.
  if (south && z < across(trim(row, left), trim(row, right))) row--;
  if (!south && z > across(trim(row + 1, left), trim(row + 1, right))) row++;
  const nw = trim(row, left),
    ne = trim(row, right);
  const sw = trim(row + 1, left),
    se = trim(row + 1, right);
  const at = (px: number, pz: number, cut: number) => {
    const v = pz === cut ? pz + (south ? edgeOffset : -edgeOffset) : pz;
    return profile(px, v, sample(px, v), sample);
  };
  const diagonal = across(sw, ne);
  const low = at(a, sw, left),
    high = at(b, ne, right);
  const h = across(low, high);
  if (z < diagonal && sw > nw) return h + ((diagonal - z) / (sw - nw)) * (at(a, nw, left) - low);
  if (z > diagonal && se > ne) return h + ((z - diagonal) / (se - ne)) * (at(b, se, right) - high);
  return h;
}
