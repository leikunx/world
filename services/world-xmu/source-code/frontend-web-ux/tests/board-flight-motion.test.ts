import { expect, test } from "bun:test";
import { Game } from "../src/pages/home/game";

const start = { x: -556, z: -230.41, yaw: 19.63 };
const reportView = -3.930320886;
const dt = 1 / 60;

function flight(character: Game["character"], view = reportView) {
  const game = new Game();
  game.restore({
    ...game.snapshot(),
    player: start,
    takeoff: start,
    view,
    pitch: 0.295,
    flightY: 54,
  });
  game.character = character;
  return game;
}

function rightward(game: Game, input: number, seconds = dt) {
  const { x, z } = game.player;
  game.tick(seconds, input, 0, false, false);
  return (
    ((game.player.x - x) * Math.cos(game.view) + (game.player.z - z) * Math.sin(game.view)) /
    seconds
  );
}

for (const character of ["linyu", "zhiqing"] as const) {
  test(`${character} at 54 m brakes through a reversal and stops within 3 m on release`, () => {
    const game = flight(character);
    expect(rightward(game, 1)).toBeGreaterThan(0);
    expect(game.speed).toBeLessThan(2);
    for (let i = 1; i < 60; i++) rightward(game, 1);
    expect(game.speed).toBeCloseTo(26);
    let firstLeft = 0;
    let previousYaw = game.player.yaw;
    for (let i = 1; i <= 64; i++) {
      const signed = rightward(game, -1);
      const { vx, vz, bank, compression, drive } = game.boardFlight!;
      expect(vx * Math.cos(reportView) + vz * Math.sin(reportView)).toBeCloseTo(signed, 6);
      expect(Math.hypot(vx, vz)).toBeCloseTo(game.speed, 6);
      expect(Math.abs(game.player.yaw - previousYaw)).toBeLessThanOrEqual(11 * dt + 1e-9);
      previousYaw = game.player.yaw;
      if (signed < 0 && !firstLeft) firstLeft = i * dt;
      if (i === 6) {
        expect(signed).toBeGreaterThan(10);
        expect(signed).toBeLessThan(20);
        expect(bank).toBeLessThan(-0.4);
        expect(compression).toBeGreaterThan(0.6);
        expect(drive).toBeLessThan(0.1);
      }
      if (i === 23) {
        expect(drive).toBeGreaterThan(0.8);
        expect(compression).toBeLessThan(0.5);
      }
    }
    expect(firstLeft).toBeGreaterThanOrEqual(0.24);
    expect(firstLeft).toBeLessThanOrEqual(0.29);
    expect(game.speed).toBeCloseTo(26);
    const { x, z } = game.player;
    expect(rightward(game, 0)).toBeLessThan(-20);
    for (let i = 1; i < 15; i++) rightward(game, 0);
    expect(game.speed).toBe(0);
    expect(Math.hypot(game.player.x - x, game.player.z - z)).toBeCloseTo(2.641, 3);
    expect(game.height).toBe(54);
    expect(game.view).toBe(reportView);
    for (let i = 0; i < 60; i++) rightward(game, 0);
    expect(game.inMotion).toBe(false);
  });
}

test("the board's straight-line braking distance stays the same at 30 Hz and 120 Hz", () => {
  const endpoints = [30, 120].map((fps) => {
    const game = flight("linyu");
    for (const [input, duration] of [
      [1, 1],
      [-1, 1],
      [0, 0.5],
    ] as const) {
      for (let step = 0; step < duration * fps; step++) rightward(game, input, 1 / fps);
    }
    return game.player;
  });
  expect(endpoints[0]!.x).toBeCloseTo(endpoints[1]!.x, 7);
  expect(endpoints[0]!.z).toBeCloseTo(endpoints[1]!.z, 7);
});

test("successive right-angle turns carry speed into a curved path", () => {
  const game = flight("linyu", 0);
  for (let i = 0; i < 60; i++) game.tick(dt, 0, 1, false, false);
  for (const [lateral, forward] of [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ] as const) {
    const { vx, vz } = game.boardFlight!;
    game.tick(dt, lateral, forward, false, false);
    const { vx: x, vz: z, bank } = game.boardFlight!;
    expect(x * vx + z * vz).toBeGreaterThan(0);
    expect(x * lateral - z * forward).toBeGreaterThan(0);
    expect(bank).toBeGreaterThan(0);
    expect(game.speed).toBeLessThan(26);
    for (let i = 1; i < 60; i++) game.tick(dt, lateral, forward, false, false);
    expect(game.speed).toBeCloseTo(26);
  }
  expect(game.height).toBe(54);
});

test("a boosted board brakes at an obstruction without climbing on release", () => {
  const game = flight("linyu", 0);
  game.canTravel = () => true;
  for (let i = 0; i < 60; i++) game.tick(dt, 1, 0, true, false);
  expect(game.speed).toBeCloseTo(86);
  const { x, z } = game.player;
  game.roofHeight = (u) => (Math.abs(u - x - 4) < 0.48 ? 80 : 0);
  game.tick(0.12, 0, 0, false, false);
  expect(game.player).toMatchObject({ x, z });
  expect(game.height).toBe(54);
  expect(game.speed).toBe(0);
  expect(game.boardFlight?.vx).toBe(0);
  game.roofHeight = undefined;
  expect(rightward(game, 0)).toBe(0);
});

test("wing, descent, and non-board flight use their own movement", () => {
  const jet = flight("lanyu");
  expect(rightward(jet, 1)).toBeCloseTo(26);
  expect(rightward(jet, -1)).toBeCloseTo(-26);
  expect(rightward(jet, 0)).toBe(0);
  expect(jet.boardFlight).toBeUndefined();

  const game = flight("zhiqing", 0);
  for (let i = 0; i < 60; i++) rightward(game, 1);
  expect(game.toggleBike()).toContain("飞翼");
  expect(game.boardFlight).toBeUndefined();
  expect(rightward(game, -1)).toBeCloseTo(-26);
  game.toggleBike();
  expect(rightward(game, 0)).toBe(0);
  for (let i = 0; i < 24; i++) rightward(game, -1);
  expect(game.speed).toBeGreaterThan(0);
  game.toggleFlight();
  expect(game.falling).toBe(true);
  expect(game.boardFlight).toBeUndefined();
  expect(game.speed).toBe(0);
  for (let i = 0; i < 540 && game.flying; i++) game.tick(dt, 0, 0, false, false);
  expect(game.flying).toBe(false);
  expect(game.boardFlight).toBeUndefined();
});
