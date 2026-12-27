import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { distance, Game, type Point } from "../src/pages/home/game";
import { lingyunFronts } from "../src/pages/home/lingyun-front";
import {
  lingyunGateApproaches,
  lingyunNorthStairApproach,
  lingyunNorthStairTop,
} from "../src/pages/home/lingyun-pass";
import { residenceArrival } from "../src/pages/home/residence-arrivals";
import { residenceLines } from "../src/pages/home/residence-lines";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const homes = [
  [371, "凌云北路东院", "b393364"],
  [372, "凌云六舍西门", "b393368"],
  [373, "凌云四舍东侧", "b393383"],
] as const;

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
      // Drain the complete scene, including the retaining walls and stairs.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function placeWalker(game: Game, from: Point, toward: Point) {
  const yaw = Math.atan2(toward.x - from.x, from.z - toward.z);
  game.player = { ...from, yaw };
  game.view = yaw;
  game.speed = 0;
  game.manualView = 0;
}

function approachClosedLeaf(game: Game, street: Point, center: Point) {
  placeWalker(game, street, center);
  for (let i = 0; i < 300; i++) game.tick(dt, 0, 1, false, false);
  const dx = street.x - center.x;
  const dz = street.z - center.z;
  const gap =
    ((game.player.x - center.x) * dx + (game.player.z - center.z) * dz) / Math.hypot(dx, dz);
  expect(gap).toBeGreaterThan(0.34);
  expect(gap).toBeLessThan(0.85);
  expect(distance(game.player, center)).toBeLessThan(1.6);
}

function followAround(game: Game, from: Point, to: Point, detour: Point) {
  placeWalker(game, from, to);
  const guide = new WalkingGuide(game, to, true);
  for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
  expect(guide.state).toBe("ready");
  expect(guide.remaining!).toBeGreaterThan(distance(from, to) + 25);
  guide.toggleFollow();
  let closest = Infinity;
  let low = game.trafficHeight;
  let high = low;
  for (let i = 0; i < 6400 && guide.following && distance(game.player, to) > 0.21; i++) {
    const input = guide.steer(0, 1, dt, true);
    game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
    if (i % 3 === 0) guide.update();
    const { x, z } = game.player;
    if (!game.walkingOnGround || game.solid(x, z, 0.338)) {
      throw new Error(`Invalid ground contact at ${x}, ${z}`);
    }
    closest = Math.min(closest, distance(game.player, detour));
    low = Math.min(low, game.trafficHeight);
    high = Math.max(high, game.trafficHeight);
  }
  for (let i = 0; i < 80; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, to)).toBeLessThan(0.25);
  expect(closest).toBeLessThan(8);
  expect(high - low).toBeGreaterThan(2);
  expect(game.relocations).toBe(0);
  guide.dispose();
}

for (const high of [false, true]) {
  test(`Lingyun courtyard detours reach both sides while the leaves stay closed · ${high ? "high" : "low"}`, () => {
    const game = district(high);
    const top = game.walks?.sample(lingyunNorthStairTop.x, lingyunNorthStairTop.z);
    expect(top?.deck.count).toBe(28);
    expect(
      game.walks?.sample(lingyunNorthStairApproach.x, lingyunNorthStairApproach.z),
    ).toBeUndefined();
    expect(walkClear(game, lingyunNorthStairApproach, lingyunGateApproaches[371].inside)).toBe(
      true,
    );
    for (const [id, name, home] of homes) {
      const { center, street, inside, detour } = lingyunGateApproaches[id];
      const [a, b] = residenceLines.find(([n, kind]) => n === name && kind === "gate")![2];
      expect(center.x).toBeCloseTo((a![0] + b![0]) / 2, 5);
      expect(center.z).toBeCloseTo((a![1] + b![1]) / 2, 5);
      expect(game.solid(center.x, center.z, 0.34)).toBe(true);
      expect(walkClear(game, inside, street)).toBe(false);
      approachClosedLeaf(game, street, center);
      followAround(game, inside, street, detour);
      followAround(game, street, inside, detour);

      const [x, z] = lingyunFronts[home]?.walk ?? residenceArrival(home)!.walk;
      if (x === undefined || z === undefined) throw new Error("Missing walk point for " + home);
      followAround(game, { x, z }, street, detour);
      followAround(game, street, { x, z }, detour);
    }
  });
}
