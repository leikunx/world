import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game, type Point } from "../src/pages/home/game";
import {
  haiyunWestStop,
  haiyunWestStops,
  type HaiyunWestStop,
} from "../src/pages/home/haiyun-west-stops";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";

const frame = 1 / 60;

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
      // Register the modeled steps and surrounding barriers for this tier.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function outward(stop: HaiyunWestStop, depth: number) {
  const { door, yaw } = stop;
  return { x: door.x + depth * Math.sin(yaw), z: door.z + depth * Math.cos(yaw) };
}

function walk(game: Game, to: Point, label: string) {
  game.speed = game.manualView = 0;
  game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
  for (let i = 0; i < 500 && distance(game.player, to) > 0.09; i++) {
    game.tick(frame, 0, 0.52, false, false);
    if (!game.walkingOnGround || game.footSupport?.floor)
      throw new Error(`${label} left the exterior walking surface`);
  }
  expect(distance(game.player, to), label).toBeLessThan(0.09);
}

test("west stops use the existing W07–18 keys and preserve the named terrace", () => {
  const ids = Array.from({ length: 12 }, (_, i) => "W" + String(i + 7).padStart(2, "0"));
  expect(haiyunWestStops.map(({ id }): string => id)).toEqual(ids);
  for (const stop of haiyunWestStops) expect(haiyunWestStop(stop.key)).toBe(stop);
  for (const key of ["seaside-W01", "seaside-W02", "seaside-W06", "b510670", "seaside-E07", "W09"])
    expect(haiyunWestStop(key)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`west approaches frame the modeled door and support arrival and retreat · high=${high}`, () => {
    const game = district(high);
    for (const stop of haiyunWestStops) {
      const { id, walk: foot, front, top, width, yaw, door } = stop;
      const firstTread = outward(stop, front - 0.07);
      const landing = outward(stop, 0.52);
      const behind = outward(stop, -0.2);
      const support = game.walks?.sample(firstTread.x, firstTread.z);
      if (!support?.deck.count) throw new Error(`Missing exterior stair at ${id}`);
      expect(support.floor, id).toBe(0);
      expect(support.deck.depth * 2 + 0.59, id).toBeCloseTo(front, 3);
      expect(support.deck.half * 2, id).toBeCloseTo(width, 3);
      expect(support.deck.top, id).toBeCloseTo(top, 3);
      expect(support.deck.c, id).toBeCloseTo(Math.cos(yaw), 5);
      expect(support.deck.s, id).toBeCloseTo(Math.sin(yaw), 5);
      expect(distance(support.deck, outward(stop, (front + 0.59) / 2)), id).toBeLessThan(0.001);
      expect(game.solid(behind.x, behind.z, 0.14), id).toBe(true);
      expect(traceSteps(game, foot, firstTread, true)?.deck.count, id).toBeGreaterThan(0);
      expect(traceSteps(game, foot, landing, true)?.y, id).toBeCloseTo(top, 3);
      expect(traceSteps(game, landing, foot, true), id).not.toBeNull();

      const bearing = Math.atan2(door.x - foot.x, foot.z - door.z);
      expect(game.walkTo(foot, bearing, stop.pitch), id).toBe(true);
      expect(distance(game.player, foot), id).toBeLessThan(0.001);
      expect(game.walkingOnGround, id).toBe(true);
      expect(game.footSupport?.deck.count ?? 0, id).toBe(0);
      for (const aspect of [868 / 512, 390 / 844]) {
        const camera = new PerspectiveCamera(60, aspect, 0.19, 2400);
        follow(game, camera, chaseState({ matches: false }), frame);
        camera.updateMatrixWorld();
        const view = camera.getWorldDirection(new Vector3());
        const doorCentre = new Vector3(door.x, top + 1.21, door.z).project(camera);
        expect(distance(foot, { x: camera.position.x, z: camera.position.z }), id).toBeGreaterThan(
          1.95,
        );
        expect(Math.abs(view.y), id).toBeLessThan(0.27);
        expect(Math.abs(doorCentre.x), id).toBeLessThan(0.3);
        expect(Math.abs(doorCentre.y), id).toBeLessThan(0.55);
        expect(game.closeCamera, id).toBe(false);
      }
      const relocations = game.relocations;
      walk(game, landing, id);
      expect(game.footSupport?.y, id).toBeCloseTo(top, 3);
      walk(game, foot, id);
      expect(game.footSupport?.deck.count ?? 0, id).toBe(0);
      expect(game.relocations, id).toBe(relocations);
    }
    const w08 = haiyunWestStop("seaside-W08")!;
    expect(traceSteps(game, { x: 698.78, z: 300.44 }, w08.walk, true)).toBeNull();
  });
}
