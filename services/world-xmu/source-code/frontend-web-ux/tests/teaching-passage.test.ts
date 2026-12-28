import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { teachingPassage, teachingPassageHint } from "../src/pages/home/teaching-passage";
import { traceSteps, type WalkPoint } from "../src/pages/home/walking-exit";
import { archAxis, teachingPoint } from "../src/pages/home/zengcuoan-plan";

const meet = teachingPoint(archAxis, 11);
const blockedTurn = { x: 1125.43, z: -294.16 };
const archivedExit = { x: 1118.7, z: -308.45, floor: 2 } as const;
const firstLanding = teachingPassage.lowerLanding;
const secondLanding = teachingPassage.upperLanding;
const step = 1 / 60;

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
      // Use the real piers, treads, railings and desks in the gameplay collision index.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function heading(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, from.z - to.z);
}

function walk(game: Game, points: WalkPoint[], frame: number, keepView: boolean) {
  const startRelocations = game.relocations;
  const supports = new Set<string>();
  const view = game.view;
  for (const point of points) {
    for (let elapsed = 0; elapsed < 8 && distance(game.player, point) > 0.055; elapsed += frame) {
      const yaw = heading(game.player, point);
      if (!keepView) game.view = yaw;
      const angle = yaw - game.view;
      const power = Math.min(0.86, 0.15 + distance(game.player, point) * 0.37);
      const before = { ...game.player };
      for (let left = frame; left > 1e-8; left -= step)
        game.tick(
          Math.min(left, step),
          Math.sin(angle) * power,
          Math.cos(angle) * power,
          false,
          false,
        );
      const support = game.footSupport;
      supports.add(`${support?.floor ?? 0}/${support?.deck.count ?? 0}`);
      if (!game.walkingOnGround || distance(before, game.player) < 0.0005)
        throw new Error(`Movement stopped at ${game.player.x}, ${game.player.z}`);
    }
    expect(distance(game.player, point)).toBeLessThan(0.055);
    expect(game.footSupport?.floor ?? 0).toBe(point.floor ?? 0);
  }
  if (keepView) expect(game.view).toBe(view);
  expect(game.relocations).toBe(startRelocations);
  return supports;
}

const { arch, archTurn, galleryTurn, room203 } = teachingPassage;

for (const high of [false, true]) {
  test(`the arch and gallery reach room 203 through the stair opening · high=${high}`, () => {
    const game = district(high);
    expect(traceSteps(game, meet, galleryTurn, true)).toBeNull();
    expect(traceSteps(game, archTurn, galleryTurn, true)).toBeUndefined();
    expect(traceSteps(game, galleryTurn, archTurn, true)).toBeUndefined();
    for (const frame of [step, 1 / 24]) {
      game.reset();
      game.player = { ...arch, yaw: heading(arch, meet) };
      game.view = game.player.yaw;
      const supports = walk(
        game,
        [meet, archTurn, galleryTurn, firstLanding, secondLanding, room203],
        frame,
        false,
      );
      expect(supports.has("0/4")).toBe(true);
      expect(supports.has("1/21")).toBe(true);
      expect(game.walks?.roomAt(game.player.x, game.player.z, game.height)?.code).toBe("203");

      game.reset();
      game.player = { ...blockedTurn, yaw: heading(blockedTurn, galleryTurn) };
      game.view = game.player.yaw;
      walk(game, [meet, archTurn, galleryTurn, firstLanding], frame, true);
    }
  });

  test(`the archived second-floor pose exits past the partition and down both steps · high=${high}`, () => {
    const game = district(high);
    const towardPartition = teachingPoint(2.224, -3.35);
    expect(traceSteps(game, archivedExit, towardPartition, true)).toBeNull();
    expect(traceSteps(game, archivedExit, secondLanding, true)?.floor).toBe(2);
    for (const frame of [step, 1 / 24]) {
      game.reset();
      expect(game.teleport(archivedExit, 3.3979653263, -0.0365001678, 2)).toBe(true);
      const supports = walk(
        game,
        [secondLanding, firstLanding, galleryTurn, archTurn, meet, arch],
        frame,
        true,
      );
      expect(supports.has("1/21")).toBe(true);
      expect(supports.has("0/4")).toBe(true);
    }
  });
}

test("the local hints distinguish the blocked gallery turn from the second-floor opening", () => {
  expect(teachingPassageHint(meet)).toContain("从双塔拱口向里走一步");
  expect(teachingPassageHint(archTurn)).toContain("石柱与塔身之间");
  expect(teachingPassageHint(blockedTurn)).toContain("退回双塔拱口");
  expect(teachingPassageHint(arch)).toBeUndefined();
  expect(teachingPassageHint(archivedExit, 2)).toContain("先沿白柱");
  expect(teachingPassageHint(room203, 2)).toContain("横穿到中央平台");
  expect(teachingPassageHint(teachingPoint(1.85, -4.65), 2)).toBeUndefined();
  expect(teachingPassageHint(archivedExit, 1)).toBeUndefined();
  expect(teachingPassageHint(archivedExit)).toBeUndefined();
});
