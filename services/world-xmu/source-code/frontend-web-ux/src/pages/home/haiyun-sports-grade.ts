import { sportsLocal } from "./sports-coordinates";
export { sportsAxis, sportsPoint, sportsLocal } from "./sports-coordinates";

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

// Existing grid values are about 15–21 m within the ball field and
// 13–16 m at the track. Interpolate three estimated playing terraces,
// retaining the road centrelines and the bank at the parking lot.
export function levelHaiyunSports(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const stride = grid.cols + 1;
  for (
    let j = Math.floor((-830 - grid.z) / grid.step);
    j <= Math.ceil((-503 - grid.z) / grid.step);
    j++
  ) {
    const z = grid.z + j * grid.step;
    for (
      let i = Math.floor((1119 - grid.x) / grid.step);
      i <= Math.ceil((1436 - grid.x) / grid.step);
      i++
    ) {
      const [u, v] = sportsLocal(grid.x + i * grid.step, z);
      if (u <= 4.35 || u >= 79.08 || v <= -5 || v >= 330) continue;
      const weight =
        smooth((u - 4.35) / 1.78) *
        smooth((79.08 - u) / 1.78) *
        smooth((v + 5) / 11) *
        smooth((330 - v) / 12);
      const y = 17.45 - 1.78 * smooth((v - 85) / 12) - 1.41 * smooth((v - 179) / 16);
      const k = j * stride + i;
      heights[k] = heights[k]! + (y - heights[k]!) * weight;
    }
  }
}
