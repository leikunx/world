import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import {
  haiyunEastStop,
  haiyunEastStops,
  type HaiyunEastStop,
} from "../src/pages/home/haiyun-east-stops";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const northWalk = { x: 1136, z: 279 };
const northOfE06 = { x: 1156.18, z: 384.09 };
const triangleInside = { x: 1298.31, z: 352.73 };
const triangleTip = { x: 1321.45, z: 340.48 };
const triangleOutside = { x: 1334.24, z: 340.11 };
const southWalk = { x: 1230.53, z: 531.27 };
const northOfE34 = { x: 1296.31, z: 513.98 };
const simStep = 1 / 60;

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
      // Register the walking surfaces, terrain and neighboring walls together.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function targetFor(stop: HaiyunEastStop): WalkTarget {
  return {
    ...stop.walk,
    key: stop.key,
    name: stop.id,
    entrance: stop.door,
    pitch: stop.pitch,
  };
}

function bearing(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function stand(game: Game, from: Point, to: Point) {
  const yaw = bearing(from, to);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.pitch = 0;
  game.speed = game.manualView = 0;
}

function routeStart(id: HaiyunEastStop["id"]) {
  const index = Number(id.slice(1));
  if (index <= 5) return northWalk;
  if (index <= 8) return northOfE06;
  if (index <= 15) return triangleInside;
  return southWalk;
}

function follow(game: Game, target: WalkTarget, frame: number, sprint = false) {
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 700 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, target.name).toBe("ready");
    guide.toggleFollow();
    let nearestTip = distance(game.player, triangleTip);
    for (let elapsed = 0; elapsed < 105 && distance(game.player, target) > 0.24; elapsed += frame) {
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following) throw new Error(`Walking stopped before ${target.name}`);
      for (let left = frame; left > 1e-8; left -= simStep)
        game.tick(Math.min(left, simStep), input?.x ?? 0, input?.y ?? 1, sprint, false);
      guide.update();
      const { x, z } = game.player;
      if (
        !game.walkingOnGround ||
        game.underground ||
        game.footSupport?.floor ||
        game.solid(x, z, 0.32)
      )
        throw new Error(`Walk to ${target.name} left clear ground at ${x}, ${z}`);
      nearestTip = Math.min(nearestTip, distance(game.player, triangleTip));
    }
    for (let i = 0; i < 20; i++) game.tick(simStep, 0, 0, false, false);
    expect(distance(game.player, target), target.name).toBeLessThan(0.42);
    expect(game.speed, target.name).toBe(0);
    expect(game.relocations, target.name).toBe(relocations);
    if (target.entrance)
      expect(
        Math.abs(angleDiff(game.view, bearing(game.player, target.entrance))),
        target.name,
      ).toBeLessThan(0.18);
    return nearestTip;
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(`Haiyun east walks to all 19 exterior steps and through the triangle · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    expect(haiyunEastStops).toHaveLength(19);
    for (const stop of haiyunEastStops) {
      const target = targetFor(stop);
      stand(game, routeStart(stop.id), target);
      follow(game, target, frame);
    }

    stand(game, northOfE06, haiyunEastStop("seaside-E06")!.walk);
    for (const key of ["seaside-E06", "seaside-E07", "seaside-E08"])
      follow(game, targetFor(haiyunEastStop(key)!), frame);

    const lastSouthDoor = targetFor(haiyunEastStop("seaside-E34")!);
    stand(game, northOfE34, lastSouthDoor);
    follow(game, lastSouthDoor, frame, true);

    for (const [from, to] of [
      [triangleInside, triangleOutside],
      [triangleOutside, triangleInside],
    ] as const) {
      stand(game, from, to);
      const closest = follow(game, { ...to, name: "triangle passage" }, frame);
      expect(closest).toBeLessThan(2.25);
    }
  }, 20000);
}
