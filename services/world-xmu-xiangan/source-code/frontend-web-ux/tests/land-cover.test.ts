import { test, expect } from "bun:test";
import { Group } from "three";
import { coverTrees, landCover, reserved } from "../land-cover";
import { onStreet } from "../streets";
import { surface } from "../ground";
test("woodland belts clear mapped paving, grass practice range and roads", () => {
  const trees = coverTrees();
  expect(trees.length).toBeGreaterThan(3000);
  for (const [x, z] of trees)
    if (reserved(x, z) || onStreet(x, z, 1)) throw Error([x, z].join(","));
  for (const [x, z] of [
    [-270, -390],
    [-535, -293],
    [-818, 229],
    [-117, -785],
    [336, 253],
  ]) {
    expect(trees.some(([a, b]) => Math.hypot(x - a, z - b) < 45)).toBe(true);
  }
});
test("courts surround the teaching and residential entrances but leave open land", () => {
  const model = new Group();
  landCover(model);
  const h = surface(model);
  for (const [x, z] of [
    [-110, -226],
    [-899, -149],
    [339, -8],
    [-478, 253],
    [456, -644],
  ])
    expect(h(x, z), [x, z].join(",")).not.toBeNull();
  for (const [x, z] of [
    [-326, -810],
    [8, -987],
    [-933, -350],
    [658, -298],
  ])
    expect(h(x, z)).toBeNull();
});
