import type { AddSolid } from "./hills";
import gate from "../../../data/survey/north-entrance.json";

// The corner and the square symbol are in P. The low island and
// window band are placeholders. No gate policy or entrance count inferred.
export const entrance = { x: 835.6, z: -16.8, yaw: 0.38 };
export const entranceBlocks = gate;
export const court = { x: 844.2, z: -129.8 };
export const courtSeats = Array.from({ length: 5 }, (_, i) => {
  const a = 0.238 + 0.21 * i;
  return {
    x: court.x - 31.28 * Math.sin(a),
    z: court.z + 28.12 * Math.cos(a),
    yaw: -Math.atan2(28.12 * Math.sin(a), 31.28 * Math.cos(a)),
  };
});
export function northSolids(add: AddSolid) {
  const p = entrance;
  add(p.x, p.z, 6.26, 5, 0.162, 0, p.yaw);
  add(p.x, p.z, 4.36, 3.82, 2.86, 0, p.yaw);
  add(p.x, p.z, 5.67, 4.64, 3.25, 2.77, p.yaw);
}
