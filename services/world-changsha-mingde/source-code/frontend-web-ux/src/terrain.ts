import levels from "../../../data/survey/campus-levels.json";

// One-arcsecond terrain estimates do not resolve individual curbs, steps or
// covered galleries. Fit a broad datum to open-ground samples and preserve
// those small, independently modelled surface details in navigation.ts.
export const datum = levels.plane[2]!;
export const incline = { x: levels.plane[0]!, z: levels.plane[1]! };
export function groundHeight(x: number, z: number) {
  return datum + incline.x * x + incline.z * z;
}
export function heightDifference(ax: number, az: number, bx: number, bz: number) {
  const run = Math.hypot(bx - ax, bz - az);
  const rise = groundHeight(bx, bz) - groundHeight(ax, az);
  return { run, rise, grade: run > 0 ? (rise * 100) / run : 0 };
}
