import { MathUtils } from "three";
import type { Pair } from "./geography";
import { frameAt } from "./lot-kit";

export const familyYaw = -0.327;
export const familyFrame = frameAt(-353.7, -302.2, familyYaw);
export const familyWalk: Pair = [-357.73, -285.65];
export const familyLook = familyFrame(-0.25, 9.611);

export function huaqiaoArrivalTilt(x: number, z: number, view: number, mech: boolean) {
  const distance = Math.hypot(x - familyWalk[0], z - familyWalk[1]);
  if (distance >= 1.55) return 0;
  const heading = Math.atan2(familyLook[0] - x, z - familyLook[1]);
  const alignment = MathUtils.smoothstep(Math.cos(view - heading), Math.cos(0.42), Math.cos(0.14));
  const nearStop = 1 - MathUtils.smoothstep(distance, 0.72, 1.55);
  // The low chase eye puts the avatar in front of the gold lettering.
  // A higher boom clears the figure and the folded wings of Changfeng.
  return (mech ? 0.56 : 0.4) * nearStop * alignment;
}
