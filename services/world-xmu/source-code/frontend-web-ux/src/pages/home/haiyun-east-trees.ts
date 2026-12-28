import type { Campus } from "./campus";

// Estimated planting centres from the Haiyun neighbours survey aerial.
// The offset crowns indicate groves rather than measured trunks or species.
const trees = [
  // The narrow strip east of E08.
  [1184.5, 419, 1.45],
  [1187.5, 430, 1.54],
  [1196.5, 413, 1.3],
  [1201.5, 404.5, 1.5],
  [1201.5, 422, 1.64],
  [1203.5, 433, 1.48],
  // The wider grove below E04 and E05, inside the road bend.
  [1233, 439, 1.3],
  [1245, 435, 1.55],
  [1253.5, 441, 1.8],
  [1260, 439.5, 1.48],
  [1240, 449.5, 1.65],
  [1250, 452.5, 1.72],
  [1263, 454, 1.85],
  [1219, 457.5, 1.63],
  [1231, 460.5, 1.6],
  [1241, 463, 1.45],
  [1257, 465, 1.62],
  [1270.5, 460, 1.48],
  [1274.5, 466.5, 1.67],
  // West of E31 and beyond the path south of E32–33.
  [1214, 518, 1.4],
  [1215, 528, 1.6],
  [1222, 532, 1.38],
  [1208, 535, 1.5],
  [1247, 537, 1.27],
  [1255.5, 542.5, 1.5],
  [1263, 542, 1.4],
] as const;

export function overHaiyunEastTrees(x: number, z: number, padding = 0) {
  if (x < 1176 - padding || x > 1283 + padding || z < 397 - padding || z > 550 + padding)
    return false;
  // The atlas supplies padding for the incoming sprite's radius.
  return trees.some(
    ([tx, tz, scale]) => (x - tx) ** 2 + (z - tz) ** 2 <= (4.5 * scale + padding) ** 2,
  );
}

export function haiyunEastTrees(c: Campus) {
  const { ox, oz, axis, base, lot, seed, rooftop } = c;
  const first = c.game.obstacles.length;
  c.place();
  c.base = undefined;
  c.lot = "";
  c.seed = 22831;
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
