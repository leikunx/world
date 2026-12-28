import type { Campus } from "./campus";

// Crown groups traced in the Haiyun neighbours survey aerial. The points
// approximate planting centres and the scales reflect the canopy patches.
const trees = [
  // The wooded strip east of E22 and E28, above the road bend.
  [1203, 546, 1.48],
  [1197, 553, 1.66],
  [1197, 565, 1.8],
  [1202, 578.5, 1.63],
  [1205, 591, 1.5],
  // The verge below the long E29 frontage.
  [1153, 634, 1.4],
  [1164, 635, 1.53],
  [1176, 637, 1.7],
  [1188, 638, 1.4],
  // The yard between the red roofs, clear of the E36 turn and pale apron.
  [1247, 575, 1.43],
  [1251, 585, 1.73],
  [1263, 580.5, 1.9],
  [1273.5, 582.5, 1.72],
  [1282, 583, 1.43],
  // Outer greens on the east and south of the marked surface beside E39.
  [1318.5, 608.5, 1.47],
  [1318, 620, 1.78],
  [1318.5, 633, 1.74],
  [1318, 644, 1.52],
  [1279, 651, 1.52],
  [1289.5, 652, 1.43],
] as const;

export function overHaiyunSouthTrees(x: number, z: number, padding = 0) {
  if (x < 1146 - padding || x > 1327 + padding || z < 539 - padding || z > 659 + padding)
    return false;
  return trees.some(
    ([tx, tz, scale]) => (x - tx) ** 2 + (z - tz) ** 2 <= (4.5 * scale + padding) ** 2,
  );
}

export function haiyunSouthTrees(c: Campus) {
  const { ox, oz, axis, base, lot, seed, rooftop } = c;
  const first = c.game.obstacles.length;
  c.place();
  c.base = undefined;
  c.lot = "";
  c.seed = 9283;
  c.rooftop = false;
  try {
    for (const [x, z, scale] of trees) c.tree(x, z, false, scale);
    c.markMovedObstacles(first);
  } finally {
    c.place(ox, oz, axis);
    c.base = base;
    c.lot = lot;
    c.seed = seed;
    c.rooftop = rooftop;
  }
}
