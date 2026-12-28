import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { distance, Game } from "../src/pages/home/game";
import { drawSportsSouth } from "../src/pages/home/haiyun-sports-south";
import {
  sportsSouthEntrance as entrance,
  sportsSouthPoint as at,
} from "../src/pages/home/haiyun-sports-south-frame";
import { terrainHeight } from "../src/pages/home/relief";

function setup() {
  const game = new Game();
  const campus = new Campus(new Scene(), game, false);
  const { x, z } = at(0, 0);
  const lot = at(0, -5.74);
  campus.place(x, z, entrance.yaw);
  campus.base = terrainHeight(lot.x, lot.z) + 0.12;
  drawSportsSouth(campus);
  return game;
}

test("south entrance stone and approach surfaces meet at the complete width", () => {
  const { walks } = setup();
  const { width, crest, run, courses, rise, sill, apron } = entrance;
  const support = (u: number, v: number) => {
    const { x, z } = at(u, v);
    return walks!.sample(x, z)?.y ?? terrainHeight(x, z);
  };
  for (let u = -width / 2 + 0.05; u < width / 2; u += 0.25) {
    for (let i = 0; i < courses; i++) {
      const v = crest + (i + 0.5) * run;
      const { x, z } = at(u, v);
      const top = sill - i * rise;
      expect(top - terrainHeight(x, z)).toBeGreaterThan(0.12);
      expect(support(u, v)).toBeCloseTo(top, 6);
    }
    const toe = crest + courses * run;
    expect(support(u, toe - 0.001) - support(u, toe + 0.001)).toBeCloseTo(rise, 3);
    expect(Math.abs(support(u, apron - 0.001) - support(u, apron + 0.001))).toBeLessThan(0.2);
  }
});

test("south entrance recovers an old save at the advanced glass plane and keeps clear saves", () => {
  const game = setup();
  const previous = game.snapshot();
  const saved = {
    ...previous,
    player: { ...at(0, 1.47), yaw: entrance.yaw },
    view: 0.31,
    pitch: -0.11,
    driving: false,
    firstPerson: true,
  };
  game.restore(saved);
  expect(distance(saved.player, game.player)).toBeGreaterThan(0.29);
  expect(distance(saved.player, game.player)).toBeLessThan(1);
  expect(game.height).toBeCloseTo(entrance.sill, 6);
  expect(game.solid(game.player.x, game.player.z, 0.34)).toBe(false);
  expect(
    game.walks!.blocked(game.player.x, game.player.z, game.height + 0.04, game.height + 1.78, 0.34),
  ).toBe(false);

  for (const [u, v] of [
    [5.76, 5.14],
    [0, entrance.perch],
    [1.08, 22.85],
  ] as const) {
    const position = at(u, v);
    game.restore({ ...saved, player: { ...position, yaw: entrance.yaw } });
    expect(distance(position, game.player)).toBeLessThan(1e-6);
    expect(game.view).toBeCloseTo(saved.view, 6);
    expect(game.pitch).toBeCloseTo(saved.pitch, 6);
  }
});

test("south entrance paths and low camera rays stay inside the stone side walls", () => {
  const game = setup();
  const half = entrance.width / 2;
  for (const side of [-1, 1]) {
    const start = at(side * (half - 1.2), 6.25);
    expect(game.walkTo(start, entrance.yaw)).toBe(true);
    const height = game.height;
    for (let i = 0; i < 120; i++) game.tick(1 / 60, side, 0, true, false);
    expect(distance(start, game.player)).toBeGreaterThan(0.8);
    expect(distance(start, game.player)).toBeLessThan(0.9);
    expect(game.height).toBeCloseTo(height, 6);

    const wall = at(side * (half + 0.15), 6.25);
    expect(game.walks!.camera(wall.x, wall.z, height + 1.3)).toBe(true);
    expect(game.walks!.camera(wall.x, wall.z, entrance.sill + 0.85)).toBe(false);
  }
});
