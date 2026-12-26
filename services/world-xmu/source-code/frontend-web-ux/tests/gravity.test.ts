import { expect, test } from "bun:test";
import { flightCeiling, isSaveData } from "../../backend-service/save";
import { BridgeDecks } from "../src/pages/home/bridge-decks";
import { Game, distance, groundLevel, type Point } from "../src/pages/home/game";
import { waterHeight } from "../src/pages/home/geography";

const gravity = 9.81;
const initialSpeed = 7.5;
const field = { x: -734.5, z: 94.7 };
const sea = { x: -1300, z: 627 };

function drop(game: Game, point: Point, flightY: number, biking = false) {
  game.restore({ ...game.snapshot(), player: { ...point, yaw: 0 }, flightY, view: 0, biking });
  game.toggleFlight();
  expect(game.falling).toBe(true);
  expect(game.height).toBe(flightY);
  expect(game.snapshot().fallSpeed).toBe(initialSpeed);
}

function contactTime(gap: number, speed = initialSpeed) {
  return (2 * gap) / (speed + Math.sqrt(speed ** 2 + 2 * gravity * gap));
}

function step(game: Game, hz: number, right = 0) {
  game.tick(1 / hz, right, 0, false, false);
}

function contact(game: Game, hz: number, maxSeconds: number) {
  let frames = 0;
  while (game.falling && frames < maxSeconds * hz) {
    step(game, hz);
    frames++;
  }
  expect(game.flying).toBe(false);
  return frames / hz;
}

for (const hz of [30, 60, 120]) {
  test(`ground descent and automatic advance use 9.81 metres/second² at ${hz} Hz`, () => {
    const game = new Game();
    const floor = groundLevel(field.x, field.z);
    const height = floor + 90;
    drop(game, field, height);
    const target = game.snapshot().approachPoint!;
    expect(distance(target, field)).toBeGreaterThan(0.3);
    let frames = 0;
    while (game.falling && frames < 5 * hz) {
      step(game, hz);
      const time = ++frames / hz;
      if (!game.falling) break;
      expect(game.height).toBeCloseTo(height - initialSpeed * time - 0.5 * gravity * time ** 2, 5);
      expect(game.snapshot().fallSpeed).toBeCloseTo(initialSpeed + gravity * time, 5);
    }
    expect(game.flying).toBe(false);
    expect(game.height).toBeCloseTo(groundLevel(game.player.x, game.player.z), 6);
    expect(distance(game.player, field)).toBeGreaterThan(0.3);
    expect(frames / hz).toBeLessThan(contactTime(90) + 2 / hz);
  });

  for (const gap of [20, 90]) {
    test(`an active ${gap} m descent reaches water on the expected frame at ${hz} Hz`, () => {
      const game = new Game();
      const water = waterHeight(sea.x, sea.z)!;
      drop(game, sea, water + gap);
      const time = contactTime(gap);
      expect(time).toBeLessThan(contactTime(gap, 0));
      expect(contact(game, hz, time + 2 / hz)).toBe(Math.ceil(time * hz) / hz);
      expect(game.boating).toBe(true);
      expect(game.height).toBe(water);
    });
  }
}

test("a low landing packs the partially opened canopy at ground contact", () => {
  const game = new Game();
  const ground = groundLevel(field.x, field.z);
  drop(game, field, ground + 3);
  const hz = 60;
  expect(contact(game, hz, 1)).toBe(Math.ceil(contactTime(3) * hz) / hz);
  expect(game.height).toBe(ground);
  expect(game.canopy).toBeGreaterThan(0);
  expect(game.canopy).toBeLessThan(1);
  for (let i = 0; i < hz; i++) step(game, hz);
  expect(game.canopy).toBe(0);
});

test("650 m sea descent remains ballistic after restoring speed above the old 76 m/s limit", () => {
  const game = new Game();
  drop(game, sea, flightCeiling);
  const hz = 60;
  for (let i = 0; i < 9 * hz; i++) step(game, hz);
  const save = JSON.parse(JSON.stringify(game.snapshot()));
  expect(save.fallSpeed).toBeCloseTo(initialSpeed + 9 * gravity, 5);
  expect(isSaveData(save)).toBe(true);
  const restored = new Game();
  restored.restore(save);
  expect(restored.snapshot()).toEqual(game.snapshot());
  for (let i = 0; i < hz; i++) step(restored, hz);
  expect(restored.height).toBeCloseTo(
    flightCeiling - 10 * initialSpeed - 0.5 * gravity * 10 ** 2,
    5,
  );
  expect(restored.snapshot().fallSpeed).toBeCloseTo(initialSpeed + gravity * 10, 5);
  const water = waterHeight(sea.x, sea.z)!;
  const time = contactTime(flightCeiling - water);
  expect(time).toBeLessThan(contactTime(flightCeiling - water, 0));
  const landed = 10 + contact(restored, hz, 3);
  expect(landed).toBeGreaterThanOrEqual(time);
  expect(landed).toBeLessThan(time + 1 / hz);
  expect(restored.boating).toBe(true);
  expect(restored.height).toBe(water);
});

