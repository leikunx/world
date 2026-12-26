import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import {
  areaKey,
  areaWidth,
  areaMargin,
  cellWidth,
  cells,
  readArea,
  type AreaIndex,
} from "../src/pages/home/opening-area";
import { openingPoint, nearGate, spawn } from "../src/pages/home/opening-route";
import { WalkSurfaces } from "../src/pages/home/walk-surfaces";

const lake = { x: -539, z: -244, yaw: -1.17 };

test("a remote inactive vehicle or boarding point cannot select the opening district", () => {
  const save = new Game().snapshot();
  expect(openingPoint(null, false)).toBe(spawn.player);
  for (const active of [
    { ...save, player: spawn.player, car: lake },
    { ...save, player: lake, car: spawn.car, driving: true },
  ]) {
    expect(nearGate(openingPoint(active, false)!)).toBe(true);
    expect(openingPoint(active, true)).toBeUndefined();
  }
  expect(openingPoint({ ...save, player: lake }, false)).toBe(lake);
  expect(openingPoint({ ...save, driving: true, car: lake }, false)).toBe(lake);
  expect(nearGate({ x: -737.013, z: -594.486 })).toBe(false);
  for (const level of [
    { flightY: 0 },
    { rooftop: true },
    { walkLevel: 2 as const },
    { onOverpass: true },
    { bridgeId: 1 },
    { boating: true },
  ])
    expect(openingPoint({ ...save, ...level }, false)).toBeUndefined();
});

test("the active player and visit history survive a changed distant parking space", () => {
  const game = new Game();
  game.loadedAt = nearGate;
  const state = { ...game.snapshot(), player: { ...spawn.player }, car: lake, visited: [0, 1] };
  game.restore(state);
  expect(game.car).toEqual(lake);
  const collision = new Game();
  collision.obstacles.push({ ...lake, w: 5, d: 5, height: 5 });
  game.validateParking(collision);
  expect(game.loadedAt).toBeUndefined();
  const now = game.snapshot();
  expect(now.player).toEqual(state.player);
  expect(now.visited).toEqual([0, 1]);
  expect(now.car).not.toEqual(lake);
  expect(Math.hypot(now.car.x - lake.x, now.car.z - lake.z)).toBeLessThan(80);
  const valid = new Game();
  valid.restore(now);
  expect(valid.snapshot().car).toEqual(now.car);
});

test("one local surface includes a guarded overlap and honors adjacent masks across zero", () => {
  const part = { bytes: 1, files: ["local"] };
  const mask = new Uint8Array(Math.ceil((cells * cells) / 8));
  mask[0] = 1;
  mask[mask.length - 1] = 128;
  const index: AreaIndex = {
    "-1,0": part,
    "0,0": { ...part, restricted: btoa(String.fromCharCode(...mask)) },
    "1,0": part,
  };
  const point = { x: -0.01, z: 1 };
  const area = readArea(index, point)!;
  expect(area.key).toBe("-1,0");
  expect(areaKey({ x: -areaWidth, z: -areaWidth })).toBe("-1,-1");
  expect(area.covers({ x: -areaWidth + 1, z: 1 })).toBe(true);
  expect(area.covers({ x: 2, z: 1 })).toBe(false);
  expect(area.covers({ x: cellWidth, z: 1 })).toBe(true);
  expect(area.covers({ x: areaMargin - 16, z: 1 })).toBe(false);
  expect(area.covers({ x: -1, z: -1 })).toBe(false);
  expect(readArea(index, { x: 0, z: 0 })).toBeUndefined();
  expect(readArea(index, { x: areaWidth - 1, z: areaWidth - 1 })).toBeUndefined();
});

test("local landings, overlapping floors, room hints and walls survive a JSON round trip", () => {
  const c = new Campus(new Scene(), new Game());
  c.place(-areaWidth, 0, 0.4);
  c.base = 12;
  const full = new WalkSurfaces();
  full.landing(c, 0, 0, 9, 10, 12, 1);
  full.landing(c, 0, 0, 9, 10, 15, 2);
  full.room(c, -4, 4, -4, 4, 3, "二楼");
  full.wall(c, 2, 0, 0.3, 6, 12, 16);
  const snap = full.region(-areaWidth - areaMargin, -areaMargin, 2 * areaMargin);
  const local = WalkSurfaces.restore(JSON.parse(JSON.stringify(snap)));
  expect(snap.decks.entries).toHaveLength(2);
  expect(snap.decks.rows.length).toBeGreaterThan(1);
  for (const u of [-2, 0, 2]) {
    const { x, z } = c.project(u, 0);
    for (const floor of [1, 2] as const) {
      expect(full.sample(x, z, floor)).toBeDefined();
      expect(local.sample(x, z, floor)).toEqual(full.sample(x, z, floor));
    }
    expect(local.roomAt(x, z, 15)?.hint).toBe("二楼");
    expect(local.blocked(x, z, 12, 14, 0.34)).toBe(u === 2);
    expect(local.camera(x, z, 13)).toBe(full.camera(x, z, 13));
  }
});
