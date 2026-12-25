// Y13-05 records the silhouettes, not the count or the order of the people.
// Retain the surveyed run and the 18 anonymous studies from the earlier design.
import { memorialWall } from "./fixtures";
import { originalPlan } from "./edition";

const [[eastX, eastZ], [westX, westZ]] = memorialWall;
export const wallLength = Math.hypot(eastX - westX, eastZ - westZ);
export const wallBays = 18;
export const bay = (wallLength - 3.46) / wallBays;
export const panelWidth = 1.225;
export const wallMargin = 0.21;
export const bustScale = originalPlan ? 1 : 0.83;
export const bustLift = originalPlan ? 0 : 0.54;
export const plaqueBottom = 0.49;
export const plaqueHeight = 0.304;
