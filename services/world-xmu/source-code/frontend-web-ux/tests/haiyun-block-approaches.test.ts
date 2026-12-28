import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { haiyunBlockWalk } from "../src/pages/home/haiyun-block-approaches";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const simStep = 1 / 60;
const research = { x: 739.9, z: 436.5 };
const southernSlope = { x: 825.58, z: 490.77 };
const southOfLab = { x: 783.52, z: 441.45 };
const routes = [
  { key: "east-1", start: { x: 868.46, z: 450.98 }, maximum: 48 },
  { key: "east-3", start: southernSlope, maximum: 25 },
  { key: "east-3", start: { x: 859, z: 444 }, maximum: 70 },
  { key: "east-5", start: southOfLab, maximum: 120 },
  { key: "east-5", start: { x: 772.1, z: 370.8 }, maximum: 12 },
  { key: "seaside-N11", start: research, maximum: 95 },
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
      // Register the scene's ground, retaining walls and building collisions.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function target(key: string): WalkTarget {
  const approach = haiyunBlockWalk(key);
  if (!approach) throw new Error(`Missing exterior approach for ${key}`);
  const [x, z] = approach.walk;
  const [lookX, lookZ] = approach.look;
  return { x, z, name: key, outlineCenter: { x: lookX, z: lookZ }, pitch: approach.pitch };
}

function heading(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function follow(game: Game, start: Point, to: WalkTarget, maximum: number, frame: number) {
  const yaw = heading(start, to);
  game.player = { ...start, yaw };
  game.view = yaw;
  game.pitch = 0;
  game.speed = game.manualView = 0;
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    expect(guide.remaining ?? Infinity).toBeLessThan(maximum);
    guide.toggleFollow();
    for (let elapsed = 0; elapsed < 40 && distance(game.player, to) > 0.22; elapsed += frame) {
      const before = { ...game.player };
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following || guide.replanning)
        throw new Error(`Route to ${to.name} interrupted at ${before.x}, ${before.z}`);
      for (let left = frame; left > 1e-8; left -= simStep)
        game.tick(Math.min(left, simStep), input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      if (!game.walkingOnGround || game.footSupport?.floor)
        throw new Error(`Route to ${to.name} left exterior ground`);
      if (distance(before, game.player) > frame * 6)
        throw new Error(`Route to ${to.name} jumped at ${before.x}, ${before.z}`);
    }
    expect(distance(game.player, to)).toBeLessThan(0.22);
    expect(game.relocations).toBe(relocations);
    if (to.outlineCenter) {
      expect(Math.abs(angleDiff(game.view, heading(game.player, to.outlineCenter)))).toBeLessThan(
        0.2,
      );
      expect(game.pitch).toBeCloseTo(to.pitch!, 2);
    }
  } finally {
    guide.dispose();
  }
}

test("approach data leaves other teaching and neighborhood records to the directory", () => {
  for (const key of [
    "east-0",
    "east-2",
    "east-4",
    "seaside-N03",
    "seaside-N10",
    "b504595",
    "constructor",
  ])
    expect(haiyunBlockWalk(key)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`modeled Haiyun exterior stops are reachable at both sides of the slopes · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    expect(game.solid(886.4, 481.8, 0.34)).toBe(true);
    expect(walkClear(game, southOfLab, target("east-5"), true)).toBe(false);
    expect(walkClear(game, research, target("seaside-N11"), true)).toBe(false);
    expect(traceSteps(game, { x: 722.08, z: 461.59 }, target("seaside-N11"), true)).toBeNull();
    for (const { key, start, maximum } of routes) {
      const to = target(key);
      expect(walkClear(game, to, to)).toBe(true);
      follow(game, start, to, maximum, frame);
    }
    follow(game, target("seaside-N11"), { ...research, name: "海韵科研楼2" }, 95, frame);
  });
}
