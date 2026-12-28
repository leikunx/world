import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furongHomeAt, furongHomeVisit } from "../src/pages/home/furong-homes";
import { distance, Game, type Point } from "../src/pages/home/game";
import { map, type Pair } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "../src/pages/home/porch-plan";
import {
  along,
  campusBank,
  galleryEntry,
  rows,
  shopEntrance,
  shopFront,
} from "../src/pages/home/public-places";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const seven = furongHomeVisit("b389920")!;
const five = furongHomeVisit("b389897")!;
const six = furongHomeVisit("b389914")!;
const point = ([x, z]: Pair) => ({ x, z });
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

const lot = 560033607;
const outline = map.buildings.find(([id]) => id === lot)![2];
const face = frontagePlan(outline, bayWidth(lot), lot).find(
  (candidate) => candidate.entry && Math.cos(candidate.yaw) > 0,
)!;
const door = publicPorch(lot, face)!;
const atPorch = (u: number, v: number) => along(face, door + u, v);
type Home = NonNullable<ReturnType<typeof furongHomeVisit>>;

function district(high: boolean) {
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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const game = new Game();
  const scene = new Scene();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Load the same walking surfaces and collision index as gameplay.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { game, scene };
}

function walk(game: Game, start: Pair, home: Home) {
  const target = { ...point(home.walk), entrance: point(home.look), pitch: home.pitch };
  expect(game.walkTo(point(start), 5.27, 0.025)).toBe(true);
  const relocation = game.relocations;
  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, home.name).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 4200 && guide.following && distance(game.player, target) >= 0.4; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      if (i % 5 === 0) guide.update();
    }
  } finally {
    guide.dispose();
  }
  expect(distance(game.player, target), home.name).toBeLessThan(0.4);
  expect(furongHomeAt(game.player.x, game.player.z)).toBe(home.key);
  expect(game.relocations).toBe(relocation);
}

function checkFraming(game: Game, scene: Scene, home: Home, marks: Vector3[]) {
  const stop = point(home.walk);
  const look = point(home.look);
  expect(game.walkTo(stop, heading(stop, look), home.pitch)).toBe(true);
  for (const aspect of [1360 / 800, 390 / 844]) {
    for (const firstPerson of [true, false]) {
      game.firstPerson = firstPerson;
      const camera = new PerspectiveCamera(61, aspect, 0.19, 300);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld(true);
      for (const mark of marks) {
        const label =
          home.name +
          " " +
          mark
            .toArray()
            .map((v) => v.toFixed(2))
            .join(", ");
        const projection = mark.clone().project(camera);
        expect(Math.max(Math.abs(projection.x), Math.abs(projection.y)), label).toBeLessThan(0.97);
        expect(Math.abs(projection.z), label).toBeLessThan(1);
        const ray = mark.clone().sub(camera.position);
        const cast = new Raycaster(
          camera.position,
          ray.clone().normalize(),
          0.19,
          ray.length() - 0.11,
        );
        expect(cast.intersectObjects(scene.children, true)[0], label).toBeUndefined();
      }
    }
  }
  game.firstPerson = false;
}

function mark([x, z]: Pair, height: number) {
  return new Vector3(x, height, z);
}

test("Furong residential arrivals stay separate from the street and store entrances", () => {
  for (const home of [five, six]) {
    const row = rows.find(({ building }) => building === home.key)!;
    const gallery = galleryEntry(row);
    expect(home.walk).toEqual(along(row, gallery.u, gallery.approach));
    expect(furongHomeAt(...home.walk)).toBe(home.key);
    expect(furongHomeAt(...along(row, gallery.u, 2.4))).toBe(home.key);
    expect(furongHomeAt(...along(row, gallery.u, shopFront - 0.35))).toBeUndefined();
    expect(furongHomeAt(...along(row, gallery.u, 8.5))).toBeUndefined();
    expect(home.access.hint).toContain("实景宿舍门位与开放情况待核");
    for (const unit of row.shops) {
      expect(furongHomeVisit(unit.key)).toBeUndefined();
      expect(furongHomeAt(...shopEntrance(unit.key)!.walk)).toBeUndefined();
      const bank = campusBank(unit.key);
      if (bank) {
        for (const position of [bank.street, bank.door, bank.inside, bank.counter])
          expect(furongHomeAt(...position)).toBeUndefined();
      }
    }
  }
  expect(furongHomeAt(...seven.walk)).toBe(seven.key);
  expect(furongHomeAt(...atPorch(0, 2.65))).toBe(seven.key);
  expect(furongHomeAt(...atPorch(0, 5.5))).toBeUndefined();
  expect(furongHomeAt(...atPorch(0, -0.5))).toBeUndefined();
  expect(seven.access.hint).toContain("游戏内双门关闭");
});

for (const high of [false, true]) {
  test(`Furong residential arrivals are walkable with readable exterior views · high=${high}`, async () => {
    const { game, scene } = district(high);
    const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
    const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
    gradeBuildings(model);
    scene.add(model);
    scene.updateMatrixWorld(true);

    // The report started on the road by Dezhen Hall.
    walk(game, [-353.77, 24.1], seven);
    walk(game, [-318.5, -9.2], seven);
    for (const [home, across] of [
      [five, six],
      [six, five],
    ] as const) {
      expect(game.solid(...home.walk, 0.72)).toBe(false);
      walk(game, seven.walk, home);
      walk(game, across.walk, home);
      const row = rows.find(({ building }) => building === home.key)!;
      const { u } = galleryEntry(row);
      const targets = [-0.8, 0, 0.8].map((offset) =>
        mark(along(row, u + offset, shopFront + 0.35), home.lookY),
      );
      checkFraming(game, scene, home, targets);
    }
    expect(game.solid(...seven.walk, 0.72)).toBe(false);
    const base = porchLevel({ ...face, door });
    checkFraming(game, scene, seven, [
      mark(atPorch(-0.8, 0.742), base + 1.65),
      mark(atPorch(0.8, 0.742), base + 1.65),
      mark(atPorch(0, 2.372), base + 3.58),
      mark(atPorch(0, 2.6), base + 0.19),
    ]);

    const initial = point(seven.walk);
    expect(game.walkTo(initial, heading(initial, point(seven.look)), seven.pitch)).toBe(true);
    game.manualView = 100;
    const relocation = game.relocations;
    // Repeat the reviewer's forward and reverse durations after the new arrival.
    for (let i = 0; i < 85; i++) game.tick(dt, 0, 1, false, false);
    expect(game.footSupport?.deck.count).toBe(3);
    const forward = { ...game.player };
    expect(distance(forward, initial)).toBeGreaterThan(5);
    for (let i = 0; i < 97; i++) game.tick(dt, 0, -1, false, false);
    expect(distance(game.player, forward)).toBeGreaterThan(5);
    expect(game.footSupport).toBeUndefined();
    expect(game.relocations).toBe(relocation);

    const stair = point(atPorch(0, 2.55));
    expect(game.walkTo(stair, -face.yaw, 0)).toBe(true);
    for (let i = 0; i < 120; i++) game.tick(dt, 0, 1, false, false);
    expect(distance(game.player, point(atPorch(0, 1.05)))).toBeLessThan(0.16);
    expect(game.solid(...atPorch(0, 0.7), 0.34)).toBe(true);
    expect(game.solid(...atPorch(1, 4.89), 0.34)).toBe(true);
  });
}
