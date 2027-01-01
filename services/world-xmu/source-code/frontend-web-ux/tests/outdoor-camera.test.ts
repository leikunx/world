import { expect, test } from "bun:test";
import { lawHeight, lawSteps } from "../src/pages/home/haibin-plan";
import { libraryPoint } from "../src/pages/home/library-frame";
import { libraryHeight, libraryProfile } from "../src/pages/home/library-steps";
import { terrainHeight } from "../src/pages/home/relief";

test("law steps interpolate from the road and retain the contact height and upper landing", () => {
  const { x, z, first, run, rise, count } = lawSteps;
  const toe = z - first - run / 2;
  const centre = toe + run / 2;
  const landing = toe + count * run + 0.2;
  expect(lawHeight(x, toe - 0.001, true)).toBe(0);
  expect(lawHeight(x, toe + 0.001, true)).toBeLessThan(0.001);
  expect(lawHeight(x, centre, true)).toBeCloseTo(rise / 2, 6);
  expect(lawHeight(x, centre)).toBeCloseTo(rise, 6);
  expect(lawHeight(x, landing, true)).toBeCloseTo(count * rise, 6);
  expect(lawHeight(x, landing, true)).toBe(lawHeight(x, landing));
});

test("library camera follows the lower road and joins the upper landing", () => {
  const { base, steps } = libraryProfile();
  const first = steps[0]!;
  const { x, z } = libraryPoint(0, first.front);
  const road = terrainHeight(x, z);
  const height = (v: number, smooth = false) => {
    const p = libraryPoint(0, v);
    return libraryHeight(p.x, p.z, smooth);
  };
  const middle = first.front - first.run / 2;
  expect(height(middle)).toBeCloseTo(base + first.top, 7);
  expect(height(middle, true)).toBeCloseTo((road + base + first.top) / 2, 7);

  const landing = steps.at(-1)!.front - 0.57;
  expect(height(landing + 0.001, true)).toBeCloseTo(base + 2, 3);
  expect(height(landing - 0.001, true)).toBe(height(landing - 0.001));
});
