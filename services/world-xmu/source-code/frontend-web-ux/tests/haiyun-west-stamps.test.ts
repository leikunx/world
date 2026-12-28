import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { inStampPorch } from "../../backend-service/landmarks";
import { simingSites } from "../../backend-service/social-server";
import { around, byKey } from "../../backend-service/social-sites";
import { table } from "../../backend-service/social-table";
import { Game } from "../src/pages/home/game";
import { haiyunPhasePorches, haiyunPhaseStops } from "../src/pages/home/haiyun-phase-stops";
import {
  haiyunWestStampAt,
  haiyunWestStampCeiling,
  haiyunWestStampPorches,
  isHaiyunWestStamp,
} from "../src/pages/home/haiyun-west-stamps";
import { haiyunWestStops } from "../src/pages/home/haiyun-west-stops";
import { worldSections } from "../src/pages/home/scenery";

const doorKeys = [...new Set([...haiyunPhasePorches, ...haiyunWestStops].map(({ key }) => key))];
const negative = [
  [711.75, 303.09], // W08 east fence
  [698.78, 300.44], // W08 north fence
  [683.08, 197.35], // old W01 cue at Haibin East 25's wall
  [693.33, 377.42], // west of W12 in the passage to W14
  [933.05, 192.52], // film east wing wall without an independent entrance
  [766.31, 192.47], // north side of the sports hall
  [758, 266.3], // former N06 pin inside N01
] as const;

function footPoint(game: Game, y = game.height) {
  return {
    ...game.player,
    y,
    speed: 0,
    avatar: "lanyu",
    skin: 0,
    electric: false,
    mode: "foot",
  } as const;
}

test("west doors have stable keys and W01 retains its historical record", () => {
  expect(haiyunWestStops.map(({ key }): string => key)).toEqual(
    Array.from({ length: 12 }, (_, i) => `seaside-W${String(i + 7).padStart(2, "0")}`),
  );
  expect(haiyunPhaseStops.map(({ key }): string => key)).toEqual(
    Array.from({ length: 6 }, (_, i) => `seaside-N0${i + 1}`),
  );
  expect(haiyunWestStampPorches("seaside-N02")).toHaveLength(2);
  const game = new Game();
  const historicalKey = "seaside-W01";
  const site = byKey.get(historicalKey)!;
  expect(site).toBeDefined();
  expect(isHaiyunWestStamp(historicalKey)).toBe(true);
  expect(haiyunWestStampPorches(historicalKey)).toEqual([]);
  expect(table.porches[historicalKey]).toEqual([]);
  expect(haiyunWestStampCeiling(historicalKey)).toBeUndefined();
  game.player = { x: site.walkX, z: site.walkZ, yaw: 0 };
  expect(simingSites.near(historicalKey, footPoint(game, 0))).toBe(false);
  for (const key of ["seaside-E01", "seaside-W19", "eastside-N02", "north-2"]) {
    expect(isHaiyunWestStamp(key), key).toBe(false);
    expect(haiyunWestStampPorches(key), key).toBeUndefined();
  }
});

test("the phase-two viewpoints retain exterior stamps without adding doorway claims", () => {
  const game = new Game();
  for (const { id, key, walk } of haiyunPhaseStops) {
    if (id !== "N01" && id !== "N03") continue;
    const site = byKey.get(key)!;
    expect({ x: site.walkX, z: site.walkZ }, key).toEqual(walk);
    expect(haiyunWestStampPorches(key), key).toHaveLength(id === "N03" ? 2 : 1);
    const poses = id === "N03" ? [walk, { x: 932, z: 189 }, { x: 933.9, z: 190.9 }] : [walk];
    for (const location of poses) {
      game.player = { ...location, yaw: 0 };
      expect(haiyunWestStampAt(game), key).toBe(key);
      expect(simingSites.near(key, footPoint(game)), key).toBe(true);
      expect(simingSites.near(key, { ...footPoint(game), mode: "bike" }), key).toBe(false);
    }
  }
  game.player = { x: 944.01, z: 167.56, yaw: 0 };
  expect(haiyunWestStampAt(game)).toBeUndefined();
  expect(simingSites.near("seaside-N03", footPoint(game))).toBe(false);
});

function campus(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (value, key) => Reflect.get(value, key) ?? (() => {}) },
  );
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const game = new Game();
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Use the same solids and tread support as the playable scene.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

