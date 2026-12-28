import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { northGate, northHousing } from "../src/pages/home/east-plan";
import { distance, Game } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { housingWalk } from "../src/pages/home/haiyun-housing";
import { northMeeting } from "../src/pages/home/north-meetings";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

test("each numbered meeting faces its own front porch and preserves the existing area tour stop", () => {
  expect(northHousing).toHaveLength(13);
  expect(northMeeting(-1)).toBeUndefined();
  expect(northMeeting(13)).toBeUndefined();
  const established = northMeeting(2)!;
  expect([established.x, established.z]).toEqual(housingWalk);
  for (const [index, [x, z, yaw, , depth]] of northHousing.entries()) {
    const point = northMeeting(index)!;
    const dx = Math.sin(yaw);
    const dz = Math.cos(yaw);
    const outward = (point.lookX - x) * dx + (point.lookZ - z) * dz;
    const alongFace = (point.lookX - x) * dz - (point.lookZ - z) * dx;
    const approach = (point.x - point.lookX) * dx + (point.z - point.lookZ) * dz;
    expect(alongFace).toBeCloseTo(0, 5);
    expect(outward).toBeGreaterThan(depth / 2);
    expect(approach).toBeGreaterThan(2.5);
    expect(approach).toBeLessThan(7);
    expect((point.x - point.lookX) * dz - (point.z - point.lookZ) * dx).toBeCloseTo(0, 5);
  }
});

function residentialScene() {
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
    for (const _ of worldSections(new Scene(), game, false, new CanvasTexture(canvas))) {
      // Load the same planted obstacles, thresholds and gates as the game.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("all residential meeting spots are walkable from the north gate", () => {
  const game = residentialScene();
  const origin = gatePoint(northGate, 0, 6);
  const dt = 1 / 60;
  for (let index = 0; index < northHousing.length; index++) {
    const point = northMeeting(index)!;
    const label = "game building " + (index + 1);
    const entrance = { x: point.lookX, z: point.lookZ };
    expect(game.solid(point.x, point.z, 0.42), label).toBe(false);
    expect(game.walkTo(origin, northGate.yaw - Math.PI), label).toBe(true);
    expect(distance(game.player, origin), label).toBeLessThan(0.01);
    const relocations = game.relocations;

    const guide = new WalkingGuide(game, { x: point.x, z: point.z, entrance, pitch: -0.09 }, true);
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, label).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 4200 && guide.following && distance(game.player, point) >= 0.4; i++) {
      const steer = guide.steer(0, 1, dt, false);
      game.tick(dt, steer?.x ?? 0, steer?.y ?? 1, true, false);
      if (i % 5 === 0) guide.update();
    }
    guide.dispose();

    const bearing = Math.atan2(entrance.x - game.player.x, game.player.z - entrance.z);
    expect(distance(game.player, point), label).toBeLessThan(0.4);
    expect(Math.acos(Math.cos(game.view - bearing)), label).toBeLessThan(0.16);
    expect(game.relocations, label).toBe(relocations);
    expect(game.underground || !!game.footSupport?.floor, label).toBe(false);
  }
});
