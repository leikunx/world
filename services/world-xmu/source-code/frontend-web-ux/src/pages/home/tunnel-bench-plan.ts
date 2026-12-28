import { borePoint } from "./mural-space";
import { tunnelYaw } from "./relief";

// This is a bench in the game, just beyond the west portal's first mural.
// Its approach sits outside the bench, on the bore's right shoulder.
export const furongWaterBench = {
  station: 16,
  right: 3.05,
  width: 1.72,
  depth: 0.44,
  seatHeight: 0.46,
};
const bench = furongWaterBench;
const [x, y, z] = borePoint(bench.station, bench.right, 0);
const [approachX, , approachZ] = borePoint(bench.station, 2.38, 0);
const alongBore = Math.cos(tunnelYaw);
const crossBore = Math.sin(tunnelYaw);
export const furongWaterRestSeat = {
  x,
  y,
  z,
  seatY: y + bench.seatHeight,
  yaw: -tunnelYaw,
  approach: { x: approachX, z: approachZ },
};

export function furongWaterRestBlocked(px: number, pz: number, radius = 0.34) {
  const dx = px - x;
  const dz = pz - z;
  const endGap = Math.max(0, Math.abs(dx * alongBore - dz * crossBore) - bench.width / 2);
  const sideGap = Math.max(0, Math.abs(dx * crossBore + dz * alongBore) - bench.depth / 2);
  return endGap * endGap + sideGap * sideGap < radius * radius;
}
