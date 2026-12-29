import { expect, test } from "bun:test";
import { gridHeight, road, terrainHeight } from "../src/pages/home/relief";
import { sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";

type Point = [number, number];

// 099 → 321. Project the hall centre onto way 479151598 independently
// of the runtime grade. The first outdoor step is clear of the porch,
// the last is on the paving immediately before the first track riser.
const length = Math.hypot(146.6, 86.3);
const normal = (d: number): Point => [1271 - (86.3 * d) / length, -456 - (146.6 * d) / length];
const door = normal(15.53);
const turn = normal(((1271 - 1161.2) * 86.3 + (-456 + 425.8) * 146.6) / length);
const bend: Point = [1307.8, -512.1];
const drain = sportsPoint(-8.14, 290.06755);
const crossing = sportsPoint(-2.69, 290.4);
const toe = sportsPoint(3.99, 290.4);

function downhill([x, z]: Point, [a, b]: Point, pitch = 1 / 20) {
  const distance = Math.hypot(a - x, b - z);
  const n = Math.ceil(distance / 0.1);
  let previous = terrainHeight(x, z);
  for (let i = 1; i <= n; i++) {
    const y = terrainHeight(x + ((a - x) * i) / n, z + ((b - z) * i) / n);
    // A gentle path can level out on the turn and crossing. Never climb
    // back out of a dip or spend the drop on a single steep pitch.
    expect(Math.round(y * 1e8)).toBeLessThanOrEqual(Math.round(previous * 1e8));
    expect(previous - y).toBeLessThanOrEqual((pitch * distance) / n);
    previous = y;
  }
}

test("the straight walk from the apartment view drops before the middle stop", () => {
  // Match the first view and the normal keyboard and touch release window.
  const start = sportsPoint(-66, 283.07);
  const at = (u: number) => sportsPoint(u, 283.07 + ((u + 66) * (289.86 - 283.07)) / 55);
  const end = at(-8.15);
  // The shortcut cuts across the camber on the inside of the bend.
  // Check each pitch at 1:16 and both sustained grades at 3–5%.
  downhill(start, end, 1 / 16);
  for (const u of [-36.24, -36, -35.5, -35]) {
    const middle = at(u);
    // Both halves still qualify as descents in the campus slope register.
    for (const [a, b] of [
      [start, middle],
      [middle, end],
    ] as const) {
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const drop = terrainHeight(...a) - terrainHeight(...b);
      expect(drop).toBeGreaterThanOrEqual(0.03 * distance);
      expect(drop).toBeLessThanOrEqual(distance / 20);
    }
  }
});

test("the dining walk descends to the paving beyond the drain and cross street", () => {
  const line = [door, turn, bend, drain, crossing, toe];
  for (const [i, point] of line.slice(1).entries()) downhill(line[i]!, point);
  expect(terrainHeight(...door)).toBe(gridHeight(1260, -460));
  expect(terrainHeight(...turn)).toBeLessThan(terrainHeight(...door));
  expect(terrainHeight(...bend)).toBeLessThan(terrainHeight(...turn));
  expect(terrainHeight(...toe)).toBeLessThan(terrainHeight(...bend));
  // The three retained 22 cm steps start above this same level apron.
  const foot = gridHeight(1344, -552) - 3 * 0.22;
  for (const point of [crossing, sportsPoint(1.4, 290.4), sportsPoint(2.55, 290.4), toe])
    expect(terrainHeight(...point)).toBeCloseTo(foot, 8);
});

test("the entire mapped street keeps the upstream survey and eases into the dining turn", () => {
  const path = road(479151598);
  expect(path[0]).toEqual([1161.2, -425.8]);
  expect(path[1]).toEqual(bend);
  expect(path.at(-1)).toEqual([1310, -514]);
  const landing = terrainHeight(...turn);
  for (const [i, [x, z]] of path.slice(1).entries()) {
    const [a, b] = path[i]!;
    const distance = Math.hypot(x - a, z - b);
    const n = Math.ceil(distance / 0.1);
    let previous = terrainHeight(a, b);
    for (let j = 0; j <= n; j++) {
      const u = a + ((x - a) * j) / n;
      const v = b + ((z - b) * j) / n;
      const y = terrainHeight(u, v);
      // The NE corner is the most easterly point in track coordinates
      // of each half-metre cell. Protect every unmodified triangle.
      const ne = sportsLocal(Math.ceil(u * 2) / 2, Math.floor(v * 2) / 2);
      if (ne[0] <= -129) {
        expect(y).toBeCloseTo(gridHeight(u, v), 8);
      } else if (u < turn[0]) {
        // The upstream tie-in stays between the original road and the
        // landing. Limit each pitch to less than one riser per half metre.
        expect(y).toBeGreaterThanOrEqual(landing - 1e-8);
        expect(y).toBeLessThanOrEqual(gridHeight(u, v) + 1e-8);
        expect(Math.abs(previous - y)).toBeLessThan((0.22 * distance) / n / 0.5);
      } else {
        expect(Math.round(y * 1e8)).toBeLessThanOrEqual(Math.round(previous * 1e8));
        expect(previous - y).toBeLessThanOrEqual(distance / n / 20);
      }
      previous = y;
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
