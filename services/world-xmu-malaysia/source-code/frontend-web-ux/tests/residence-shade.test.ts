import { expect, test } from "bun:test";
import { land } from "../src/landform";
import { navigation } from "../src/navigation";
import { plantSchedule } from "../src/planting";

const bin = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { plants, obstacles } = plantSchedule(bin);
const nav = navigation(obstacles);
const trees = plants.filter((p) => p.size > 4 && (p.type === "rain" || p.type === "median"));

function clear(a: number[], b: number[]) {
  for (let j = 0; j <= 80; j++) {
    const t = j / 80;
    expect(nav.walk(a[0]! * (1 - t) + b[0]! * t, a[1]! * (1 - t) + b[1]! * t, 0.63)).toBe(true);
  }
}

test("019 the two shaded walks reach the next court without cutting through an end wall", () => {
  for (const [x, walk] of [
    [-94, -97.5],
    [-53.7, -51.2],
  ] as const) {
    const row = trees.filter((p) => Math.abs(p.x - x) < 1 && p.z >= -332 && p.z <= -300);
    expect(row.length).toBeGreaterThanOrEqual(4);
    for (const p of row) {
      expect(p.y).toBeCloseTo(land(p.x, p.z), 4);
      expect(nav.walk(p.x, p.z)).toBe(false);
    }
    clear([walk, -334], [walk, -298]);
  }
  // At the projecting edge a pedestrian fits but a wider rider cannot pass.
  expect(nav.walk(-57, -307.57, 0.34)).toBe(true);
  expect(nav.walk(-57, -307.57, 0.63)).toBe(false);
  clear([-56.02, -307.57], [-49.5, -307.57]);
  clear([-61, -327], [-50, -316]);
});

test("024 shade stays between the tower and the north road, clearing R06 in both directions", () => {
  const row = trees.filter(
    (p) => p.x > 18 && p.x < 72 && Math.abs(p.z + 390.6 - p.x * 0.129) < 0.68,
  );
  expect(row.length).toBeGreaterThanOrEqual(8);
  for (const p of row) {
    expect(p.y).toBeCloseTo(land(p.x, p.z), 4);
    expect(nav.walk(p.x, p.z)).toBe(false);
  }
  clear([6.4626, -382.6156], [56.4626, -382.6156]);
  clear([56.4626, -382.6156], [77, -375.47]);
  clear([84, -405], [71, -371]);
});
