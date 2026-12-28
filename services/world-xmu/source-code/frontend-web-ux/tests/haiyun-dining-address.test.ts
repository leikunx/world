import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { arrivalFraming } from "../src/pages/home/atlas";
import { campusPlaces, walkStart } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { angleDiff, distance, Game } from "../src/pages/home/game";
import {
  canonicalHaiyunDiningKey,
  haiyunDiningAddress,
  haiyunDiningTarget,
} from "../src/pages/home/haiyun-dining-address";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const target = haiyunDiningTarget("b390040")!;
const libraryApron = { x: 1084, z: -265.75 };
const dt = 1 / 60;

function loadCampus(high: boolean) {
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
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Use the active district's real obstacles, terrain and entrance opening.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("098 keeps both university map records and uses one playable destination", () => {
  const records = campusPlaces.filter(({ key }) => canonicalHaiyunDiningKey(key) === target.key);
  expect(records.map(({ key }) => key).sort()).toEqual(["b390040", "p389991"]);
  expect(records.filter(({ key }) => canonicalHaiyunDiningKey(key) === key)).toHaveLength(1);
  expect(haiyunDiningTarget("p389991")).toEqual(target);
  for (const record of records) {
    const card = haiyunDiningAddress(record)!;
    expect(card.key).toBe(record.key);
    expect(card.name).toBe(record.name);
    expect(card.x).toBe(record.x);
    expect(card.z).toBe(record.z);
    expect(card.aliases).toContain("海韵一期餐厅");
    expect(card.aliases).toContain("p389991");
    expect(card.additionalOrigin?.url).toEndWith("/389991");
    expect(walkStart(card)).toEqual({ x: target.x, z: target.z, yaw: 0 });
  }
  for (const key of ["b390043", "p389992", "haiyun-dining"]) {
    expect(canonicalHaiyunDiningKey(key)).toBe(key);
    expect(haiyunDiningTarget(key)).toBeUndefined();
  }
});

for (const high of [false, true]) {
  test(`the library route arrives facing an open first-hall door · high=${high}`, () => {
    const game = loadCampus(high);
    expect(walkClear(game, target, { x: target.x, z: target.entrance.z - 4 })).toBe(true);
    for (const sprint of [false, true]) {
      expect(game.walkTo(libraryApron, Math.PI)).toBe(true);
      expect(distance(game.player, libraryApron)).toBeLessThan(0.01);
      const relocations = game.relocations;
      const guide = new WalkingGuide(game, target, true);
      try {
        for (let i = 0; i < 1500 && guide.state === "planning"; i++) guide.update();
        expect(guide.state).toBe("ready");
        guide.toggleFollow();
        for (
          let i = 0;
          i < 60 / dt && guide.following && distance(game.player, target) >= 0.4;
          i++
        ) {
          const movement = guide.steer(0, 1, dt, false);
          game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, sprint, false);
          if (i % 5 === 0) guide.update();
        }
      } finally {
        guide.dispose();
      }
      expect(distance(game.player, target)).toBeLessThan(0.4);
      const framing = arrivalFraming(target.key, game.firstPerson, target.pitch);
      game.faceArrival(target.entrance, framing.offset, framing.pitch!);
      for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
      const heading = Math.atan2(
        target.entrance.x - game.player.x,
        game.player.z - target.entrance.z,
      );
      expect(Math.abs(angleDiff(game.view, heading))).toBeLessThan(0.02);
      expect(distance(game.player, target)).toBeLessThan(0.55);
      expect(game.relocations).toBe(relocations);

      const door = new Vector3(target.entrance.x, game.height + 1.65, target.entrance.z);
      for (const aspect of [16 / 9, 9 / 16]) {
        const camera = new PerspectiveCamera(61, aspect, 0.12, 2400);
        const chase = chaseState({ matches: aspect < 1 });
        for (let i = 0; i < 30; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        const screen = door.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(0.25);
        expect(Math.abs(screen.y)).toBeLessThan(0.7);
        expect(Math.abs(screen.z)).toBeLessThan(1);
      }

      for (let i = 0; i < 2.8 / dt; i++) game.tick(dt, 0, 1, false, false);
      expect(game.player.z).toBeLessThan(target.entrance.z - 2);
      expect(Math.abs(game.player.x - target.entrance.x)).toBeLessThan(1.4);
      expect(game.relocations).toBe(relocations);
    }
  });
}
