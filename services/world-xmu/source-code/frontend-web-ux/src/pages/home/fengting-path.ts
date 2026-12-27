import { fengtingWestWalk } from "./courtyard-gates";
import type { Point } from "./game";
import { fengting } from "./residence-lines";

const [street, courtyard] = fengtingWestWalk;
// Aperture beside the closed C144 leaf, measured in the game's wall plan.
export const fengtingWestOpening = {
  x: (street![0] + courtyard![0]) / 2,
  z: (street![1] + courtyard![1]) / 2,
  yaw: fengting.yaw + Math.PI / 2,
  width: 2.22,
};

const cos = Math.cos(fengting.yaw);
const sin = Math.sin(fengting.yaw);

export function throughFengtingWallGap(from: Point, to = from) {
  // The model allows manual walking along this slit between walls. The
  // real passage is unverified, so a guide cannot send players through it.
  const first = (from.x - fengting.x) * sin + (from.z - fengting.z) * cos;
  const last = (to.x - fengting.x) * sin + (to.z - fengting.z) * cos;
  const near = 69.8;
  const far = 74.2;
  if (Math.max(first, last) < near || Math.min(first, last) > far) return false;
  const a = (from.x - fengting.x) * cos - (from.z - fengting.z) * sin;
  const b = (to.x - fengting.x) * cos - (to.z - fengting.z) * sin;
  const clip = (v: number) => Math.max(0, Math.min(1, (v - first) / (last - first)));
  const u1 = first === last ? a : a + (b - a) * clip(near);
  const u2 = first === last ? b : a + (b - a) * clip(far);
  return Math.min(u1, u2) <= 15.5 && Math.max(u1, u2) >= 13.5;
}
