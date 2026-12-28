import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { angleDiff, distance, Game } from "../src/pages/home/game";
import { haiyunDiningTarget } from "../src/pages/home/haiyun-dining-address";
import { libraryExitDoor, libraryExitHint, libraryExitPath } from "../src/pages/home/library-exit";
import { readingChair } from "../src/pages/home/reading-seat";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dining = haiyunDiningTarget("b390040")!;
const starts = [
  ["piano", { x: 1083.02, z: -288.18 }],
  ["shelf", { x: 1091.6, z: -278.25 }],
  ["window seat", readingChair.approach],
  ["west windows", { x: 1077.82, z: -276.08 }],
  ["inside the doorway", { x: 1084.22, z: -272.38 }],
] as const;

function libraryScene(high: boolean) {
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
      // Load the same pillar, window, door and furniture collisions as play.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("library egress requires a walkable south doorway", () => {
  const { inside, threshold, outside } = libraryExitDoor;
  expect(libraryExitPath(outside, () => false).next()).toEqual({ done: true, value: [] });
  expect(libraryExitHint(outside)).toBeUndefined();
  expect(libraryExitHint(inside)).toContain("南侧正门出馆");
  expect(
    libraryExitPath(inside, (from, to) => from !== threshold || to !== outside).next(),
  ).toEqual({ done: true, value: undefined });
});

for (const high of [false, true]) {
  test(`reading room navigation follows through the south door to the dining entrance · high=${high}`, () => {
    const game = libraryScene(high);
    const dt = 1 / 60;
    const frames = high ? [dt, 0.033, 0.06, dt, 0.027] : [1 / 12];
    const { x: doorX, z: doorZ } = libraryExitDoor.threshold;
    for (const [name, from] of starts) {
      expect(libraryExitHint(from), name).toContain("南侧正门出馆");
      expect(walkClear(game, from, dining, true), name).toBe(false);

      for (const sprint of [false, true]) {
        const label = `${name} · sprint=${sprint}`;
        expect(game.walkTo(from, 0), label).toBe(true);
        expect(distance(game.player, from), label).toBeLessThan(0.01);
        const relocations = game.relocations;
        const guide = new WalkingGuide(game, dining, true);
        let exitX: number | undefined;
        let maxBacktrack = 0;
        const lateTransitX =
          name === "shelf" ? 1078.8 : name === "window seat" ? 1073.2 : undefined;
        let transitLoaded = false;
        let elapsedSinceUpdate = 0;

        try {
          for (let i = 0; i < 1800 && guide.state === "planning"; i++) guide.update();
          expect(guide.state, label).toBe("ready");
          let remaining = guide.remaining!;
          guide.toggleFollow();
          for (
            let i = 0;
            i < 3600 && guide.following && distance(game.player, dining) >= 0.4;
            i++
          ) {
            const before = { ...game.player };
            const frame = frames[i % frames.length]!;
            const input = guide.steer(0, 1, frame, false);
            for (let left = frame; left > 1e-8; left -= dt)
              game.tick(Math.min(left, dt), input?.x ?? 0, input?.y ?? 1, sprint, false);
            const after = game.player;
            // These release traces were interrupted here by a late transit load.
            if (!transitLoaded && lateTransitX !== undefined && after.x < lateTransitX) {
              game.obstacles.push({ x: 934, z: -485, w: 1.8, d: 2.4, height: 2.6 });
              game.busAt = () => false;
              transitLoaded = true;
            }
            elapsedSinceUpdate += frame;
            if (elapsedSinceUpdate >= 0.08) {
              guide.update();
              elapsedSinceUpdate = 0;
            }
            if (!game.walkingOnGround || game.footSupport?.floor || guide.state !== "ready") {
              throw new Error(`${label} interrupted at ${after.x}, ${after.z}`);
            }
            if (exitX === undefined && before.z <= doorZ && after.z > doorZ) {
              const crossing = (doorZ - before.z) / (after.z - before.z);
              exitX = before.x + (after.x - before.x) * crossing;
              expect(libraryExitHint(after), label).toBeUndefined();
            }
            maxBacktrack = Math.max(maxBacktrack, guide.remaining! - remaining);
            remaining = guide.remaining!;
          }
        } finally {
          guide.dispose();
        }

        expect(Math.abs((exitX ?? Infinity) - doorX), label).toBeLessThan(1);
        expect(maxBacktrack, label).toBeLessThan(0.35);
        expect(guide.following, label).toBe(true);
        if (lateTransitX !== undefined) expect(transitLoaded, label).toBe(true);
        expect(distance(game.player, dining), label).toBeLessThan(0.4);
        expect(game.relocations, label).toBe(relocations);
        const bearing = Math.atan2(
          dining.entrance.x - game.player.x,
          game.player.z - dining.entrance.z,
        );
        expect(Math.abs(angleDiff(game.view, bearing)), label).toBeLessThan(0.16);
      }
    }
  });
}

test("walking guides replan if new geometry could block the route or the district is replaced", () => {
  const game = libraryScene(false);
  const from = starts[0][1];
  for (const replaceDistrict of [true, false]) {
    expect(game.walkTo(from, 0)).toBe(true);
    const guide = new WalkingGuide(game, dining, true);
    try {
      for (let i = 0; i < 1800 && guide.state === "planning"; i++) guide.update();
      expect(guide.state).toBe("ready");
      guide.toggleFollow();
      if (replaceDistrict) game.obstacles = [...game.obstacles];
      else game.obstacles.push({ x: dining.x, z: dining.z, w: 0.6, d: 0.6, height: 1 });
      guide.update();
      expect(guide.replanning).toBe(true);
      expect(guide.following).toBe(true);
    } finally {
      guide.dispose();
    }
  }
});
