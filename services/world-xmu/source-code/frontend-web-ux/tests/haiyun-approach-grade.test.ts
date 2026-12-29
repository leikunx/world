import { expect, test } from "bun:test";
import { gridHeight, road, terrainHeight } from "../src/pages/home/relief";
import { sportsPoint } from "../src/pages/home/sports-coordinates";

test("the straight walk from the apartment view drops before the middle stop", () => {
  // Match the first view and the normal keyboard and touch release window.
  const height = (u: number) =>
    terrainHeight(...sportsPoint(u, 283.07 + ((u + 66) * (289.86 - 283.07)) / 55));
  for (const u of [-36.24, -36, -35.5, -35]) {
    expect(height(u)).toBeLessThan(height(-66) - 2);
    expect(height(u)).toBeGreaterThan(height(-8.15) + 2);
  }
});

// The last mapped piece and the new link meet at the survey crop.
// Check the complete line between stations as well as the GIS register.
test("the track descent leaves the exported apartment street on its source terrain", () => {
  const path = road(479151598);
  expect(path.at(-1)).toEqual([1310, -514]);
  for (const [i, [x, z]] of path.slice(1).entries()) {
    const [a, b] = path[i]!;
    const n = Math.ceil(Math.hypot(x - a, z - b) / 0.1);
    for (let j = 0; j <= n; j++) {
      const u = a + ((x - a) * j) / n;
      const v = b + ((z - b) * j) / n;
      expect(terrainHeight(u, v)).toBeCloseTo(gridHeight(u, v), 8);
    }
  }
});

test("the verge ends before the apartment footing above the drive", () => {
  // Road-facing edge of the original GLB block in group 263, instance 1112.
  for (let i = 0; i <= 550; i++) {
    const x = 1312.93966 + ((1265.62491 - 1312.93966) * i) / 550;
    const z = -527.79424 + ((-499.75294 + 527.79424) * i) / 550;
    expect(terrainHeight(x, z)).toBeCloseTo(gridHeight(x, z), 8);
  }
});

test("the new link descends continuously across the bend into the flat crossing", () => {
  // From the end of the surveyed road to the drain, check both sides of
  // the drive as well as its centre. A single pitch must stay below a tread.
  for (const offset of [-3, 0, 3]) {
    const height = (u: number) =>
      terrainHeight(...sportsPoint(u, 290.4 + 0.061 * (u + 2.69) + offset));
    let last = height(-42);
    for (let i = 1; i <= 68; i++) {
      const y = height(-42 + i * 0.5);
      expect(y).toBeLessThanOrEqual(last);
      expect(last - y).toBeLessThan(0.22);
      last = y;
    }
    expect(last).toBeCloseTo(height(-2.69), 2);
    expect(last).toBeLessThan(height(9));
  }
});
