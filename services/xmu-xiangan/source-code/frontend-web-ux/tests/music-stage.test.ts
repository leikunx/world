import { test, expect } from "bun:test";
import { Group, Mesh } from "three";
import { musicStage } from "../music-stage";
import { surface } from "../play";
import { elevation } from "../elevation";

test("student plaza replaces the old block and allows walking under the three arches", () => {
  const model = new Group();
  const block = new Mesh();
  block.name = "Square";
  model.add(block);
  musicStage(model);
  expect(model.getObjectByName("Square")).toBeUndefined();
  const sample = surface(model);
  const base = elevation(151, -173);
  for (const name of ["MusicArches", "MusicMembrane"])
    expect(model.getObjectByName(name)?.userData.visualProxy).toBe(true);
  for (const x of [149, 153])
    for (let r = -17; r <= 17; r += 0.5) expect(sample(x, -173 + r)! - base).toBeCloseTo(0.99);
  expect(sample(151, -157)! - base).toBeGreaterThan(1.6);
  expect(sample(151, -173)! - base).toBeCloseTo(0.99);
  expect(sample(151, -152)! - base).toBeCloseTo(0.65);
});

test("student plaza connects the apron, grassy bank, cross path and upper steps", () => {
  const model = new Group();
  musicStage(model);
  const sample = surface(model);
  const base = elevation(151, -173);
  const height = (x: number, d: number) => sample(151 + x, -173 - d)! - base;
  for (const x of [-12, 0, 12]) {
    let previous = height(x, 18);
    for (let d = 18.1; d < (x === 0 ? 76 : 68); d += 0.1) {
      const y = height(x, d);
      expect(Math.abs(y - previous)).toBeLessThan(0.22);
      previous = y;
    }
  }
  expect(height(7, 60)).toBeGreaterThan(height(7, 32) + 2);
  expect(height(7, 49)).toBeGreaterThan(height(7, 48));
  expect(height(0, 75)).toBeCloseTo(6, 1);
});
