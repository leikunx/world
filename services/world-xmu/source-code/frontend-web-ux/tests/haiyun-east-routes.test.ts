import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { around } from "../../backend-service/social-sites";
import { arrivalFraming } from "../src/pages/home/atlas";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import { haiyunEastTarget } from "../src/pages/home/haiyun-east-descriptions";
import { isHaiyunEastStamp } from "../src/pages/home/haiyun-east-stamps";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { passportCandidates } from "../src/pages/home/passport-approach";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const northWalk = { x: 1136, z: 279 };
const northOfE06 = { x: 1156.18, z: 384.09 };
const triangleInside = { x: 1298.31, z: 352.73 };
const triangleTip = { x: 1321.45, z: 340.48 };
const triangleOutside = { x: 1334.24, z: 340.11 };
const southWalk = { x: 1230.53, z: 531.27 };
const northOfE34 = { x: 1296.31, z: 513.98 };
const eastOfE19 = { x: 1199.28, z: 524.51 };
const southOfE29 = { x: 1173.94, z: 627.2 };
const southOfE34 = { x: 1283.02, z: 534.24 };
const eastCourtNorth = { x: 1293.08, z: 603.74, name: "court north" };
const eastCourtWest = { x: 1286.02, z: 635.9, name: "court southwest" };
const roadside = { x: 1258, z: 655 };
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

function targetFor(key: string) {
  const target = haiyunEastTarget(key);
  if (!target) throw new Error(`Missing walking destination ${key}`);
  return target;
}

function bearing(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function stand(game: Game, from: Point, to: Point) {
  const yaw = bearing(from, to);
  game.player = { x: from.x, z: from.z, yaw };
  game.view = yaw;
  game.pitch = 0;
  game.speed = game.manualView = 0;
}

function routeStart(index: number) {
  if (index <= 5) return northWalk;
  if (index <= 8) return northOfE06;
  if (index <= 15) return triangleInside;
  if (index <= 19) return southWalk;
  if (index <= 24) return eastOfE19;
  if (index <= 30) return southOfE29;
  if (index <= 34) return southWalk;
  return southOfE34;
}

function expectPrompt(game: Game, key?: string) {
  const { x, z } = game.subject;
  const nearby = around({ x, z, y: game.height }).map(({ site }) => site);
  const ordinary = passportCandidates(game, nearby);
  if (key) {
    expect(ordinary.preferred?.key, key).toBe(key);
    expect(passportCandidates(game, nearby, key).preferred?.key, key).toBe(key);
  } else {
    expect(ordinary.sites.some((site) => isHaiyunEastStamp(site.key))).toBe(false);
  }
}

function follow(game: Game, target: WalkTarget, frame: number, sprint = false) {
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 700 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, target.name).toBe("ready");
    guide.toggleFollow();
    let nearestTip = distance(game.player, triangleTip);
    const lookAt = target.lookAt ?? target.entrance;
    // Directory approaches use the HUD's precise 0.4 m release distance.
    const reach = lookAt ? 0.4 : 0.24;
    for (
      let elapsed = 0;
      elapsed < 105 && distance(game.player, target) >= reach;
      elapsed += frame
    ) {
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
    expect(distance(game.player, target), target.name).toBeLessThan(reach);
    const framing = arrivalFraming(target.key, game.firstPerson, target.pitch);
    if (lookAt) game.faceArrival(lookAt, framing.offset, framing.pitch ?? 0);
    for (let i = 0; i < 120; i++) game.tick(simStep, 0, 0, false, false);
    expect(distance(game.player, target), target.name).toBeLessThan(0.42);
    expect(game.speed, target.name).toBe(0);
    expect(game.relocations, target.name).toBe(relocations);
    if (lookAt)
      expect(
        Math.abs(angleDiff(game.view, bearing(game.player, lookAt) - framing.offset)),
        target.name,
      ).toBeLessThan(0.18);
    if (target.key) expectPrompt(game, target.key);
    return nearestTip;
  } finally {
    guide.dispose();
  }
}

function manualWalk(game: Game, target: Point, frame: number) {
  for (let i = 0; i < 500 && distance(game.player, target) > 0.14; i++) {
    game.view = bearing(game.player, target);
    game.manualView = 1.8;
    const forward = Math.min(0.62, distance(game.player, target) * 2.4);
    for (let left = frame; left > 1e-8; left -= simStep)
      game.tick(Math.min(left, simStep), 0, forward, false, false);
  }
  for (let i = 0; i < 30; i++) game.tick(simStep, 0, 0, false, false);
  expect(distance(game.player, target)).toBeLessThan(0.16);
  expect(game.walkingOnGround).toBe(true);
}

for (const high of [false, true]) {
  test(`Haiyun east walks to all 39 exterior steps and through the triangle · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    expect(haiyunEastStops).toHaveLength(39);
    for (const stop of haiyunEastStops) {
      const index = Number(stop.id.slice(1));
      const target = targetFor(stop.key);
      stand(game, routeStart(index), target);
      follow(game, target, frame);
      if ((index >= 16 && index <= 30) || index >= 35) {
        stand(game, routeStart(index), target);
        follow(game, target, frame, true);
      }
    }

    stand(game, northOfE06, targetFor("seaside-E06"));
    for (const key of ["seaside-E06", "seaside-E07", "seaside-E08"])
      follow(game, targetFor(key), frame);

    const lastSouthDoor = targetFor("seaside-E34");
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
    const e25 = targetFor("seaside-E25");
    const e23 = targetFor("seaside-E23");
    stand(game, southOfE29, e25);
    follow(game, e25, frame);
    const beforeAlley = game.relocations;
    manualWalk(game, { x: 1146.76, z: 568.23 }, frame);
    expectPrompt(game, e25.key);
    for (const point of [
      { x: 1148.78, z: 567.47 },
      { x: 1153.89, z: 561.07 },
    ]) {
      manualWalk(game, point, frame);
      expectPrompt(game);
    }
    expect(game.relocations).toBe(beforeAlley);
    follow(game, e23, frame);

    for (const [from, destination] of [
      [targetFor("seaside-E36"), eastCourtNorth],
      [targetFor("seaside-E38"), eastCourtWest],
      [roadside, eastCourtWest],
    ] as const) {
      stand(game, from, destination);
      follow(game, destination, frame);
      expectPrompt(game);
    }
  }, 30000);
}
