import {landCover} from "../land-cover";
import { test, expect } from "bun:test";
import { Group } from "three";
import { segments, streets, sectionHeight } from "../streets";
import { surface } from "../ground";
import { bridgeModel, crossings } from "../waterways";

test("road and path cross sections stay level through bends and bridge approaches", () => {
  const model = new Group();
  streets(model, false);
  streets(model, true);
  landCover(model);
  for (const b of crossings) bridgeModel(model, b);
  // At intersections the upper surface can belong to the adjoining branch.
  const h = surface(model);
  let count = 0;
  for (const s of segments)
    for (let i = 0.5; i < s.len; i++) {
      const x = s.x + i * s.dx,
        z = s.z + i * s.dz,
        r = s.half - 0.35;
      const levels = [-r, 0, r].map((d) => h(x + d * s.dz, z - d * s.dx) ?? NaN);
      if (
        !levels.every(Number.isFinite) ||
        Math.max(...levels) - Math.min(...levels) > 0.02
      )
        throw Error([x, z, ...levels, sectionHeight(s, i)].join(","));
      count++;
    }
  expect(count).toBeGreaterThan(25000);
}, 30000);

test("Yingxue perimeter eases into the eastern junction without shifting a steep lip downstream", () => {
  let count = 0;
  for (const s of segments) {
    if (s.path || s.x < -420 || s.x > -200 || s.z < -755 || s.z > -510) continue;
    const limit = s.x <= -250 && s.z <= -520 ? 0.082 : 0.142;
    for (let i = 0; i < s.len; i += 0.5) {
      const end = Math.min(s.len, i + 0.5);
      if (end - i < 1e-6) continue;
      const grade = Math.abs(sectionHeight(s, end) - sectionHeight(s, i)) / (end - i);
      expect(grade, [s.x, s.z, i].join(",")).toBeLessThan(limit);
    }
    count++;
  }
  expect(count).toBeGreaterThanOrEqual(8);
});
