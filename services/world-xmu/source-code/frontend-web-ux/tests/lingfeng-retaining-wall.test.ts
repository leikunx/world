import { expect, test } from "bun:test";
import { Scene } from "three";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { perimeter } from "../src/pages/home/perimeter";
import { bayWidth, frontagePlan, publicPorch } from "../src/pages/home/porch-plan";
import { terrainHeight } from "../src/pages/home/relief";

const seam = { x: -524.3, z: -689.1 };
const east = Math.atan2(23.7, -10.6);
const west = Math.atan2(-18.5, 8.33);

function walk(game: Game, seconds: number, dt = 1 / 60) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    game.tick(dt, 0, 1, false, false);
    expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  }
}

function avatarAt(game: Game, point: Point, yaw: number) {
  expect(game.walkTo(point, yaw)).toBe(true);
  expect(distance(game.player, point)).toBeLessThan(0.001);
}

test("walkers cross the Lingfeng retaining wall seam in either direction without crossing the wall", () => {
  const game = new Game();
  perimeter(new Campus(new Scene(), game));
  for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
    for (const [from, toward, side] of [
      [west, east, -1],
      [east, west, 1],
    ] as const) {
      const start = {
        x: seam.x + 0.5 * Math.sin(from) + side * 0.71 * Math.cos(from),
        z: seam.z - 0.5 * Math.cos(from) + side * 0.71 * Math.sin(from),
      };
      avatarAt(game, start, toward + side * 0.1);
      walk(game, 3.5, dt);
      expect((game.player.x - seam.x) * Math.sign(Math.sin(toward))).toBeGreaterThan(6);
    }
  }
  const street = { x: -524.8, z: -688.0 };
  avatarAt(game, street, east - Math.PI / 2);
  walk(game, 2);
  expect(distance(game.player, street)).toBeLessThan(0.6);
  expect(game.solid(seam.x, seam.z, 0.34)).toBe(true);
});

test("the raised street apron stops walkers, repairs old poses and leaves the north stairs open", () => {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  buildings(campus);
  const archived = { x: -549.68, z: -696.09, yaw: 0.507395 };
  const save = game.snapshot();
  game.restore({ ...save, player: archived, view: archived.yaw, visited: [0] });
  expect(game.visited.has(0)).toBe(true);
  expect(distance(game.player, archived)).toBeLessThan(2);
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);

  const id = 560035875;
  const outline = map.buildings.find(([key]) => key === id)![2];
  const [street, east, north] = frontagePlan(outline, bayWidth(id), id);
  for (const face of [street!, east!]) {
    campus.place(face.x, face.z, face.yaw);
    const start = campus.project(0, 3.1);
    avatarAt(game, start, -face.yaw);
    walk(game, 2);
    expect(distance(game.player, start)).toBeGreaterThan(0.5);
    expect(distance(game.player, start)).toBeLessThan(1.1);
    const centre = campus.project(0, 0.85);
    expect(game.solid(centre.x, centre.z, 0.34)).toBe(true);
  }

  const door = publicPorch(id, north!)!;
  campus.place(north!.x, north!.z, north!.yaw);
  avatarAt(game, campus.project(door, 4.5), -north!.yaw);
  walk(game, 2);
  expect(game.footSupport).toBeDefined();
  expect(game.height).toBeGreaterThan(terrainHeight(game.player.x, game.player.z));
});
