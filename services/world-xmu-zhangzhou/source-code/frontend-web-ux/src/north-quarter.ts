import type { AddSolid } from "./hills";
import square from "../../../data/survey/nanqiang-square.json";
import gate from "../../../data/survey/north-entrance.json";

// The corner and the square symbol are in P. The low island and
// window band are placeholders. No gate policy or entrance count inferred.
export const entrance = { x: 835.6, z: -16.8, yaw: 0.38 };
export const entranceBlocks = gate;
export const court = { x: square.origin[0]!, z: square.origin[1]! };
export const treeWells = square.beds.map(([x, z, r, height], i) => ({
  x: court.x + x!,
  z: court.z + z!,
  r: r!,
  height: height!,
  banyan: i === 0 || i === 4,
}));
export const poleLights = square.lamps.map(([x, z, h]) => ({
  x: court.x + x!,
  z: court.z + z!,
  h: h!,
}));
export const radiusScale = square.ratio;
export const plazaBands = square.bands as [number, number][];
export const courtSeats = Array.from({ length: 5 }, (_, i) => {
  const a = 0.238 + 0.21 * i;
  return {
    x: court.x - 31.28 * Math.sin(a),
    z: court.z + 28.12 * Math.cos(a),
    yaw: -Math.atan2(28.12 * Math.sin(a), 31.28 * Math.cos(a)),
  };
});
export function northSolids(add: AddSolid) {
  // Use overlapping inscribed rectangles instead of a square corner
  // across the gap between adjacent circular wells.
  for (const p of treeWells) {
    for (let j = 0; j < 6; j++) add(p.x, p.z, p.r * 1.985, p.r * 0.315, 0.36, 0, (j * Math.PI) / 6);
  }
  for (const p of poleLights) add(p.x, p.z, 0.252, 0.252, p.h + 0.24);
  const p = entrance;
  add(p.x, p.z, 6.26, 5, 0.162, 0, p.yaw);
  add(p.x, p.z, 4.36, 3.82, 2.86, 0, p.yaw);
  add(p.x, p.z, 5.67, 4.64, 3.25, 2.77, p.yaw);
}