for (const high of [false, true]) {
  test(`west and phase-two approaches follow traversable exteriors · high=${high}`, () => {
    const game = campus(high);
    for (const { key, door, walk, yaw } of [...haiyunPhasePorches, ...haiyunWestStops]) {
      const area = haiyunWestStampPorches(key)!.find(
        (porch) => porch.x === door.x && porch.z === door.z,
      )!;
      const site = byKey.get(key)!;
      const emitted = table.porches[key]!;
      expect(Array.isArray(emitted) ? emitted : [emitted], key).toEqual([
        ...haiyunWestStampPorches(key)!,
      ]);
      expect(site.ceiling, key).toBe(haiyunWestStampCeiling(key)!);
      expect(game.walkTo(walk, -yaw), key).toBe(true);
      expect(game.player, key).toMatchObject(walk);
      const point = footPoint(game);
      expect(haiyunWestStampAt(game), key).toBe(key);
      expect(
        around(point).some(({ site }) => site.key === key),
        key,
      ).toBe(true);
      expect(
        doorKeys.filter((key) => simingSites.near(key, point)),
        key,
      ).toEqual([key]);
      expect(simingSites.near(key, { ...point, y: site.ceiling + 0.01 }), key).toBe(false);
      expect(simingSites.near(key, { ...point, mode: "bike" }), key).toBe(false);
      game.biking = true;
      expect(haiyunWestStampAt(game), key).toBeUndefined();
      game.biking = false;
      expect(inStampPorch(area, door.x, door.z), key).toBe(false);
      for (const across of [-area.halfWidth, 0, area.halfWidth]) {
        for (const out of [area.start + 0.002, (area.start + area.end) / 2, area.end]) {
          const x = area.x + across * area.cos + out * area.sin;
          const z = area.z - across * area.sin + out * area.cos;
          expect(game.solid(x, z, 0.34), key).toBe(false);
        }
      }
      for (let frame = 0; frame < 440; frame++) game.tick(1 / 60, 0, 1, false, false);
      const { x, z } = game.player;
      const distanceToDoor = (x - area.x) * area.sin + (z - area.z) * area.cos;
      expect(distanceToDoor, key).toBeLessThan(area.start + 0.05);
      expect(game.footSupport?.floor, key).toBe(0);
      expect(haiyunWestStampAt(game), key).toBe(key);
      expect(
        doorKeys.filter((key) => simingSites.near(key, footPoint(game))),
        key,
      ).toEqual([key]);
    }
    for (const [x, z] of negative) {
      game.player = { x, z, yaw: 0 };
      expect(haiyunWestStampAt(game), `${x}, ${z}`).toBeUndefined();
      const point = footPoint(game);
      expect(
        doorKeys.some((key) => simingSites.near(key, point)),
        `${x}, ${z}`,
      ).toBe(false);
    }
  });
}

test("an exact west porch reserves its own claim from legacy neighbors", () => {
  const game = new Game();
  for (const { key, fallback, tread, control } of [
    {
      key: "seaside-W15",
      fallback: "seaside-W19",
      tread: { x: 683.15, z: 408.8 },
      control: { x: 685.58, z: 448.15 },
    },
    {
      key: "seaside-W16",
      fallback: "seaside-W20",
      tread: { x: 701.95, z: 408.67 },
      control: { x: 703.58, z: 448.12 },
    },
  ]) {
    const { walk } = haiyunWestStops.find((stop) => stop.key === key)!;
    for (const position of [tread, walk]) {
      game.player = { ...position, yaw: 0 };
      const point = footPoint(game);
      expect(haiyunWestStampAt(game), key).toBe(key);
      expect(
        around(point).some(({ site }) => site.key === fallback),
        fallback,
      ).toBe(false);
      expect(simingSites.near(key, point), key).toBe(true);
      expect(simingSites.near(key, { ...point, mode: "bike" }), key).toBe(false);
      expect(simingSites.near(fallback, point), fallback).toBe(false);
      expect(simingSites.near(fallback, { ...point, mode: "bike" }), fallback).toBe(false);
    }
    const fallbackSite = byKey.get(fallback)!;
    game.player = { x: fallbackSite.walkX, z: fallbackSite.walkZ, yaw: 0 };
    expect(simingSites.near(fallback, footPoint(game)), fallback).toBe(true);
    game.player = { ...control, yaw: 0 };
    const point = footPoint(game);
    expect(haiyunWestStampAt(game), fallback).toBeUndefined();
    expect(
      around(point).some(({ site }) => site.key === fallback),
      fallback,
    ).toBe(true);
    expect(simingSites.near(fallback, point), fallback).toBe(true);
  }
});
