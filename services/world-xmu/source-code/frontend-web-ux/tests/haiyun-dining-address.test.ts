import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { arrivalFraming } from "../src/pages/home/atlas";
import { campusPlaces, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { angleDiff, distance, Game, type Point, type WalkTarget } from "../src/pages/home/game";
import {
  canonicalHaiyunDiningKey,
  haiyunDiningAddress,
  haiyunDiningTarget,
} from "../src/pages/home/haiyun-dining-address";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide } from "../src/pages/home/walking-route";

const target = haiyunDiningTarget("b390040")!;
const secondTarget = haiyunDiningTarget("b390043")!;
const sevenExterior = { x: 1197.28, z: -453.17 };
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
  expect(canonicalHaiyunDiningKey("haiyun-dining")).toBe("haiyun-dining");
  expect(haiyunDiningTarget("haiyun-dining")).toBeUndefined();
});

test("099 search and university map records share a central entrance apart from 098", () => {
  const b = campusPlaces.find(({ key }) => key === "b390043")!;
  const p = campusPlaces.find(({ key }) => key === "p389992")!;
  expect(p.name).toBe("海韵二期餐厅");
  expect(b.additionalOrigin?.url).toEndWith("/389992");
  for (const place of [b, p]) {
    expect(walkTarget(place)).toEqual(secondTarget);
    expect(walkStart(place)).toEqual({ x: secondTarget.x, z: secondTarget.z, yaw: 0 });
  }
  for (const query of ["099", "海韵公寓第二餐厅", "海韵二期餐厅", "曾厝垵学生公寓2期食堂"]) {
    const match = searchPlaces(query, "餐饮")[0]!;
    expect(walkTarget(match), query).toEqual(secondTarget);
  }
  expect(walkTarget(searchPlaces("098", "餐饮")[0]!)).toEqual(target);
});

function followTo(
  game: Game,
  start: Point,
  destination: WalkTarget & { entrance: Point; pitch: number },
  sprint: boolean,
  yaw: number,
) {
  expect(game.walkTo(start, yaw)).toBe(true);
  expect(distance(game.player, start)).toBeLessThan(0.01);
  const relocations = game.relocations;
  const guide = new WalkingGuide(game, destination, true);
  try {
    for (let i = 0; i < 1500 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (
      let i = 0;
      i < 60 / dt && guide.following && distance(game.player, destination) >= 0.4;
      i++
    ) {
      const movement = guide.steer(0, 1, dt, false);
      game.tick(dt, movement?.x ?? 0, movement?.y ?? 1, sprint, false);
      if (i % 5 === 0) guide.update();
    }
  } finally {
    guide.dispose();
  }
  expect(distance(game.player, destination)).toBeLessThan(0.4);
  const frame = arrivalFraming(destination.key, game.firstPerson, destination.pitch);
  game.faceArrival(destination.entrance, frame.offset, frame.pitch!);
  for (let i = 0; i < 150; i++) game.tick(dt, 0, 0, false, false);
  const heading = Math.atan2(
    destination.entrance.x - game.player.x,
    game.player.z - destination.entrance.z,
  );
  expect(Math.abs(angleDiff(game.view, heading))).toBeLessThan(0.02);
  expect(distance(game.player, destination)).toBeLessThan(0.55);
  expect(game.relocations).toBe(relocations);
  return relocations;
}

for (const high of [false, true]) {
  test(`the library route arrives facing an open first-hall door · high=${high}`, () => {
    const game = loadCampus(high);
    expect(walkClear(game, target, { x: target.x, z: target.entrance.z - 4 })).toBe(true);
    for (const sprint of [false, true]) {
      const relocations = followTo(game, libraryApron, target, sprint, Math.PI);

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

for (const high of [false, true]) {
  test(`the route from 7 ends facing the second hall and its central aisle · high=${high}`, () => {
    const game = loadCampus(high);
    const { x, z } = secondTarget.entrance;
    expect(walkClear(game, secondTarget, { x, z: z - 10 })).toBe(true);
    const base = terrainHeight(x, z - 12);
    const landmarks = [
      new Vector3(x, base + 5.62, z + 2.501),
      new Vector3(x, base + 1.55, z + 0.1),
      new Vector3(x, base + 0.15, z + 3.525),
    ];
    for (const sprint of [false, true]) {
      const relocations = followTo(game, sevenExterior, secondTarget, sprint, -0.58917);
      for (const aspect of [16 / 9, 9 / 16]) {
        const camera = new PerspectiveCamera(61, aspect, 0.12, 2400);
        const chase = chaseState({ matches: aspect < 1 });
        for (let i = 0; i < 30; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld();
        for (const marker of landmarks) {
          const screen = marker.clone().project(camera);
          expect(Math.abs(screen.x)).toBeLessThan(0.18);
          expect(Math.abs(screen.y)).toBeLessThan(0.78);
          expect(Math.abs(screen.z)).toBeLessThan(1);
        }
      }
      for (let i = 0; i < 7 / dt && game.player.z > z - 10; i++) game.tick(dt, 0, 1, false, false);
      expect(game.player.z).toBeLessThan(z - 10);
      expect(Math.abs(game.player.x - x)).toBeLessThan(1.4);
      for (let i = 0; i < 7 / dt && game.player.z < secondTarget.z; i++)
        game.tick(dt, 0, -1, false, false);
      expect(game.player.z).toBeGreaterThan(secondTarget.z);
      expect(game.relocations).toBe(relocations);
    }
  });
}
