import { furongHouses } from "./furong-plan";

// Bring the western end of No. 3 back onto its garden apron. The former
// sloping grid exposed about two metres of red substructure in front of
// the stone plinth. The datum is interpolated at the existing hall centre.
// Leave the far path, tree line and adjoining shop plots on survey grade.
export function levelFurongGarden(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const [x, z, a] = furongHouses[2];
  const c = Math.cos(a),
    s = Math.sin(a);
  const gx = (x - grid.x) / grid.step,
    gz = (z - grid.z) / grid.step;
  const ix = Math.floor(gx),
    iz = Math.floor(gz),
    stride = grid.cols + 1;
  const i = ix + iz * stride,
    u = gx - ix,
    v = gz - iz;
  const deck =
    u + v <= 1
      ? heights[i]! * (1 - u - v) + heights[i + 1]! * u + heights[i + stride]! * v
      : heights[i + stride + 1]! * (u + v - 1) +
        heights[i + 1]! * (1 - v) +
        heights[i + stride]! * (1 - u);
  for (let j = iz - 11; j <= iz + 4; j++)
    for (let k = ix - 17; k <= ix; k++) {
      const dx = grid.x + grid.step * k - x,
        dz = grid.z + grid.step * j - z;
      const along = c * dx - s * dz,
        depth = s * dx + c * dz;
      // Preserve both verges of OSM 301006861, including the triangle
      // strip where the path approaches the corner of the plinth.
      const setback = 8.6 + 0.526 * (along + 57.3) - depth;
      const t = Math.min(
        1,
        (along + 56.1) / 5.5,
        (-along - 43.5) / 4,
        (depth + 6) / 7,
        (setback - 4.15) / 5,
      );
      if (t <= 0) continue;
      const index = k + j * stride;
      const target = deck - 0.023 * Math.max(0, depth - 1) - 0.04;
      heights[index] =
        heights[index]! + Math.max(0, target - heights[index]!) * t * t * (3 - 2 * t);
    }
}
