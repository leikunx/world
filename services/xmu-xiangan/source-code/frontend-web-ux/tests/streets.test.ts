import {landCover} from "../land-cover";
import { test, expect } from "bun:test";
import { Group } from "three";
import { segments, streets, sectionHeight } from "../streets";
import { surface } from "../play";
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
