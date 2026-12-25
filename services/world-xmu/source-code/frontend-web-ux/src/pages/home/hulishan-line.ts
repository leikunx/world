import type { Outline } from "./geography";
import { road } from "./relief";

// The first part of 1444709497 is a path on the sand. Only the portion
// beyond the headland approach gets an elevated deck. The clipped way
// continues east outside the playable domain. A short return towards the
// rock keeps the southern landing on dry, accessible ground in this world.
export const strandWay = 1444709497;
export const beachPromenade: Outline = [
  ...road(strandWay).slice(5),
  [106.7, 702.5],
  [114.2, 708.8],
  [123.6, 709.4],
  [134, 709.4],
];
