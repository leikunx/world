import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { throughFengtingWallGap } from "../src/pages/home/fengting-path";
import { distance, Game, type Point } from "../src/pages/home/game";
import { fengtingPoint } from "../src/pages/home/residence-lines";
import { fengtingWestCrossing } from "../src/pages/home/route-explanation";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const local = (u: number, v: number) => {
  const [x, z] = fengtingPoint(u, v);
  return { x, z };
};

let sceneCollision: Game | undefined;
function district() {
  if (sceneCollision) return sceneCollision;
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
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Use the full scene's walls, front steps, and trees as walk obstacles.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  sceneCollision = game;
  return game;
}

function destination(query: string, key: string) {
  const place = searchPlaces(query, "").find((result) => result.key === key);
  if (!place) throw new Error("Missing walk destination " + query);
  return walkTarget(place);
}

function ready(guide: WalkingGuide) {
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
}

function brake(game: Game, to: Point) {
  for (let i = 0; i < 72; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.4);
  expect(game.speed).toBe(0);
  expect(game.relocations).toBe(0);
}

function placeWalker(game: Game, point: Point) {
  game.player = { x: point.x, z: point.z, yaw: 0 };
  game.manualView = 0;
}

test("Fengting's guided walk uses the west opening in both directions", () => {
  const game = district();
  const two = destination("丰庭2", "b390911");
  const three = destination("丰庭3", "b390908");
  const directions = [
    [two, three, "经西侧出口绕行", 209],
    [three, two, "沿院外街巷，经西侧入口", 210],
  ] as const;
  for (const steady of [true, false]) {
    for (const [from, to, via, previousLength] of directions) {
      placeWalker(game, from);
      const guide = new WalkingGuide(game, to, true);
      ready(guide);
      expect(guide.publicRoute).toBe(via);
      expect(guide.remaining!).toBeLessThan(previousLength);
      guide.toggleFollow();
      let passedWestOpening = false;
      let enteredWallGap = false;
      for (let i = 0; i < 6000 && guide.following && distance(game.player, to) >= 0.4; i++) {
        const previous = { ...game.player };
        const input = guide.steer(0, 1, dt, steady);
        game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
        guide.update();
        passedWestOpening ||= fengtingWestCrossing(previous, [game.player]) >= 0;
        enteredWallGap ||= throughFengtingWallGap(game.player);
      }
      expect(guide.following).toBe(true);
      expect(passedWestOpening).toBe(true);
      expect(enteredWallGap).toBe(false);
      brake(game, to);
      guide.dispose();
    }
  }
}, 15000);

test("walking off the Fengting route keeps the destination through temporary bearing fallback", () => {
  const game = district();
  const two = destination("丰庭2", "b390911");
  const three = destination("丰庭3", "b390908");
  const start = { x: -560.48, z: -483.13 };
  const corridor = [
    { x: -582.14, z: -491.76 },
    { x: -585.02, z: -478.71 },
    local(14.42, 74.6),
    local(14.42, 81.1),
    local(17.13, 83.98),
  ];
  const walks = [
    [start, three, [...corridor, three]],
    [three, two, [...corridor].reverse().concat(start, two)],
  ] as const;
  for (const [from, to, via] of walks) {
    placeWalker(game, from);
    const guide = new WalkingGuide(game, to, true);
    ready(guide);
    let replanned = false;
    let usedDirectBearing = false;
    let returnedToRoute = false;
    for (const point of via) {
      for (let i = 0; i < 1000 && distance(game.player, point) > 0.16; i++) {
        game.view = Math.atan2(point.x - game.player.x, game.player.z - point.z);
        game.tick(dt, 0, 1, false, false);
        guide.update();
        if (guide.replanning) {
          replanned = true;
          expect(guide.state).toBe("planning");
          expect(guide.remaining).toBeUndefined();
        }
        if (throughFengtingWallGap(game.player)) {
          usedDirectBearing = true;
          expect(guide.state).toBe("direct");
          expect(guide.remaining).toBeUndefined();
          expect(guide.aim).toBeUndefined();
          expect(guide.id).toBe(to);
          guide.toggleFollow();
          expect(guide.following).toBe(false);
        } else if (usedDirectBearing && guide.state === "ready") {
          returnedToRoute = true;
          expect(guide.publicRoute).toBeUndefined();
        }
      }
      expect(distance(game.player, point)).toBeLessThan(0.17);
    }
    expect(replanned).toBe(true);
    expect(usedDirectBearing).toBe(true);
    expect(returnedToRoute).toBe(true);
    brake(game, to);
    guide.dispose();
  }
}, 15000);
