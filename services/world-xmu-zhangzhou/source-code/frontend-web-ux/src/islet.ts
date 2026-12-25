import survey from "../../../data/survey/qixia-islet.json";
import type { AddSolid } from "./hills";
import { local, toLocal } from "./survey";

// M places the landing on the promenade opposite Yulan. J05-14
// resolves the two right angles that are missing on the flat map.
export const islet = survey;
export const steps = survey.walk.map((v) => ({
  ...local(survey, v[0]!, v[1]!),
  yaw: survey.yaw,
  w: v[2]!,
  d: v[3]!,
}));
// Access nodes lie on the centreline through the two elbows. Even
// the coarsest navigation grid must route over the actual planks.
const [first, turn, last] = survey.walk as [number[], number[], number[]];
export const islandApproach = [
  local(islet, first[0]!, first[1]! - first[3]! / 2 - 0.86),
  local(islet, first[0]!, turn[1]!),
  local(islet, last[0]!, turn[1]!),
  local(islet, last[0]!, last[1]! + last[3]! / 2 + 1.77),
];
export function isletLevel(x: number, z: number) {
  if (Math.abs(x - survey.x) > 16 || Math.abs(z - survey.z) > 17) return;
  const p = toLocal(survey, { x, z });
  if ((p.x / survey.rx) ** 2 + (p.z / survey.rz) ** 2 <= 1) return survey.level;
  for (const a of survey.walk) {
    if (Math.abs(p.x - a[0]!) <= a[2]! / 2 + 1e-7 && Math.abs(p.z - a[1]!) <= a[3]! / 2 + 1e-7)
      return survey.level + 0.006;
  }
}
export function isletSolids(add: AddSolid) {
  for (const v of survey.blocks) {
    const p = local(survey, v[0]!, v[1]!);
    add(p.x, p.z, v[2]!, v[3]!, v[5]!, 0, survey.yaw + v[4]!);
  }
}
