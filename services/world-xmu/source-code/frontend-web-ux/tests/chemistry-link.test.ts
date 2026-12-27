import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { chemistryLink } from "../src/pages/home/chemistry-link";
import {
  hallFrame,
  hallLinkEnd,
  hallLocal,
  hallPoint,
  hallStairs,
} from "../src/pages/home/chemistry-plan";
import { chemistryStairs } from "../src/pages/home/chemistry-stairs";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";

const center = hallStairs.landingFront / 2;
const along = Math.PI / 2 - hallFrame.yaw;
const across = Math.PI - hallFrame.yaw;
const dt = 1 / 60;

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  campus.place(hallFrame.x, hallFrame.z, hallFrame.yaw);
  campus.base = 0;
  chemistryStairs(campus, hallStairs);
  chemistryLink(campus);
  return game;
}

function location(game: Game) {
  return hallLocal(game.player.x, game.player.z);
}

function restore(game: Game) {
  const loaded = new Game();
  loaded.walks = game.walks;
  loaded.restore(game.snapshot());
  expect(loaded.player).toEqual(game.player);
  expect(loaded.height).toBeCloseTo(game.height, 6);
  return loaded;
}

for (const high of [false, true]) {
  test(`the covered walk shares the hall landing and preserves the upper level · high=${high}`, () => {
    let game = district(high);
    expect(game.walkTo(hallPoint(10, center), along)).toBe(true);
    const initial = game.relocations;
    expect(game.footSupport?.floor).toBe(0);
    for (let i = 0; i < 500 && location(game).u < 24; i++) {
      game.tick(dt, 0, 1, high, false);
      expect(game.height).toBeCloseTo(hallFrame.top, 6);
    }
    expect(location(game).u).toBeGreaterThanOrEqual(24);
    expect(game.relocations).toBe(initial);
    expect(game.footSupport?.floor).toBe(2);
    expect(game.snapshot().walkLevel).toBe(2);
    game = restore(game);
    const loaded = game.relocations;

    // Both rail edges remain solid even when pressed from the open center.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 100; i++) game.tick(dt, side, 0, true, false);
      const { u, v } = location(game);
      expect(Math.abs(u - 24)).toBeLessThan(0.3);
      const gap = side < 0 ? v : hallStairs.landingFront - v;
      expect(gap).toBeGreaterThan(0.49);
      expect(gap).toBeLessThan(0.65);
      expect(game.footSupport?.floor).toBe(2);
    }
    // Recenter a little before walking along the structural posts.
    for (let i = 0; location(game).v > center && i < 60; i++) game.tick(dt, -1, 0, false, false);
    for (let i = 0; i < 600; i++) game.tick(dt, 0, 1, high, false);
    expect(location(game).u).toBeGreaterThan(hallLinkEnd - 0.75);
    expect(location(game).u).toBeLessThan(hallLinkEnd - 0.35);
    expect(game.height).toBeCloseTo(hallFrame.top, 6);
    for (let i = 0; i < 850 && location(game).u > 10.1; i++) {
      game.tick(dt, 0, -1, high, false);
      expect(game.height).toBeCloseTo(hallFrame.top, 6);
    }
    expect(location(game).u).toBeLessThanOrEqual(10.1);
    expect(game.footSupport?.floor).toBe(0);
    expect(game.relocations).toBe(loaded);
  });
}

test("the road stays passable below the second-floor walk and restores on the ground", () => {
  let game = district(true);
  const crossing = hallPoint(24, center);
  expect(game.walkTo(hallPoint(24, -1.6), across)).toBe(true);
  const before = game.relocations;
  for (let i = 0; i < 180 && location(game).v < center; i++) {
    game.tick(dt, 0, 1, false, false);
    expect(game.footSupport).toBeUndefined();
  }
  expect(location(game).v).toBeGreaterThanOrEqual(center);
  expect(game.relocations).toBe(before);
  expect(game.snapshot().walkLevel).toBeUndefined();
  game = restore(game);
  const loaded = game.relocations;
  expect(game.walks?.sample(crossing.x, crossing.z, 2)?.y).toBeCloseTo(hallFrame.top, 6);
  expect(
    game.walks?.camera(crossing.x, crossing.z, terrainHeight(crossing.x, crossing.z) + 1.65),
  ).toBe(false);
  expect(game.walks?.camera(crossing.x, crossing.z, hallFrame.top + 2.7)).toBe(true);
  const pier = hallPoint(19.6, 0.18);
  const pierY = terrainHeight(pier.x, pier.z);
  expect(game.walks?.blocked(pier.x, pier.z, pierY + 0.04, pierY + 1.78, 0.34)).toBe(true);
  for (let i = 0; i < 190 && location(game).v < 4.3; i++) {
    game.tick(dt, 0, 1, false, false);
    expect(game.footSupport).toBeUndefined();
  }
  expect(location(game).v).toBeGreaterThanOrEqual(4.3);
  expect(game.relocations).toBe(loaded);
});
