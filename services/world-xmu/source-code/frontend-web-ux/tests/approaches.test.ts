import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { campusPlaces } from "../src/pages/home/campus-index";
import { teachingGate } from "../src/pages/home/east-plan";
import { Game, groundLevel } from "../src/pages/home/game";
import { teachingStairs } from "../src/pages/home/landmark-stairs";
import { hall } from "../src/pages/home/shangxian";
import { stairStarts } from "../src/pages/home/stair-starts";
import { walks } from "../src/pages/home/walk-surfaces";
import { walkClear } from "../src/pages/home/walking-route";

test("Jiannan map directions keep the west road and the photo visit uses the south steps", () => {
  const hallSite = campusPlaces.find((p) => p.key === "b382408")!;
  expect(hallSite.walk).toEqual([-746.4, -15.7]);
  expect(hallSite.look).toEqual([-741.631, -10.594]);
  expect(hallSite.view).toBe("?scene=jiannan-inside");
  const south = stairStarts.建南大会堂![0];
  expect(south.x).toBeCloseTo(hall.x + 5.65 * Math.sin(hall.yaw), 3);
  expect(south.z).toBeCloseTo(hall.z + 5.65 * Math.cos(hall.yaw), 3);
});

test("Haiyun shortcuts cannot skim the high landing corner between samples", () => {
  const game = new Game();
  const c = new Campus(new Scene(), game, false);
  c.place(teachingGate.x, teachingGate.z, teachingGate.yaw);
  teachingStairs(c);
  const start = { x: 934.117, z: 462.532 };
  const target = { x: 916.5, z: 456.75 };
  expect(walkClear(game, start, target, true)).toBe(false);
  for (const sign of [-1, 1]) {
    const edge = c.project(-0.62 + sign * 11.05, -23.6);
    const top = game.walks!.sample(edge.x, edge.z)!.y;
    expect(game.walks!.blocked(edge.x, edge.z, top - 2.5, top - 0.5, 0.34)).toBe(true);
    expect(game.walks!.blocked(edge.x, edge.z, top + 0.04, top + 1.78, 0.34)).toBe(false);
  }
  for (const u of [-6.23, 5.03])
    expect(walkClear(game, c.project(u, -20.1), c.project(u, -23.6))).toBe(true);
});

test("a shortcut with two road samples still checks the corner between them", () => {
  const game = new Game();
  const c = new Campus(new Scene(), game, false);
  c.place(teachingGate.x, teachingGate.z, teachingGate.yaw);
  // Five road intervals miss the narrow chord at (-1, 1). A footstep
  // between intervals two and three would hit a three-metre step.
  const top = groundLevel(teachingGate.x, teachingGate.z) + 3;
  const decks = walks(c);
  decks.landing(c, 0, 0, 2, 2, top);
  const from = c.project(-2, -0.05);
  const to = c.project(0, 1.95);
  expect(walkClear(game, from, to, true)).toBe(false);
  expect(walkClear(game, to, from, true)).toBe(false);
  expect(walkClear(game, c.project(-2, 0.45), c.project(0, 2.45))).toBe(true);
});
