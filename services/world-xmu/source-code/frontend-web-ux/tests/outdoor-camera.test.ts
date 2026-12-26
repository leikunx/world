import { expect, test } from "bun:test";
import { lawHeight, lawSteps } from "../src/pages/home/haibin-plan";
import { library, libraryHeight, libraryProfile } from "../src/pages/home/library-steps";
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
  const { x, z } = library;
  const { base, steps } = libraryProfile();
  const first = steps[0]!;
  const foot = z + first.front;
  const road = terrainHeight(x, foot);
  const middle = foot - first.run / 2;
  expect(libraryHeight(x, middle)).toBeCloseTo(base + first.top, 7);
  expect(libraryHeight(x, middle, true)).toBeCloseTo((road + base + first.top) / 2, 7);

  const landing = z + steps.at(-1)!.front - 0.57;
  expect(libraryHeight(x, landing + 0.001, true)).toBeCloseTo(base + 2, 3);
  expect(libraryHeight(x, landing - 0.001, true)).toBe(libraryHeight(x, landing - 0.001));
});
