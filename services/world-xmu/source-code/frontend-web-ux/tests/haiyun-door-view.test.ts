import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { angleDiff, Game } from "../src/pages/home/game";
import { haiyunDiningTarget } from "../src/pages/home/haiyun-dining-address";
import {
  createHaiyunDoorView,
  haiyunDoorViewAt,
  isHaiyunDoorViewKey,
  lookAtHaiyunDoor,
} from "../src/pages/home/haiyun-door-view";
import { haiyunWingForKey, haiyunWings } from "../src/pages/home/haiyun-wings";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";

const secondHall = haiyunDiningTarget("b390043")!;
const courtPairs = [
  ["haiyun-7", "hy-3"],
  ["haiyun-8", "hy-27"],
] as const;

function withDocument(value: object, run: () => void) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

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
  withDocument({ createElement: () => canvas }, () => {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Use the active district's real doorway, stair and fence collision surfaces.
    }
  });
  return game;
}

for (const high of [false, true]) {
  test(`the modeled doors are selectable from their own approaches · high=${high}`, () => {
    const game = campus(high);
    for (const { key, approach, door } of haiyunWings) {
      game.player = { ...approach, yaw: -2.75 };
      game.view = -2.95;
      game.pitch = 0.12;
      expect(isHaiyunDoorViewKey(key)).toBe(true);
      expect(haiyunDoorViewAt(game)?.key).toBe(key);
      expect(haiyunDoorViewAt(game, key)?.door).toEqual(door);
      expect(game.view).toBe(-2.95);
      expect(game.pitch).toBe(0.12);
    }
    for (const [main, side] of courtPairs) {
      const a = haiyunWingForKey(main)!.approach;
      const b = haiyunWingForKey(side)!.approach;
      game.player = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: 0 };
      expect(haiyunDoorViewAt(game)).toBeUndefined();
      expect(haiyunDoorViewAt(game, main)).toBeUndefined();
      game.player = { x: a.x * 0.58 + b.x * 0.42, z: a.z * 0.58 + b.z * 0.42, yaw: 0 };
      expect(haiyunDoorViewAt(game, main)?.key).toBe(main);
      game.player = { ...b, yaw: 0 };
      expect(haiyunDoorViewAt(game, main)?.key).toBe(side);
    }
    for (const [x, z, stale] of [
      [953.69, -499.11, "hy-18"],
      [942.19, -512.76, "p1585150"],
      [974.09, -477.97, "haiyun-3"],
      [1217.57, -392.89, "hy-27"],
      [1197.28, -453.17, "hy-3"],
      [1270.94, -454.04, "b390043"],
    ] as const) {
      game.player = { x, z, yaw: 0 };
      expect(haiyunDoorViewAt(game, stale)).toBeUndefined();
    }
    for (const point of [secondHall, { x: 1271.5, z: -437.88 }]) {
      game.player = { x: point.x, z: point.z, yaw: 0 };
      expect(haiyunDoorViewAt(game, "p389992")?.key).toBe("b390043");
      expect(haiyunDoorViewAt(game)?.door).toEqual(secondHall.entrance);
    }
    game.loadedAt = () => false;
    expect(haiyunDoorViewAt(game, "b390043")).toBeUndefined();
  });
}

