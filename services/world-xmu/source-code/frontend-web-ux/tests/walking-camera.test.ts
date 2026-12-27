import { expect, test } from "bun:test";
import { Game, angleDiff, distance } from "../src/pages/home/game";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const science = { x: -689.7, z: -752.9 };

function scienceWalk(steady: boolean) {
  const game = new Game();
  // The reviewer's pause and resume point beyond Danan Gate.
  game.player = { x: -700.91, z: -591.93, yaw: 12.98 };
  const guide = new WalkingGuide(game, science, true);
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  guide.toggleFollow();
  return {
    game,
    guide,
    look(yaw: number, forward = 1) {
      game.view += yaw;
      game.manualView = 1.8;
      guide.holdLook(0, forward);
    },
    step(frames: number, forward = 1) {
      for (let i = 0; i < frames; i++) {
        const input = guide.steer(0, forward, dt, steady);
        game.tick(dt, input?.x ?? 0, input?.y ?? forward, true, false);
        guide.update();
      }
    },
  };
}

test("04-C · the camera holds a deliberate look and eases back when motion is enabled", () => {
  const moving = scienceWalk(false);
  const steady = scienceWalk(true);
  const start = { ...moving.game.player };
  for (const walk of [moving, steady]) {
    walk.look(2);
    const held = walk.game.view;
    walk.step(80);
    expect(walk.game.view).toBe(held);
    walk.look(-0.1);
    const refreshed = walk.game.view;
    walk.step(100);
    // The hold starts anew at the last manual movement.
    expect(walk.game.view).toBe(refreshed);
    walk.step(40, 0);
    expect(walk.game.view).toBe(refreshed);
    expect(walk.guide.following).toBe(true);
    expect(distance(walk.game.player, start)).toBeGreaterThan(15);
  }
  expect(distance(moving.game.player, steady.game.player)).toBeLessThan(0.001);
  const held = moving.game.view;
  moving.step(1);
  const turn = Math.abs(angleDiff(moving.game.view, held));
  expect(turn).toBeGreaterThan(0);
  expect(turn).toBeLessThanOrEqual(1.6 * dt + 1e-8);
  moving.step(120);
  steady.step(121);
  expect(Math.abs(angleDiff(moving.game.view, held))).toBeGreaterThan(1);
  expect(steady.game.view).toBe(held);
  expect(steady.guide.canRecenter).toBe(true);
  const point = { ...steady.game.player };
  const aim = steady.guide.aim!;
  expect(steady.guide.recenterView()).toBe(true);
  expect(steady.game.player).toEqual(point);
  expect(steady.game.view).toBeCloseTo(Math.atan2(aim.x - point.x, point.z - aim.z), 8);
  expect(steady.game.manualView).toBe(0);

  for (const walk of [moving, steady]) {
    for (let i = 0; i < 2500 && distance(walk.game.player, science) > 0.4; i++) walk.step(1);
    expect(distance(walk.game.player, science)).toBeLessThan(0.4);
    expect(walk.guide.following).toBe(true);
    expect(walk.game.relocations).toBe(0);
  }
  expect(distance(moving.game.player, steady.game.player)).toBeLessThan(0.001);
});

test("04-C · a stationary look or manual steering still exits follow mode", () => {
  const idle = scienceWalk(false);
  idle.look(1, 0);
  expect(idle.guide.steer(0, 0, dt, false)).toBeUndefined();
  expect(idle.guide.following).toBe(false);

  for (const [x, y] of [
    [0.4, 1],
    [0, -1],
  ] as const) {
    const walk = scienceWalk(false);
    walk.look(1);
    expect(walk.guide.steer(x, y, dt, false)).toBeUndefined();
    expect(walk.guide.following).toBe(false);
  }
});