test("a legacy save at the old height and speed limits stays valid throughout the descent", () => {
  const game = new Game();
  const saved = {
    ...game.snapshot(),
    player: { ...sea, yaw: 0 },
    flightY: flightCeiling,
    fallSpeed: 76,
  };
  expect(isSaveData(saved)).toBe(true);
  expect(isSaveData({ ...saved, fallSpeed: 77 })).toBe(false);
  game.restore(saved);
  const hz = 60;
  let frames = 0;
  while (game.falling && frames < 7 * hz) {
    step(game, hz);
    frames++;
    expect(isSaveData(game.snapshot())).toBe(true);
  }
  const water = waterHeight(sea.x, sea.z)!;
  const gap = flightCeiling - water;
  const time = contactTime(gap, 76);
  expect(frames).toBe(Math.ceil(time * hz));
  expect(game.boating).toBe(true);
  expect(game.height).toBe(water);
});

test("a roof catches the pilot and an active go-around clears falling speed", () => {
  const game = new Game();
  const roof = groundLevel(field.x, field.z) + 18;
  game.roofSurface = (x, z) => (distance({ x, z }, field) < 5 ? roof : undefined);
  drop(game, field, roof + 32, true);
  for (let i = 0; i < 72; i++) step(game, 60, 1);
  expect(game.falling && game.approachingRoof).toBe(true);
  expect(game.player.x).toBeGreaterThan(field.x + 0.5);
  const height = game.height;
  game.toggleFlight();
  expect(game.flying && game.biking && !game.falling).toBe(true);
  expect(game.height).toBe(height);
  expect(game.snapshot().fallSpeed).toBeUndefined();
  game.toggleFlight();
  expect(game.snapshot().fallSpeed).toBe(initialSpeed);
  contact(game, 60, 4);
  expect(game.onRoof).toBe(true);
  expect(game.height).toBe(roof);
});

test("the bridge only pauses descent when a coach occupies its touchdown zone", () => {
  const game = new Game();
  const { x, z } = field;
  const deck = groundLevel(x, z) + 8;
  const bridges = new BridgeDecks();
  bridges.add(
    1,
    "Bridge",
    [x - 4, deck, z + 5],
    [x + 4, deck, z + 5],
    [x - 4, deck, z - 5],
    [x + 4, deck, z - 5],
  );
  game.bridges = bridges;
  drop(game, field, deck + 45);
  expect(game.approachingBridge).toBe(true);
  for (let i = 0; i < 120; i++) step(game, 60);
  expect(game.snapshot().fallSpeed).toBeCloseTo(initialSpeed + 2 * gravity, 5);
  game.busAt = (_x, _z, _r, height) => height > 4;
  for (let i = 0; i < 240; i++) step(game, 60);
  expect(game.waitingForBus).toBe(true);
  expect(game.height).toBeCloseTo(deck + 4.5, 5);
  expect(game.snapshot().fallSpeed).toBe(0);
  const save = JSON.parse(JSON.stringify(game.snapshot()));
  expect(isSaveData(save)).toBe(true);
  game.restore(save);
  game.busAt = () => false;
  step(game, 60);
  expect(game.snapshot().fallSpeed).toBeCloseTo(gravity / 60, 5);
  contact(game, 60, 2);
  expect(game.onBridge).toBe(true);
  expect(game.height).toBeCloseTo(deck, 5);
});

test("an approach over an unwalkable overhang clears its edge before reaching the ground", () => {
  const game = new Game();
  const ground = groundLevel(field.x, field.z);
  const overhang = ground + 8;
  game.roofHeight = (x, z) => (distance({ x, z }, field) <= 3 ? overhang : 0);
  drop(game, field, ground + 18);
  const target = game.snapshot().approachPoint!;
  expect(distance(target, field)).toBeGreaterThan(3);
  const hz = 60;
  for (let i = 0; i < 4 * hz && game.falling; i++) {
    step(game, hz);
    if (distance(game.player, field) <= 3) expect(game.height).toBeGreaterThan(overhang);
  }
  expect(game.flying).toBe(false);
  expect(distance(game.player, field)).toBeGreaterThan(3);
  expect(game.height).toBe(groundLevel(game.player.x, game.player.z));
});
