import { expect, test } from "bun:test";
import { Scene } from "three";
import { around } from "../../backend-service/social-sites";
import { buildings } from "../src/pages/home/architecture";
import { Campus } from "../src/pages/home/campus";
import { westColleges } from "../src/pages/home/college-west";
import { Game } from "../src/pages/home/game";
import { materialsApproach, materialsWalk } from "../src/pages/home/materials-approach";
import { WalkingGuide } from "../src/pages/home/walking-route";

const shengnuo = "b389839";
const lingfeng = "b389842";
const guoguang2 = "b386920";
const guoguang3 = "b386922";

function district() {
  const game = new Game();
  const campus = new Campus(new Scene(), game);
  campus.sign = () => {};
  buildings(campus);
  westColleges(campus);
  return game;
}

test("the Materials College porch resolves at the forecourt, plaque and handles", () => {
  const game = district();
  for (const [x, z, originalFirst] of [
    [-659.2, -684.57, guoguang2],
    [-654.47, -685.78, guoguang2],
    [-660.32, -690.35, lingfeng],
    [-656.33, -691.56, shengnuo],
    [-662.65, -693.56, lingfeng],
    [-654.91, -692.24, shengnuo],
  ] as const) {
    expect(game.walkTo({ x, z }, -1.1836)).toBe(true);
    expect(game.player).toEqual({ x, z, yaw: -1.1836 });
    expect(game.walkingOnGround).toBe(true);
    const candidates = around({ x, z, y: game.height }).map(({ site }) => site.key);
    expect(candidates[0]).toBe(originalFirst);
    expect(candidates).toContain(shengnuo);
    expect(candidates).toContain(lingfeng);
    expect(candidates).toContain(guoguang2);
    expect(materialsApproach(x, z)).toBe(shengnuo);
  }

  const gate = { x: -643.55, z: -697.64, y: 21.25 };
  expect(materialsApproach(gate.x, gate.z)).toBeUndefined();
  expect(around(gate)[0]?.site.key).toBe(guoguang3);
  expect(materialsApproach(-664.85, -693.85)).toBeUndefined();
});

test("each modeled front is walkable from both sides", () => {
  const game = district();
  for (const [key, doorX, doorZ, arrivals] of [
    [
      shengnuo,
      -663.433,
      -693.272,
      [
        [-659.2, -684.57],
        [-643.55, -697.64],
      ],
    ],
    [
      lingfeng,
      -693.835,
      -688.266,
      [
        [-693.19, -674.96],
        [-684.09, -678.83],
      ],
    ],
  ] as const) {
    const walk = materialsWalk(key)!;
    expect(walk.entrance.x).toBeCloseTo(doorX, 2);
    expect(walk.entrance.z).toBeCloseTo(doorZ, 2);
    const facing = Math.atan2(walk.entrance.x - walk.x, walk.z - walk.entrance.z);
    expect(facing).toBeCloseTo(walk.yaw, 8);
    expect(game.walkTo(walk, walk.yaw, walk.pitch)).toBe(true);
    expect(game.player).toEqual({ x: walk.x, z: walk.z, yaw: walk.yaw });
    expect(game.walkingOnGround).toBe(true);
    expect(materialsApproach(walk.x, walk.z)).toBe(key);

    const distance = () => Math.hypot(game.player.x - walk.x, game.player.z - walk.z);
    for (const [x, z] of arrivals) {
      expect(game.walkTo({ x, z }, walk.yaw)).toBe(true);
      for (let i = 0; i < 250 && distance() >= 0.12; i++) {
        game.view = Math.atan2(walk.x - game.player.x, game.player.z - walk.z);
        game.tick(1 / 60, 0, Math.min(1, distance() * 2.4), false, false);
      }
      expect(distance()).toBeLessThan(0.12);
      expect(materialsApproach(game.player.x, game.player.z)).toBe(key);
      const candidates = around({ ...game.player, y: game.height });
      expect(candidates.some(({ site }) => site.key === key)).toBe(true);
    }
  }
  expect(materialsApproach(-688.96, -683.96)).toBe(lingfeng);
  expect(materialsWalk(guoguang2)).toBeUndefined();
  expect(materialsWalk("b393349")).toBeUndefined();
});

test("following a route from either front reaches the other building within stamp range", () => {
  const game = district();
  const dt = 1 / 60;
  for (const [from, to] of [
    [lingfeng, shengnuo],
    [shengnuo, lingfeng],
  ] as const) {
    const start = materialsWalk(from)!;
    const end = materialsWalk(to)!;
    expect(game.walkTo(start, start.yaw)).toBe(true);
    const route = new WalkingGuide(game, end, true);
    for (let i = 0; i < 1000 && route.state === "planning"; i++) route.update();
    expect(route.state).toBe("ready");
    route.toggleFollow();
    const distance = () => Math.hypot(game.player.x - end.x, game.player.z - end.z);
    for (let i = 0; i < 1200 && route.following && distance() >= 0.4; i++) {
      const input = route.steer(0, 1, dt, true);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      if (i % 5 === 0) route.update();
    }
    expect(distance()).toBeLessThan(0.4);
    expect(materialsApproach(game.player.x, game.player.z)).toBe(to);
    const candidates = around({ ...game.player, y: game.height });
    expect(candidates.some(({ site }) => site.key === to)).toBe(true);
  }
});

test("the unassisted street return keeps the same building through the steps and reversal", () => {
  const game = district();
  const street = { x: -646.05, z: -695.72 };
  const arch = { x: -656.71, z: -691.36 };
  const handles = { x: -663.08, z: -693.62 };
  const retreat = { x: -656.98, z: -691.53 };
  expect(game.walkTo(street, -1.1836)).toBe(true);

  const transitions: (string | undefined)[] = [undefined];
  function current() {
    const { x, z } = game.player;
    expect(game.walkingOnGround).toBe(true);
    expect(game.footSupport?.floor ?? 0).toBe(0);
    const approach = materialsApproach(x, z);
    if (approach !== transitions.at(-1)) transitions.push(approach);
    return around({ x, z, y: game.height }).map(({ site }) => site.key);
  }

  expect(current()[0]).toBe(guoguang3);
  for (const point of [arch, handles, retreat, street]) {
    const remaining = () => Math.hypot(game.player.x - point.x, game.player.z - point.z);
    for (let i = 0; i < 250 && remaining() >= 0.07; i++) {
      game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
      game.tick(1 / 60, 0, Math.min(1, remaining() * 2.4), false, false);
      current();
    }
    expect(remaining()).toBeLessThan(0.07);
    if (point === handles) {
      for (let i = 0; i < 60; i++) game.tick(1 / 60, 0, 0, false, false);
      const candidates = current();
      expect(candidates[0]).toBe(lingfeng);
      expect(candidates).toContain(shengnuo);
      expect(materialsApproach(game.player.x, game.player.z)).toBe(shengnuo);
    }
  }
  expect(transitions).toEqual([undefined, shengnuo, undefined]);
  expect(current()[0]).toBe(guoguang3);
});

test("the Lingfeng approach includes the reported planter and awning waypoints", () => {
  for (const [x, z] of [
    [-683.7, -678.97],
    [-688.57, -683.86],
  ] as const) {
    expect(materialsApproach(x, z)).toBe(lingfeng);
    expect(around({ x, z, y: 18.5 })[0]?.site.key).toBe(lingfeng);
  }
});
