import { expect, test } from "bun:test";
import { obstacleGrid } from "../src/pages/home/obstacle-grid";
import { map, span } from "../src/pages/home/geography";
import { Game, type Obstacle } from "../src/pages/home/game";

test("one cell includes exactly the same possible collisions after the original box checks", () => {
  const obstacles: Obstacle[] = [];
  const nearby = obstacleGrid({ obstacles });
  // Both touching edges and negative cell coordinates are inclusive.
  expect(nearby(-32, 32, 8)).toHaveLength(0);
  obstacles.push({ x: -41, z: 41, w: 2, d: 2, height: 1 });
  expect(nearby(-32, 32, 8)).toContain(obstacles[0]!);
  for (const [, height, outline] of map.buildings)
    obstacles.push({ ...span(outline), height, outline });
  for (const [, outline] of map.water) obstacles.push({ ...span(outline), height: 0.01, outline });
  for (const [i, { x, z, w, d }] of obstacles.entries()) {
    const r = [0, 0.16, 0.86, 1.05, 6, 8, 13][i % 7]!;
    for (const [a, b] of [
      [x, z],
      [x - w / 2 - r, z + d / 2 + r],
      [x + w / 2 + r, z - d / 2 - r],
    ] as const) {
      const touches = (o: Obstacle) =>
        Math.abs(a - o.x) <= o.w / 2 + r && Math.abs(b - o.z) <= o.d / 2 + r;
      expect(nearby(a, b, r).filter(touches)).toEqual(obstacles.filter(touches));
    }
  }
  expect(nearby(-745.8, -510, 1.05).length).toBeLessThan(obstacles.length / 5);
});

test("replacing the gate collision model drops old solids and keeps later additions", () => {
  const game = new Game();
  const gate = { x: -745, z: -510, w: 2, d: 2, height: 2 };
  const addition = { ...gate, x: -696 };
  const district = { ...gate, x: -645 };
  const solid = (x: number) => game.solid(x, -510, 1, 1);
  game.obstacles.push(gate);
  expect(solid(gate.x)).toBe(true);
  game.obstacles.push(addition);
  expect(solid(addition.x)).toBe(true);
  game.obstacles = [district, addition];
  expect(solid(gate.x)).toBe(false);
  expect(solid(addition.x)).toBe(true);
  expect(solid(district.x)).toBe(true);
  game.obstacles = [];
  expect(solid(district.x)).toBe(false);
  game.obstacles.push(gate);
  expect(solid(gate.x)).toBe(true);
});
