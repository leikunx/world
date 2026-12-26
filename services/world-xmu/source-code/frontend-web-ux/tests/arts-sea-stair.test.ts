import { expect, test } from "bun:test";
import { Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import { artsBuildings } from "../src/pages/home/arts";
import { frame, west } from "../src/pages/home/arts/frame";
import { Campus } from "../src/pages/home/campus";
import { Game, distance, type Point } from "../src/pages/home/game";

const w = (x: number, z: number) => frame(west, x, z);

function walk(game: Game, points: Point[], dt: number) {
  for (const point of points) {
    for (let i = 0; i < 1440 && distance(game.player, point) > 0.09; i++) {
      const y = game.height;
      game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
      game.tick(dt, 0, Math.min(1, distance(game.player, point) * 3), false, false);
      if (Math.abs(game.height - y) > 0.246)
        throw Error(`Height jump walking to ${point.x}, ${point.z}`);
    }
    expect(distance(game.player, point)).toBeLessThan(0.091);
  }
}

test("416 • sea stair connects the south grounds to the plaza and supports walking back down", () => {
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  artsBuildings(campus);

  const start = w(-24.1, 36);
  const approach = [start, w(-24.1, 51.8), w(-13.9, 51.8)];
  const turn = w(-13.9, 45.71);
  const landing = w(-5.22, 45.71);
  const gallery = [
    w(-5.88, 42.8),
    w(-5.88, 8.14),
    w(-4.12, 7.7),
    w(-4.12, 6.55),
    w(-2.95, 6.55),
    w(-2.95, 3.35),
  ];
  const hint = () => game.walks?.roomAt(game.player.x, game.player.z, game.height)?.hint;

  expect(game.walkTo(start, 1.62)).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.01);
  const startHeight = game.height;
  walk(game, [...approach, turn], 1 / 60);
  expect(game.height).toBeCloseTo(19.08, 2);
  expect(hint()).toContain("转折平台");
  walk(game, [landing], 1 / 60);
  expect(game.height).toBeCloseTo(22.28, 2);
  expect(hint()).toContain("观海平台");

  const rail = w(-5.22, 46.98);
  expect(game.walks?.blocked(rail.x, rail.z, game.height + 0.04, game.height + 1.78, 0.34)).toBe(
    true,
  );
  const save = JSON.parse(JSON.stringify(game.snapshot()));
  expect(isSaveData(save)).toBe(true);
  game.restore(save);
  expect(distance(game.player, save.player)).toBeLessThan(0.001);
  expect(game.height).toBeCloseTo(22.28, 2);

  walk(game, gallery, 1 / 60);
  expect(hint()).toContain("艺术广场");
  walk(game, [...gallery.slice().reverse(), landing, turn, ...approach.slice().reverse()], 1 / 30);
  expect(game.height).toBeCloseTo(startHeight, 2);
  expect(game.footSupport).toBeUndefined();
});
