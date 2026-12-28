import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import {
  haiyunBlockApproach,
  haiyunBlockLocationAt,
  haiyunBlockReference,
  haiyunBlockTarget,
} from "../src/pages/home/haiyun-block-presentation";
import { worldSections } from "../src/pages/home/scenery";

const records = [
  ["seaside-N03", "N03", 932, 208],
  ["seaside-N10", "P488", 768, 462],
  ["seaside-N11", "P489", 720, 505],
  ["east-1", "P437", 906, 486],
  ["east-3", "P438", 840, 472],
  ["east-5", "P439", 778, 400],
] as const;

function campus(high: boolean) {
  const game = new Game();
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (value, key) => Reflect.get(value, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Use the active district's real walls, approach paths, and collision index.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("the six labels preserve catalog identity and explicitly describe exterior references", () => {
  for (const [key, code, x, z] of records) {
    const site = siteById(key)!;
    const reference = haiyunBlockReference(key)!;
    const approach = haiyunBlockApproach(key)!;
    const target = haiyunBlockTarget(key)!;
    expect([site.key, site.x, site.z]).toEqual([key, x, z]);
    expect(reference.code).toBe(code);
    expect(reference.aliases).toContain(site.name);
    expect(reference.aliases).toContain(code);
    expect(reference.displayName).toContain("外");
    expect(reference.displayName).not.toContain(code);
    expect(reference.access.hint).toContain("待核");
    expect(target.name).toBe(reference.displayName);
    expect(target.key).toBe(key);
    expect(target.surface).toBe("ground");
    expect(target.entrance).toBeUndefined();
    expect([target.x, target.z]).toEqual(approach.walk);
    expect([target.lookAt?.x, target.lookAt?.z]).toEqual(approach.look);
  }
  for (const key of ["b510628", "b504595", "b390029", "east-2", "north-3"]) {
    expect(haiyunBlockReference(key)).toBeUndefined();
    expect(haiyunBlockTarget(key)).toBeUndefined();
  }
});

for (const high of [false, true]) {
  test(`location cues stay on the verified exterior side · high=${high}`, () => {
    const game = campus(high);
    for (const [key] of records) {
      const { x, z } = haiyunBlockTarget(key)!;
      game.player = { x, z, yaw: 1.23 };
      game.view = -1.2;
      game.pitch = 0.23;
      expect(haiyunBlockLocationAt(game)?.key).toBe(key);
      expect(game.view).toBe(-1.2);
      expect(game.pitch).toBe(0.23);
      expect(haiyunBlockLocationAt(game)?.hint).toBe(haiyunBlockReference(key)?.access.hint);
    }
    for (const [x, z] of [
      [944.01, 167.56], // the original N03 roadside prompt across the north fence
      [722.08, 461.59], // N11 is still separated by the research slope and fence
      [887.77, 471.58], // the old P437 wall-corner pose
      [789.99, 416.87], // the opposite window wall of P439
    ]) {
      game.player = { x: x!, z: z!, yaw: 0 };
      expect(haiyunBlockLocationAt(game)).toBeUndefined();
    }
  });
}

test("a nearby blocked or unloaded reference cannot provide the walking label", () => {
  const game = new Game();
  const { x, z } = haiyunBlockTarget("seaside-N11")!;
  game.player = { x: x + 2.6, z, yaw: 0 };
  expect(haiyunBlockLocationAt(game)?.key).toBe("seaside-N11");
  game.obstacles = [{ x: x + 1.2, z, w: 0.2, d: 6, height: 2 }];
  expect(haiyunBlockLocationAt(game)).toBeUndefined();
  game.obstacles = [];
  game.biking = true;
  expect(haiyunBlockLocationAt(game)).toBeUndefined();
  game.biking = false;
  game.loadedAt = (p) => p.x !== x;
  expect(haiyunBlockLocationAt(game)).toBeUndefined();
});
