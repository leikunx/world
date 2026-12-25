import type { Point } from "./places";

// Shared by the compact collision model and the optional south-gate detail.
export const stairPalmZ = [193,183,172];
export const stairPalmOffset = 19.5;
// XQFG-0 and z19 forecourt, estimated V4 local metres.
export const libraryBeds = [-1,1].flatMap(side => [50.4,55,59.6].map(z=>({x:side*8,z})));
export const beds = [
  [339, 14, 8.6],
  [323, 12, 11.3],
  [298, 15, 13.5],
  [271, 22, 15],
  [215, 22, 16],
].flatMap(([z, length, offset]) =>
  [-1, 1].map((side) => ({ x: -50 + Math.min(z - 301, 0) * 0.14 + side * offset, z, length })),
);
export const benches = [-1, 1].map((side) => ({ x: -50 + side * 5, z: 343, side }));
export function fixture(x: number, z: number, pool?: Point) {
  if (z>135 && z<153 && Math.abs(x+67)<14) {
    const s=Math.sin(.075), c=Math.cos(.075), dx=x+67+50*s, dz=z-89;
    const u=dx*c-dz*s, v=dx*s+dz*c;
    if(libraryBeds.some(b=>Math.abs(u-b.x)<1.46 && Math.abs(v-b.z)<1.6)) return true;
  }
  if (pool && (x - pool.x) ** 2 + (z - pool.z) ** 2 < 10.9 ** 2) return true;
  if (z >= 171 && z <= 194 && Math.abs(Math.abs(x+67)-stairPalmOffset)<.6)
    return stairPalmZ.some(row=>Math.hypot(Math.abs(x+67)-stairPalmOffset,z-row)<.56);
  if (z < 201 || z > 348 || x < -85 || x > -25) return false;
  return (
    beds.some((b) => Math.abs(z - b.z) < b.length / 2 + 0.28 && Math.abs(x - b.x) < 1.32) ||
    benches.some((b) => Math.abs(z - b.z) < 1.25 && Math.abs(x - b.x) < 0.64)
  );
}
