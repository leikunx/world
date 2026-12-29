import { diningLocal, diningRoad } from "./haiyun-dining-plan";
// Siming b390034. Roofs visible in the aerial reference run slightly north
// of east. The reading room occupies the rounded end of the west wing.
export const teachingSite = [1117, -304, Math.PI / 26] as const;
// Offset of the passage between the drums, measured from the classroom stair axis.
export const archAxis = 9.3;
export const archStart = 18;
export const branch = { x: 1084, z: -282 };
export const referenceBranch = { x: 884, z: -115 };
export const teachingAliases = [
  "海韵学生公寓分馆",
  "原信息工程分馆",
  "曾厝垵教学楼",
  "曾厝垵学生公寓分馆",
  "海韵学生公寓教学楼",
];
const [x, z, a] = teachingSite,
  c = Math.cos(a),
  s = Math.sin(a);
export function teachingPoint(u: number, v: number) {
  return { x: x + u * c + v * s, z: z - u * s + v * c };
}
// The forecourt is a fork. The library is west of the drums. The
// through-arch on the right goes to the teaching stairs.
export const teachingCourt = teachingPoint(1.85, 19.5);
export function nearTeaching(x0: number, z0: number) {
  if (Math.abs(x0 - 1067) < 24 && Math.abs(z0 + 355) < 20) return true;
  if (x0 > 1238 && x0 < 1339 && z0 < -430 && z0 > -544) {
    const [across, out] = diningLocal(x0, z0);
    if (
      (Math.abs(across) < 21 && Math.abs(out) < 15) ||
      (Math.abs(across) < 10 && out > 12 && out < diningRoad) ||
      (x0 > 1250 && x0 < 1307.8 && Math.abs(out - diningRoad) < 5.4) ||
      (x0 >= 1307.8 && Math.abs(z0 + 512.1 + ((x0 - 1307.8) * 28) / 33.2) < 6.4)
    )
      return true;
  }
  if (x0 < 1056 || x0 > 1173 || z0 < -326 || z0 > -259) return false;
  const u = (x0 - x) * c - (z0 - z) * s,
    v = (x0 - x) * s + (z0 - z) * c;
  return (
    (u > -51 && u < 50 && v > -18 && v < 17) ||
    Math.hypot(x0 - branch.x, z0 - branch.z) < 16 ||
    (Math.abs(u) < 12 && v < 39 && v >= 17)
  );
}
