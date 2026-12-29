import { expect, test } from "bun:test";
import { distance, type Game, type Point } from "../src/pages/home/game";
import { sportsPoint } from "../src/pages/home/sports-coordinates";
import { campusGame } from "./campus-fixture";

// Game coordinates at the staggered end of the track steps. These are
// test inputs for the local collision boundary, not surveyed dimensions.
function at(u: number, v: number): Point {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
}

function checkFooting(game: Game) {
  const { x, z } = game.player;
  expect(game.solid(x, z, 0.34)).toBe(false);
  expect(game.walkingOnGround).toBe(true);
  expect(game.footSupport?.floor ?? 0).toBe(0);
}

function advance(game: Game, goal: Point, strength: number) {
  const { x, z } = game.player;
  const turn = Math.atan2(goal.x - x, z - goal.z) - game.view;
  game.tick(1 / 60, strength * Math.sin(turn), strength * Math.cos(turn), false, false);
}

const corner = at(4.35, 298.18);
const blocked = at(3.15, 299.82);
const clear = at(3.27, 299.82);

for (const high of [false, true]) {
  test("a save covered by the tree row moves once and keeps progress, high=" + high, () => {
    const game = campusGame(high);
    const initial = game.snapshot();
    const other = campusGame(!high);
    for (const p of [
      blocked,
      ...[269.6, 275.45, 281.2, 286.8, 293.95, 299.8, 305.45].map((v) => at(2.55, v)),
    ]) {
      expect(game.solid(p.x, p.z, 0.34)).toBe(true);
      const saved = {
        ...initial,
        player: { ...p, yaw: 0.42 },
        view: 0.61,
        pitch: -0.13,
        visited: [0, 2],
      };
      game.restore(saved);
      checkFooting(game);
      const moved = distance(p, game.player);
      expect(moved).toBeGreaterThan(0);
      expect(moved).toBeLessThan(2.1);
      other.restore(game.snapshot());
      checkFooting(other);
      expect(distance(game.player, other.player)).toBeLessThan(0.005);
      expect(other.height).toBeCloseTo(game.height, 4);
      expect(other.snapshot().visited).toEqual(saved.visited);
      expect(other.view).toBeCloseTo(saved.view, 6);
      expect(other.pitch).toBeCloseTo(saved.pitch, 6);
      const away = { x: 2 * other.player.x - p.x, z: 2 * other.player.z - p.z };
      const count = other.relocations;
      for (let i = 0; i < 14; i++) advance(other, away, 1);
      expect(distance(game.player, other.player)).toBeGreaterThan(0.15);
      expect(other.relocations).toBe(count);
      checkFooting(other);
    }
  });

  test("diagonal steps beside the tree stay walkable after reopening, high=" + high, () => {
    const game = campusGame(high);
    const other = campusGame(!high);
    for (const [start, goal] of [
      [corner, clear],
      [clear, corner],
    ] as const) {
      expect(game.walkTo(start, 0)).toBe(true);
      expect(distance(start, game.player)).toBeLessThan(0.005);
      const count = game.relocations;
      for (let i = 0; i < 360 && distance(game.player, goal) > 0.045; i++) {
        const last = { ...game.player };
        const height = game.height;
        advance(game, goal, Math.min(1, distance(game.player, goal) * 3));
        checkFooting(game);
        expect(distance(last, game.player)).toBeLessThanOrEqual(0.18);
        expect(Math.abs(game.height - height)).toBeLessThanOrEqual(0.245);
      }
      expect(distance(game.player, goal)).toBeLessThan(0.12);
      for (let i = 0; i < 48; i++) game.tick(1 / 60, 0, 0, false, false);
      expect(game.relocations).toBe(count);
      expect(distance(game.player, goal)).toBeLessThan(0.12);
      checkFooting(game);
      other.restore(game.snapshot());
      checkFooting(other);
      expect(distance(game.player, other.player)).toBeLessThan(0.005);
      expect(other.height).toBeCloseTo(game.height, 4);
      for (let i = 0; i < 14; i++) advance(other, start, 1);
      checkFooting(other);
      expect(distance(other.player, start)).toBeLessThan(distance(game.player, start) - 0.15);
    }
  });
}
