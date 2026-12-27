import { expect, test } from "bun:test";
import { isSaveData } from "../../backend-service/save";
import { Game } from "../src/pages/home/game";
import { lakeFlight, lakeLens } from "../src/pages/home/lake-flight";
import { gameQuality, adjustScale } from "../src/shared/game-quality";
import { Vector3 } from "three";
import { flightSurfaces } from "../src/pages/home/surface-maps";
import { furongIslands, span, waterHeight } from "../src/pages/home/geography";

test("personal graphics choice takes precedence over device defaults without changing the device", () => {
  for (const device of ["high", "mobile", "balanced"] as const) {
    expect(gameQuality(device, "high")).toBe("high");
    expect(gameQuality(device, "low")).toBe("mobile");
    expect(gameQuality(device, null)).toBe(device);
    expect(gameQuality(device, "unknown")).toBe(device);
  }
});

test("a phone can hold 30 fps on high, reduce load, then recover", () => {
  expect(adjustScale(1, 1000 / 30, "high", true)).toBe(1);
  expect(adjustScale(1, 1000 / 30, "high", false)).toBeLessThan(1);
  let scale = 1;
  for (let i = 0; i < 12; i++) scale = adjustScale(scale, 46, "high", true);
  expect(scale).toBeCloseTo(0.58);
  for (let i = 0; i < 12; i++) scale = adjustScale(scale, 22, "high", true);
  expect(scale).toBe(1);
});

test("284 lake start is a valid resumable first-person sunset flight above water", () => {
  const game = new Game();
  const start = lakeFlight();
  expect(isSaveData(start)).toBe(true);
  game.restore(start);
  const { x, z } = game.player;
  const water = waterHeight(x, z);
  expect(water).toBe(7.013);
  expect(game.height + 1.62 - water!).toBeCloseTo(20);
  expect(game.flying && game.firstPerson && !game.falling).toBe(true);
  expect(game.daylight).toBe(1);
  for (const aspect of [16 / 9, 4 / 3, 390 / 844]) {
    const { view } = lakeFlight(undefined, aspect);
    const span = Math.tan((lakeLens(aspect) * Math.PI) / 360) * aspect;
    const screenX = (x1: number, z1: number) =>
      0.5 + (0.5 * Math.tan(Math.atan2(x1 - x, z - z1) - view)) / span;
    expect(Math.abs(screenX(-757, -337) - 0.5)).toBeLessThan(1 / 6);
    expect(screenX(-1638, -119)).toBeGreaterThan(0.04);
    expect(screenX(-1638, -119)).toBeLessThan(screenX(-757, -337) - 0.08);
  }
  const saved = game.snapshot();
  const resumed = new Game();
  resumed.restore(saved);
  expect(resumed.height).toBeCloseTo(game.height);
  expect(resumed.view).toBeCloseTo(game.view);
  expect(resumed.pitch).toBeCloseTo(game.pitch);
  expect(resumed.firstPerson).toBe(true);
});

test("a visit from the map keeps the player's progress and parked car, not the previous vehicle mode", () => {
  const game = new Game();
  game.visited.add(2);
  const original = game.snapshot();
  const visit = lakeFlight({ ...original, driving: true, hoodView: true, daylight: 2 });
  expect(isSaveData(visit)).toBe(true);
  expect(visit.visited).toEqual([2]);
  expect(visit.car).toEqual(original.car);
  expect(visit.driving).toBe(false);
  expect(visit.hoodView).toBeUndefined();
});

test("the two smaller atlases are local to open water above Furong", () => {
  const at = new Vector3(-568, 27.013, -232);
  expect(flightSurfaces(at)).toBe(true);
  at.y = 17;
  expect(flightSurfaces(at)).toBe(false);
  expect(flightSurfaces(at.set(-757, 34, -337))).toBe(false);
  expect(flightSurfaces(at.set(-32, 90, -410))).toBe(false);
  const island = span(furongIslands[0]!);
  expect(waterHeight(island.x, island.z)).toBeUndefined();
  expect(flightSurfaces(at.set(island.x, 32, island.z))).toBe(false);
});
