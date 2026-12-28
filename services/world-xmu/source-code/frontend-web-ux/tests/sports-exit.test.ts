import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type Point } from "../src/pages/home/game";
import { sportsLocal, sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { worldSections } from "../src/pages/home/scenery";
import { sportsExitPath, sportsGatePath, sportsOpening } from "../src/pages/home/sports-exit";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const fieldStart = { x: 1204.07, z: -729.26 };
const fenceApproach = { x: 1215.94, z: -749.45 };
const returnRoad = { x: 1253.93, z: -787.11 };
const simStep = 1 / 60;
const bearing = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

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
      // Load the full collision index, including the retaining edge and field screens.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function follow(game: Game, to: Point, frame: number) {
  const crossings: number[] = [];
  const relocations = game.relocations;
  game.view = bearing(game.player, to);
  game.speed = game.manualView = 0;
  const guide = new WalkingGuide(game, to, true);
  try {
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let elapsed = 0; elapsed < 65 && distance(game.player, to) > 0.25; elapsed += frame) {
      const [u, v] = sportsLocal(game.player.x, game.player.z);
      const input = guide.steer(0, 1, frame, false);
      if (!guide.following || guide.replanning)
        throw new Error("Route interrupted at " + game.player.x + ", " + game.player.z);
      for (let remaining = frame; remaining > 1e-8; remaining -= simStep)
        game.tick(Math.min(remaining, simStep), input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      const [nextU, nextV] = sportsLocal(game.player.x, game.player.z);
      if (v < 92.2 !== nextV < 92.2) crossings.push(u + ((nextU - u) * (92.2 - v)) / (nextV - v));
      if (!game.walkingOnGround || game.solid(game.player.x, game.player.z, 0.338))
        throw new Error("Left clear ground at " + game.player.x + ", " + game.player.z);
    }
  } finally {
    guide.dispose();
  }
  expect(distance(game.player, to)).toBeLessThan(0.25);
  expect(game.relocations).toBe(relocations);
  expect(crossings).toHaveLength(1);
  expect(crossings[0]).toBeGreaterThan(58);
  expect(crossings[0]).toBeLessThan(64);
}

for (const high of [false, true]) {
  test(`practice field uses the basketball opening in both directions · high=${high}`, () => {
    const game = district(high);
    const frame = high ? simStep : 1 / 24;
    const clear = (a: Point, b: Point, starting: boolean) => walkClear(game, a, b, starting);
    const court = walkTarget(searchPlaces("海韵北区篮球场", "")[0]!);
    const field = walkTarget(searchPlaces("棒球练习场", "")[0]!);
    const exterior = walkTarget(searchPlaces("34105", "")[0]!);
    const residence = walkTarget(searchPlaces("海韵学生公寓15号楼", "")[0]!);

    expect(clear(fieldStart, exterior, true)).toBe(false);
    expect(clear(returnRoad, residence, true)).toBe(false);
    expect(sportsGatePath(fieldStart, exterior, clear)).toBeUndefined();
    expect(sportsGatePath(returnRoad, residence, clear)).toBeUndefined();
    expect(sportsExitPath(exterior, clear)).toBeUndefined();
    expect(sportsExitPath(court, clear)).toBeUndefined();

    for (const [from, to] of [
      [fieldStart, exterior],
      [exterior, field],
      [exterior, residence],
      [returnRoad, residence],
      [residence, exterior],
    ] as const) {
      game.player = { x: from.x, z: from.z, yaw: 0 };
      const guide = new WalkingGuide(game, to, true);
      try {
        for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
        expect(guide.state).not.toBe("planning");
        expect(guide.aim).toBeUndefined();
        guide.toggleFollow();
        expect(guide.following).toBe(false);
        expect(game.player).toMatchObject({ x: from.x, z: from.z });
      } finally {
        guide.dispose();
      }
    }

    game.player = { ...fieldStart, yaw: 0 };
    const outward = sportsGatePath(game.player, court, clear);
    expect(outward).toEqual([sportsOpening.inside, sportsOpening.outside, court]);
    follow(game, court, frame);
    const inward = sportsGatePath(game.player, field, clear);
    expect(inward).toEqual([sportsOpening.outside, sportsOpening.inside, field]);
    follow(game, field, frame);

    const [x, z] = sportsPoint(82, 44.12);
    const yaw = bearing(fenceApproach, { x, z });
    game.player = { ...fenceApproach, yaw };
    game.view = yaw;
    game.speed = 0;
    for (let i = 0; i < 600; i++) game.tick(simStep, 0, 1, false, false);
    const [u] = sportsLocal(game.player.x, game.player.z);
    expect(u).toBeGreaterThan(75);
    expect(u).toBeLessThan(77.6);
    expect(distance(game.player, { x, z })).toBeGreaterThan(4);
    const exit = sportsExitPath(game.player, clear);
    expect(exit).toEqual([sportsOpening.inside, sportsOpening.outside]);
    follow(game, sportsOpening.outside, frame);

    const [gateX, gateZ] = sportsPoint(61, 92.2);
    game.obstacles.push({ x: gateX, z: gateZ, w: 2, d: 2, height: 3 });
    expect(sportsExitPath(fieldStart, clear)).toBeUndefined();
    expect(sportsGatePath(court, field, clear)).toBeUndefined();
  });
}
