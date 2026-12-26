import { expect, test } from "bun:test";
import { laterBend, landscapeRevision } from "../src/edition";
import { allowed, footstep, initial, readSave } from "../src/navigation";
import { trees } from "../src/plantings";
import { wallRoad, wallRoadSurface } from "../src/wall-plan";

test("the tree at the covered-walk junction stays in the library verge", () => {
  const matches = trees.filter(({ seed }) => seed === 2880213);
  expect(matches).toHaveLength(1);
  const tree = matches[0]!;
  if (!laterBend) {
    expect(tree.x).toBeCloseTo(73.62373, 4);
    expect(tree.z).toBeCloseTo(-101.91625, 4);
    return;
  }

  expect(tree.z - wallRoad.south).toBeGreaterThan((tree.h * 0.053) / 2 + 0.31);
  expect(wallRoadSurface(tree.x, tree.z)).toBeUndefined();
  const nearest = Math.min(
    ...trees
      .filter((other) => other !== tree)
      .map((other) => Math.hypot(tree.x - other.x, tree.z - other.z)),
  );
  expect(nearest).toBeGreaterThan(2.7);
  expect(allowed(tree.x, tree.z)).toBeFalse();

  const walker = initial();
  for (const x of [73.624, tree.x]) {
    for (let z = wallRoad.north - 0.65; z < wallRoad.south; z += 0.1) {
      expect(footstep(walker, x, z)).toBeTrue();
    }
  }
});

test("only a save from before the covered-walk tree moved may recover beside it", () => {
  if (!laterBend) return;
  const previous = {
    ...initial(),
    v: 1,
    layout: 6,
    landscape: 6,
    x: 75.4,
    z: -98.6,
    visited: ["gate"],
    yaw: 0.724,
    pitch: -0.1,
    dusk: true,
  };
  const restored = readSave(JSON.stringify(previous))!;
  expect(restored).toMatchObject({
    visited: previous.visited,
    yaw: previous.yaw,
    pitch: previous.pitch,
    dusk: true,
  });
  expect(allowed(restored.x, restored.z)).toBeTrue();
  expect(Math.hypot(restored.x - previous.x, restored.z - previous.z)).toBeLessThan(1);
  expect(readSave(JSON.stringify({ ...previous, landscape: landscapeRevision }))).toBeUndefined();
  expect(
    readSave(JSON.stringify({ ...previous, ...restored, landscape: landscapeRevision })),
  ).toEqual(restored);
});
