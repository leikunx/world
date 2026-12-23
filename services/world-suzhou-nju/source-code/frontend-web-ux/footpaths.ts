import type { Point } from "./places";

// Lanes on the approach to the library, the west mall and the east campus.
export const footpaths = [
  [-396, 541, -396, 474, 4],
  [-389, 531, -389, 458, 4],
  [-391, 399, -391, 364, 3],
  [-359, 541, -359, 451, 6],
  [-364, 405, -364, 360, 4],
  [-512, 220, -435, 220, 6],
  [-521, 225, -438, 225, 5],
  [-568, 12, -405, 12, 7],
  [-379, -58, -379, -196, 6],
  [-376, 162, -376, 203, 4],
  [-141, 147, -141, 126, 3],
  [-201, 159, -247, 159, 4],
  [141, -264, 163, -225, 3],
  [146, -52, 118, -101, 4],
].map(([x, z, u, v, count]) => {
  const length = Math.hypot(u - x, v - z);
  return { x, z, u, v, count, length, yaw: Math.atan2(u - x, z - v) };
});
export function nearPath(p: Point, range: number) {
  return footpaths.some(
    ({ x, z, u, v }) =>
      p.x >= Math.min(x, u) - range &&
      p.x <= Math.max(x, u) + range &&
      p.z >= Math.min(z, v) - range &&
      p.z <= Math.max(z, v) + range,
  );
}
