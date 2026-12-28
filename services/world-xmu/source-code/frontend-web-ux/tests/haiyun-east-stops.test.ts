import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import {
  haiyunEastStop,
  haiyunEastStops,
  type HaiyunEastStop,
} from "../src/pages/home/haiyun-east-stops";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";
import { walkClear } from "../src/pages/home/walking-route";

const frame = 1 / 60;
const oldBlocked = [
  { x: 1248.3, z: 388 },
  { x: 1146.7, z: 398.6 },
  { x: 1160.5, z: 399.1 },
];

function district(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the actual supports and neighboring walls for this tier.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function outward(stop: HaiyunEastStop, metres: number) {
  const { door, yaw } = stop;
  return { x: door.x + metres * Math.sin(yaw), z: door.z + metres * Math.cos(yaw) };
}

function walk(game: Game, to: Point, label: string) {
  game.speed = game.manualView = 0;
  game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
  for (let i = 0; i < 250 && distance(game.player, to) > 0.09; i++) {
    game.tick(frame, 0, 0.52, false, false);
    if (!game.walkingOnGround || game.footSupport?.floor)
      throw new Error(`${label} left the exterior walking surface`);
  }
  expect(distance(game.player, to), label).toBeLessThan(0.09);
}

test("front stops use the existing east neighborhood keys", () => {
  const ids = [
    "E01",
    "E02",
    "E03",
    "E04",
    "E05",
    "E06",
    "E07",
    "E08",
    "E09",
    "E10",
    "E11",
    "E12",
    "E13",
    "E14",
    "E15",
    "E31",
    "E32",
    "E33",
    "E34",
  ];
  expect(haiyunEastStops.map<string>((stop) => stop.id)).toEqual(ids);
  for (const stop of haiyunEastStops) expect(haiyunEastStop(`seaside-${stop.id}`)).toBe(stop);
  for (const key of ["seaside-E16", "seaside-E35", "eastside-E06", "E06", "seaside-N11"])
    expect(haiyunEastStop(key)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`19 east stops face their modeled exterior steps and support real movement · high=${high}`, () => {
    const game = district(high);
    for (const { x, z } of oldBlocked) expect(game.solid(x, z, 0.34)).toBe(true);

    for (const stop of haiyunEastStops) {
      const { id, walk: foot, front, top, width, yaw } = stop;
      const firstTread = outward(stop, front - 0.07);
      const landing = outward(stop, 0.46);
      const atFace = outward(stop, -0.2);
      const support = game.walks?.sample(firstTread.x, firstTread.z);
      if (!support?.deck.count) throw new Error(`Missing exterior stair at ${id}`);
      expect(support.floor, id).toBe(0);
      expect(support.deck.depth * 2 + 0.59, id).toBeCloseTo(front, 3);
      expect(support.deck.half * 2, id).toBeCloseTo(width, 3);
      expect(support.deck.top, id).toBeCloseTo(top, 3);
      expect(support.deck.c, id).toBeCloseTo(Math.cos(yaw), 5);
      expect(support.deck.s, id).toBeCloseTo(Math.sin(yaw), 5);
      expect(distance(support.deck, outward(stop, (front + 0.59) / 2)), id).toBeLessThan(0.001);
      expect(game.solid(atFace.x, atFace.z, 0.14), id).toBe(true);

      expect(walkClear(game, foot, foot), id).toBe(true);
      expect(game.teleportLanding(foot, -yaw), id).toEqual({ ...foot, yaw: -yaw });
      expect(game.walks?.sample(foot.x, foot.z)?.deck.count ?? 0, id).toBe(0);
      expect(traceSteps(game, foot, firstTread, true)?.deck.count, id).toBeGreaterThan(0);
      expect(traceSteps(game, foot, landing, true)?.y, id).toBeCloseTo(top, 3);
      expect(traceSteps(game, landing, foot, true), id).not.toBeNull();

      game.player = { ...foot, yaw: -yaw };
      const relocations = game.relocations;
      walk(game, landing, id);
      expect(game.footSupport?.y, id).toBeCloseTo(top, 3);
      walk(game, foot, id);
      expect(game.footSupport?.deck.count ?? 0, id).toBe(0);
      expect(game.relocations, id).toBe(relocations);
    }
  });
}
