import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";
import { xiliGate } from "../src/pages/home/xili-approach";
import { xiliLandingHint } from "../src/pages/home/xili-landing";
import { cornerStair, xiliPoint, xiliSteps } from "../src/pages/home/xili-plan";

const corner = cornerStair(terrainHeight);

function flight(stair: typeof corner, u: number, v: number): Point {
  const { x, z, yaw } = stair;
  return {
    x: x + u * Math.cos(yaw) + v * Math.sin(yaw),
    z: z - u * Math.sin(yaw) + v * Math.cos(yaw),
  };
}

function terrace(u: number, v: number): Point {
  const [x, z] = xiliPoint(u, v);
  return { x, z };
}

const street = flight(xiliSteps, 0, 1.2);
const archivedApproach = { x: 1102.98, z: -154.74 };
const firstLanding = flight(xiliSteps, 0, -2.28);
const terraceTurn = flight(xiliSteps, 2.75, -2.28);
const streetCorner = flight(corner, 0, 1.15);
const path = [
  archivedApproach,
  street,
  firstLanding,
  terraceTurn,
  terrace(-17.4, -39.75),
  terrace(-17.1, -30),
  terrace(-18.9, -25),
  terrace(-20.44, -15.8),
  terrace(-20.48, -8),
  flight(corner, 0, -corner.depth - 0.25),
  streetCorner,
];

function loadWorld(high: boolean) {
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
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Load the same clipped walls, stair supports and foliage as play.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function move(game: Game, to: Point, dt: number) {
  for (let i = 0; i * dt < 12 && distance(game.player, to) > 0.045; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(dt, 0, Math.min(1, distance(game.player, to) * 3), false, false);
  }
  return distance(game.player, to);
}

for (const high of [false, true]) {
  test(`the Xili street stair leads around the terrace and back to the street (${high ? "high" : "low"})`, () => {
    const game = loadWorld(high);
    for (const [way, dt] of [
      [path, 1 / 60],
      [[...path].reverse(), 1 / 30],
    ] as const) {
      expect(game.walkTo(way[0]!, 0)).toBe(true);
      const relocations = game.relocations;
      for (let i = 1; i < way.length; i++) {
        const target = way[i]!;
        expect(traceSteps(game, way[i - 1]!, target, true), `leg ${i}`).not.toBeNull();
        expect(move(game, target, dt), `leg ${i}`).toBeLessThan(0.046);
        expect(game.footSupport?.floor ?? 0).toBe(0);
      }
      expect(game.relocations).toBe(relocations);
      expect(game.footSupport).toBeUndefined();
    }

    const hint = (point: Point) =>
      xiliLandingHint(point.x, point.z, game.walks!.sample(point.x, point.z));
    expect(hint(street)).toBeUndefined();
    expect(hint(streetCorner)).toBeUndefined();
    expect(hint(xiliGate.outside)).toBeUndefined();
    expect(hint(flight(xiliSteps, 0, -0.9))).toBeUndefined();
    expect(hint(firstLanding)).toContain("转角台阶");
    expect(hint(terraceTurn)).toContain("两端台阶");

    expect(game.walkTo(street, 0)).toBe(true);
    expect(move(game, firstLanding, 1 / 60)).toBeLessThan(0.046);
    const ahead = flight(xiliSteps, 0, -4.5);
    expect(traceSteps(game, firstLanding, ahead, true)).toBeNull();
    expect(traceSteps(game, firstLanding, flight(xiliSteps, -2.75, -2.28), true)).toBeNull();
    expect(move(game, ahead, 1 / 60)).toBeGreaterThan(0.3);
    expect(game.footSupport?.floor).toBe(0);
    expect(game.solid(xiliGate.x, xiliGate.z, 0.34)).toBe(true);
  });
}
