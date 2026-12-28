import { expect, test } from "bun:test";
import { CanvasTexture, Mesh, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, groundLevel, type Point } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { traceSteps } from "../src/pages/home/walking-exit";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;

function destination(name: string, key: string) {
  const place = searchPlaces(name, "").find((result) => result.key === key);
  if (!place) throw new Error(`Missing ${name} (${key})`);
  return walkTarget(place);
}

function fixture(high: boolean) {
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
      // Load the same walking surfaces and collision index as gameplay.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

const stairDeparture = { x: -202.27, z: -145.1 };
const oldStall = { x: -236.749, z: -159.933 };
const redBrickCorner = destination("33613", "osm-560033613");
const furong13 = destination("芙蓉13", "b389988");

function finishPlanning(guide: WalkingGuide) {
  for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
}

function guideFrom(game: Game, from: Point, to: Point) {
  const yaw = Math.atan2(to.x - from.x, from.z - to.z);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.speed = game.manualView = 0;
  const guide = new WalkingGuide(game, to, true);
  finishPlanning(guide);
  guide.toggleFollow();
  return guide;
}

function advance(game: Game, guide: WalkingGuide, frame: number, sprint: boolean) {
  const input = guide.steer(0, 1, frame, true);
  const replanning = guide.replanning;
  for (let left = frame; left > 1e-8; left -= dt)
    game.tick(Math.min(left, dt), input?.x ?? 0, input?.y ?? 1, sprint, false);
  guide.update();
  return replanning || guide.replanning;
}

for (const high of [false, true]) {
  test(`the red-brick stair bend and Furong 13 slope complete at 24 FPS · high=${high}`, () => {
    const game = fixture(high);
    const relocations = game.relocations;
    const frame = 1 / 24;
    for (const [from, to, maxLength, pastStair] of [
      [stairDeparture, redBrickCorner, 64, true],
      [furong13, redBrickCorner, 106, false],
      [redBrickCorner, furong13, 104, false],
    ] as const) {
      const guide = guideFrom(game, from, to);
      try {
        expect(guide.remaining!).toBeLessThan(maxLength);
        if (!pastStair) {
          game.view += Math.PI;
          game.manualView = 1.8;
          guide.holdLook(0, 1);
        }
        const heldView = game.view;
        let touchedTreads = false;
        let reachedWestSlope = false;
        for (let i = 0; i < 24 * 35 && distance(game.player, to) > 0.21; i++) {
          const before = { ...game.player };
          expect(advance(game, guide, frame, pastStair)).toBe(false);
          expect(guide.following).toBe(true);
          expect(distance(game.player, before)).toBeGreaterThan(0.001);
          expect(game.footSupport?.floor ?? 0).toBe(0);
          touchedTreads ||= !!game.footSupport?.deck.count;
          reachedWestSlope ||= game.player.x < -260;
        }
        expect(distance(game.player, to)).toBeLessThan(0.21);
        expect(touchedTreads).toBe(pastStair);
        if (!pastStair) expect(reachedWestSlope).toBe(true);
        expect(game.view).toBe(heldView);
        expect(game.relocations).toBe(relocations);
      } finally {
        guide.dispose();
      }
    }
  });

  test(`the outdoor tread stall replans or marks a short walkable retreat · high=${high}`, () => {
    const game = fixture(high);
    const relocations = game.relocations;
    const recovery = guideFrom(game, oldStall, redBrickCorner);
    try {
      expect(game.footSupport?.floor).toBe(0);
      expect(game.footSupport?.deck.count).toBe(4);
      // Hold the feet on the reported tread through the first recovery check.
      let replanned = false;
      game.canTravel = () => replanned;
      for (let i = 0; i < 900 && distance(game.player, redBrickCorner) > 0.21; i++) {
        const replanning = advance(game, recovery, dt, false);
        replanned ||= replanning;
      }
      expect(replanned).toBe(true);
      expect(recovery.following).toBe(true);
      expect(distance(game.player, redBrickCorner)).toBeLessThan(0.21);
    } finally {
      recovery.dispose();
    }

    const guide = guideFrom(game, oldStall, redBrickCorner);
    try {
      game.canTravel = () => false;
      game.loadedAt = (point) => distance(oldStall, point) < 2;
      for (let i = 0; i < 600 && guide.following; i++) advance(game, guide, dt, false);
      expect(guide.following).toBe(false);
      expect(distance(game.player, oldStall)).toBe(0);
      const retreat = guide.retreatPoint;
      if (!retreat) throw new Error("Missing a checked retreat from the outdoor tread");
      expect(distance(oldStall, retreat)).toBeCloseTo(1.5);
      expect(traceSteps(game, { ...oldStall, floor: 0 }, retreat, true)).toBeUndefined();

      const scene = new Scene();
      guide.project(scene, true);
      const marker = scene.getObjectByName("步行导航");
      if (!(marker instanceof Mesh)) throw new Error("Missing retreat mesh");
      expect(marker.geometry.drawRange.count).toBe(24);
      const positions = marker.geometry.getAttribute("position");
      for (let i = 0; i < 12; i++) {
        const x = positions.getX(i),
          z = positions.getZ(i);
        expect(distance({ x, z }, retreat)).toBeLessThan(0.8);
        const ground = game.kerbHeight?.(x, z) ?? groundLevel(x, z);
        expect(positions.getY(i) - ground).toBeCloseTo(i < 6 ? 0.096 : 0.102, 4);
      }

      const heading = Math.atan2(retreat.x - game.player.x, game.player.z - retreat.z);
      game.view = heading + Math.PI;
      expect(guide.statusMessage).toContain("箭头在视角后方");
      game.view = heading;
      expect(guide.statusMessage).toContain("箭头在视角前方");
      game.canTravel = game.loadedAt = undefined;
      for (let i = 0; i < 120 && guide.retreatPoint; i++) {
        game.tick(dt, 0, 1, false, false);
        guide.update();
      }
      expect(guide.retreatPoint).toBeUndefined();
      expect(distance(game.player, retreat)).toBeLessThan(0.45);
      expect(distance(game.player, oldStall)).toBeLessThan(2);
      expect(game.footSupport?.deck.count).toBeUndefined();
      finishPlanning(guide);
      expect(guide.statusMessage).toBeUndefined();
      expect(guide.following).toBe(false);
      expect(game.relocations).toBe(relocations);
    } finally {
      guide.dispose();
    }
  });
}