test("an explicit look frames the right entrance without moving the player", () => {
  const game = campus(false);
  const entrances = [...courtPairs.flat(), "haiyun-1", "hy-18", "haiyun-3", "hy-22"];
  const poses = entrances.map((key) => {
    const { approach, door, block } = haiyunWingForKey(key)!;
    const [x, z, yaw] = block;
    const base = terrainHeight(x, z);
    return {
      key,
      approach,
      sign: new Vector3(door.x + Math.sin(yaw) * 0.39, base + 3.03, door.z + Math.cos(yaw) * 0.39),
      threshold: new Vector3(door.x, base + 0.25, door.z),
    };
  });
  poses.push({
    key: secondHall.key,
    approach: secondHall,
    sign: new Vector3(secondHall.entrance.x, 20.5 + 5.62, secondHall.entrance.z + 2.501),
    threshold: new Vector3(secondHall.entrance.x, 20.5 + 0.25, secondHall.entrance.z),
  });
  for (const { key, approach, sign, threshold } of poses) {
    for (const firstPerson of [false, true]) {
      game.player = { x: approach.x, z: approach.z, yaw: 2.7 };
      game.firstPerson = firstPerson;
      game.view = 2.85;
      game.pitch = 0.23;
      game.manualView = 1.8;
      const before = { ...game.player };
      const relocations = game.relocations;
      const stamp = game.stampArrival;
      expect(lookAtHaiyunDoor(game, key)).toBe(true);
      expect(game.player).toEqual(before);
      expect(game.relocations).toBe(relocations);
      expect(game.stampArrival).toBe(stamp);
      expect(game.firstPerson).toBe(firstPerson);
      const yaw = Math.atan2(threshold.x - approach.x, approach.z - threshold.z);
      expect(Math.abs(angleDiff(game.view, yaw))).toBeLessThan(1e-9);
      for (const aspect of [16 / 9, 9 / 16]) {
        const camera = new PerspectiveCamera(61, aspect, 0.12, 2400);
        const chase = chaseState({ matches: aspect < 1 });
        for (let i = 0; i < 40; i++) follow(game, camera, chase, 1 / 60);
        camera.updateMatrixWorld();
        for (const point of [sign, threshold]) {
          const projected = point.clone().project(camera);
          expect(Math.abs(projected.x)).toBeLessThan(0.4);
          expect(Math.abs(projected.y)).toBeLessThan(0.9);
          expect(Math.abs(projected.z)).toBeLessThan(1);
        }
      }
      game.view += 0.41;
      game.pitch += 0.09;
      const manual = [game.view, game.pitch];
      game.tick(1 / 60, 0, 0, false, false);
      expect([game.view, game.pitch]).toEqual(manual);
    }
  }
});

test("an approach blocked after the HUD renders cannot activate a stale button", () => {
  const game = new Game();
  const button = {
    dataset: {} as Record<string, string>,
    title: "",
    hidden: false,
    onclick: () => {},
    onkeydown: (_event: Pick<KeyboardEvent, "code" | "stopPropagation">) => {},
    removeAttribute() {},
  };
  const parent = { append() {} } as unknown as HTMLElement;
  const wing = haiyunWingForKey("haiyun-8")!;
  game.player = { ...wing.approach, yaw: 0 };
  game.view = 0.5;
  let wakes = 0;
  withDocument({ createElement: () => button, querySelector: () => null }, () => {
    const hud = createHaiyunDoorView(game, parent, () => wakes++);
    expect(button.hidden).toBe(true);
    hud.update(true, wing.key);
    expect(button.hidden).toBe(false);
    expect(button.dataset.entrance).toBe(wing.key);
    expect(game.view).toBe(0.5);
    let stopped = 0;
    button.onkeydown({ code: "Space", stopPropagation: () => stopped++ });
    expect(stopped).toBe(1);
    game.obstacles = [
      {
        x: (wing.approach.x + wing.door.x) / 2,
        z: (wing.approach.z + wing.door.z) / 2,
        w: 0.3,
        d: 0.3,
        height: 2.1,
      },
    ];
    button.onclick();
    expect(game.view).toBe(0.5);
    expect(button.hidden).toBe(true);
    expect(wakes).toBe(0);
    game.obstacles = [];
    hud.update(true, wing.key);
    button.onclick();
    expect(game.view).not.toBe(0.5);
    expect(wakes).toBe(1);
    hud.update(false, wing.key);
    expect(button.hidden).toBe(true);
  });
});

test("the prompt is exclusive to the two allowed aliases and walkable entrances", () => {
  const game = new Game();
  game.player = { x: secondHall.x, z: secondHall.z, yaw: 0 };
  expect(isHaiyunDoorViewKey(secondHall.key)).toBe(true);
  expect(isHaiyunDoorViewKey("p389992")).toBe(true);
  for (const key of [undefined, "b390040", "p389991", "haiyun-library"])
    expect(isHaiyunDoorViewKey(key)).toBe(false);
  game.biking = true;
  expect(haiyunDoorViewAt(game)).toBeUndefined();
  expect(lookAtHaiyunDoor(game, secondHall.key)).toBe(false);
  game.biking = false;
  game.driving = true;
  expect(haiyunDoorViewAt(game)).toBeUndefined();
});
