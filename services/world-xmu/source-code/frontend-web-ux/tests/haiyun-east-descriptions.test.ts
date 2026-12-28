import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import {
  haiyunEastApproach,
  haiyunEastDescription,
  haiyunEastDirectionNote,
  haiyunEastLocationAt,
  haiyunEastTarget,
} from "../src/pages/home/haiyun-east-descriptions";
import { haiyunEastStops } from "../src/pages/home/haiyun-east-stops";
import { worldSections } from "../src/pages/home/scenery";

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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Generate the actual district collision and stair supports at each tier.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("nineteen exterior titles share the walking stops and retain old search IDs", () => {
  const titles = new Set<string>();
  for (const { key, id, walk, door } of haiyunEastStops) {
    const description = haiyunEastDescription(key)!;
    const approach = haiyunEastApproach(key)!;
    const target = haiyunEastTarget(key)!;
    const legacy = siteById(key);
    expect(legacy?.key).toBe(key);
    expect(description.aliases).toContain(id);
    expect(description.aliases).toContain(`海韵街区 · ${id}`);
    const number = Number(id.slice(1));
    expect(description.code).toBe(`P${number + 575}`);
    expect(description.aliases).toContain(description.code);
    expect(description.displayName).not.toMatch(/E\d+|P\d+/);
    expect(description.access.hint).toEndWith("实地楼名与通行待核。");
    expect(target.name).toBe(description.displayName);
    expect(target.entrance).toBeUndefined();
    expect(target.lookAt).toEqual(door);
    expect([target.x, target.z]).toEqual(approach.walk);
    expect(approach.walk).toEqual([walk.x, walk.z]);
    titles.add(description.displayName);
  }
  expect(titles.size).toBe(19);
  expect(haiyunEastDescription("seaside-E06")?.displayName).toBe("窄巷北口 · 横楼外");
  expect(haiyunEastDescription("seaside-E07")?.displayName).toBe("窄巷南口 · 西侧长楼外");
  expect(haiyunEastDescription("seaside-E08")?.displayName).toBe("窄巷南口 · 东侧长楼外");
  expect(haiyunEastDescription("seaside-E16")).toBeUndefined();
  expect(haiyunEastTarget("seaside-N11")).toBeUndefined();
});

for (const high of [false, true]) {
  test(`only the modeled front side receives a nearby location cue · high=${high}`, () => {
    const game = campus(high);
    for (const { key, walk, door, yaw, front } of haiyunEastStops) {
      game.pitch = 0.3;
      game.view = -1.5;
      game.player = { ...walk, yaw: 1.2 };
      expect(haiyunEastLocationAt(game)?.key).toBe(key);
      game.player = {
        x: door.x + Math.sin(yaw) * (front - 0.2),
        z: door.z + Math.cos(yaw) * (front - 0.2),
        yaw: 1.2,
      };
      expect(haiyunEastLocationAt(game)?.key).toBe(key);
      expect(game.view).toBe(-1.5);
      expect(game.pitch).toBe(0.3);
    }
    for (const [x, z] of [
      [1176.47, 304.78],
      [1185.04, 351.79],
      [1248.3, 388],
      [1156.18, 384.09],
      [1147.27, 390.33],
      [1146.7, 398.6],
      [1160.5, 399.1],
      [1146.71, 402.34],
      [1160.24, 401.04],
      [1298.31, 352.73],
      [1296.31, 513.98],
    ] as const) {
      game.player = { x, z, yaw: 0 };
      expect(haiyunEastLocationAt(game)).toBeUndefined();
    }
  });
}

test("a nearby obstacle, vehicle or unloaded front removes the cue", () => {
  const game = new Game();
  const { x, z } = haiyunEastTarget("seaside-E08")!;
  game.player = { x, z: z + 1.5, yaw: 0 };
  expect(haiyunEastLocationAt(game)?.key).toBe("seaside-E08");
  game.obstacles = [{ x, z: z + 0.75, w: 4, d: 0.2, height: 2 }];
  expect(haiyunEastLocationAt(game)).toBeUndefined();
  game.obstacles = [];
  game.biking = true;
  expect(haiyunEastLocationAt(game)).toBeUndefined();
  game.biking = false;
  game.loadedAt = (p) => p.z !== z;
  expect(haiyunEastLocationAt(game)).toBeUndefined();
});

test("P395 and P396 only add distinguishable direction notes", () => {
  expect(haiyunEastDirectionNote("osm-693346278")).toContain("砖红墙");
  expect(haiyunEastDirectionNote("osm-693346279")).toContain("浅色面砖");
  expect(haiyunEastDirectionNote("osm-693346280")).toBeUndefined();
  expect(haiyunEastTarget("osm-693346278")).toBeUndefined();
  expect(haiyunEastDescription("osm-693346279")).toBeUndefined();
});
