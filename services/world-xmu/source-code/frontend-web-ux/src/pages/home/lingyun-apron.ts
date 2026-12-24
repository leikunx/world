// The long side of OSM 560033621. The masonry, benches and paving
// all use this frame. Local +u follows the building toward the hill.
export const lingyunApron = { x: -335.4, z: -332.3, yaw: Math.atan2(-9.7, 49.5) };
const { x, z, yaw } = lingyunApron;
const co = Math.cos(yaw),
  si = Math.sin(yaw);
export function apronPoint(u: number, v: number): [number, number] {
  return [x + u * co + v * si, z - u * si + v * co];
}

export const apronOutline = [
  apronPoint(16, 0),
  apronPoint(16, 7.2),
  apronPoint(21.6, 11.25),
  apronPoint(40, 11.25),
  apronPoint(50.8, 10.4),
  apronPoint(53.2, 9.23),
  apronPoint(53.2, 0),
];
export function byLingyunApron(east: number, south: number) {
  if (east < -332 || east > -270 || south < -340 || south > -291) return false;
  const dx = east - x,
    dz = south - z;
  const u = dx * co - dz * si,
    v = dx * si + dz * co;
  return u > 11 && u < 61 && v > -2 && v < 18.5;
}

// Keep the photographed court close to the existing doorway elevation.
// A slight crossfall drains toward the low kerb. Blend back to the hill
// beyond the fence and leave the stair on the north side untouched.
export function levelLingyunApron(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const { step } = grid;
  for (let j = Math.floor((-340 - grid.z) / step); j <= Math.ceil((-289 - grid.z) / step); j++) {
    const dz = grid.z + j * step - z;
    for (let i = Math.floor((-332 - grid.x) / step); i <= Math.ceil((-270 - grid.x) / step); i++) {
      const dx = grid.x + i * step - x;
      const u = dx * co - dz * si,
        v = dx * si + dz * co;
      const blend = Math.min(1, (u - 9) / 10, (62 - u) / 6, (v + 6) / 5, (22 - v) / 7);
      if (blend <= 0) continue;
      const k = j * (grid.cols + 1) + i;
      const floor = 27.31 + (u - 26) * 0.012 - v * 0.011;
      heights[k] = heights[k]! + (floor - heights[k]!) * blend;
    }
  }
}
