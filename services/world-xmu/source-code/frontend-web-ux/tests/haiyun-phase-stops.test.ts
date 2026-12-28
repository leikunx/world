import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { Game, type Point } from "../src/pages/home/game";
import {
  haiyunPhasePorches,
  haiyunPhaseStop,
  haiyunPhaseStops,
} from "../src/pages/home/haiyun-phase-stops";
import { sportsSouthEntrance, sportsSouthPoint } from "../src/pages/home/haiyun-sports-south-frame";
import { worldSections } from "../src/pages/home/scenery";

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
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function walk(game: Game, to: Point, sprint = false) {
  const distance = () => Math.hypot(to.x - game.player.x, to.z - game.player.z);
  const relocations = game.relocations;
  let previousHeight = game.height;
  let heightChange = 0;
  let lostFooting = false;
  for (let i = 0; i < 360 && distance() >= 0.1; i++) {
    game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
    game.tick(1 / 60, 0, Math.min(1, distance() * 3), sprint && distance() > 2, false);
    heightChange = Math.max(heightChange, Math.abs(previousHeight - game.height));
    previousHeight = game.height;
    lostFooting ||= !game.walkingOnGround || game.falling;
  }
  expect(distance(), JSON.stringify(to)).toBeLessThan(0.1);
  expect(game.relocations).toBe(relocations);
  expect(lostFooting).toBe(false);
  expect(heightChange).toBeLessThan(0.18);
}

test("six historical keys have one exterior stop each and four distinct porch keys", () => {
  expect(haiyunPhaseStops.map(({ key }) => key)).toEqual([
    "seaside-N01",
    "seaside-N02",
    "seaside-N03",
    "seaside-N04",
    "seaside-N05",
    "seaside-N06",
  ]);
  expect(haiyunPhaseStop("seaside-N10")).toBeUndefined();
  expect(haiyunPhasePorches.map(({ key }) => key)).toEqual([
    "seaside-N02",
    "seaside-N02",
    "seaside-N04",
    "seaside-N05",
    "seaside-N06",
  ]);
  for (const porch of haiyunPhasePorches) {
    const dx = porch.walk.x - porch.door.x;
    const dz = porch.walk.z - porch.door.z;
    expect(dx * Math.sin(porch.yaw) + dz * Math.cos(porch.yaw)).toBeCloseTo(porch.front);
    expect(dx * Math.cos(porch.yaw) - dz * Math.sin(porch.yaw)).toBeCloseTo(0);
  }
});

for (const high of [false, true]) {
  test(`phase-two stops use walkable ground and real entrance approaches (high=${high})`, () => {
    const game = loadWorld(high);
    for (const { key, walk: stop, look, pitch } of haiyunPhaseStops) {
      const yaw = Math.atan2(look.x - stop.x, stop.z - look.z);
      expect(game.walkTo(stop, yaw, pitch), key).toBe(true);
      expect(game.player).toEqual({ ...stop, yaw });
      expect(game.walkingOnGround).toBe(true);
      expect(game.clearFootstep(stop.x, stop.z)).toBe(true);
    }
    expect(game.solid(758, 266.3, 0.34)).toBe(true);

    for (const { walk: stop, door, yaw, top, pitch } of haiyunPhasePorches) {
      expect(game.walkTo(stop, -yaw, pitch)).toBe(true);
      const approach = { x: door.x + Math.sin(yaw) * 0.8, z: door.z + Math.cos(yaw) * 0.8 };
      walk(game, approach);
      expect(game.footSupport?.floor).toBe(0);
      expect(game.height).toBeGreaterThan(top - 0.2);
      expect(game.height).toBeLessThanOrEqual(top + 0.01);
      walk(game, stop);
    }

    const southHall = haiyunPhasePorches.find(({ id }) => id === "N06")!;
    const { apron, crest, lanes, perch, sill } = sportsSouthEntrance;
    expect(game.walkTo({ x: 758, z: 305.59 }, 0)).toBe(true);
    walk(game, southHall.walk, true);
    walk(game, sportsSouthPoint(0, perch));
    expect(game.height).toBeCloseTo(sill, 3);
    for (const lane of [lanes[2], lanes[0]]) {
      walk(game, sportsSouthPoint(lane, perch));
      expect(game.height).toBeCloseTo(sill, 3);
    }
    walk(game, sportsSouthPoint(0, crest + 0.5));
    walk(game, sportsSouthPoint(2.3, apron));

    // The former right-edge stall happened on a straight path on this lane.
    const rightRoad = { x: sportsSouthPoint(lanes[2], 0).x, z: 305.59 };
    expect(game.walkTo(rightRoad, 0)).toBe(true);
    walk(game, sportsSouthPoint(lanes[2], perch), true);
    expect(game.height).toBeCloseTo(sill, 3);
    walk(game, rightRoad, true);
  });
}
