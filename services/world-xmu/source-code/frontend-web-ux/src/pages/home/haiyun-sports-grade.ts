import { sportsLocal } from "./sports-coordinates";
export { sportsAxis, sportsPoint, sportsLocal } from "./sports-coordinates";

const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

// The practice opening at v=92.2 and the gap between the blue court
// (v=178.57) and r20294581 (v=180.40) are narrower than a grid diagonal.
// Fit one plane to the site and the two adjoining paths. Equal grid areas
// make the mean an earthwork balance, not an observed absolute elevation.
export function levelHaiyunSports(
  heights: Float32Array,
  grid: { x: number; z: number; step: number; cols: number },
) {
  const stride = grid.cols + 1;
  const cells: [number, number, number][] = [];
  let count = 0,
    sum = 0;
  for (
    let j = Math.floor((-860 - grid.z) / grid.step);
    j <= Math.ceil((-465 - grid.z) / grid.step);
    j++
  ) {
    const z = grid.z + j * grid.step;
    for (
      let i = Math.floor((1090 - grid.x) / grid.step);
      i <= Math.ceil((1470 - grid.x) / grid.step);
      i++
    ) {
      const [u, v] = sportsLocal(grid.x + i * grid.step, z);
      if (u <= -32 || u >= 127 || v <= -19 || v >= 355) continue;
      const k = j * stride + i;
      cells.push([k, u, v]);
      if (u >= -7 && u <= 87 && v >= 0 && v <= 317) {
        count++;
        sum += heights[k]!;
      }
    }
  }
  const plane = Math.round((100 * sum) / count) / 100;
  for (const [k, u, v] of cells) {
    const drive = smooth((v - 36) / 13);
    const tail = smooth((30 - u) / 15);
    const east = 93 + 15 * smooth((170 - v) / 18);
    const west = 1 - drive * 11;
    const bank = 6 + smooth((v - 173) / 60) * 12;
    const weight =
      smooth((u - west + bank) / bank) *
      smooth((east + 19 - u) / 19) *
      smooth((v + 19) / 13) *
      smooth((344 + tail * 11 - v) / (24 - tail * 6));
    heights[k] = heights[k]! + (plane - heights[k]!) * weight;
  }
}
