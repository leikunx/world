import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { byKey, sites } from "../../backend-service/social-sites";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { furongOneDoor, furongOneDoorAt, furongOneKey } from "../src/pages/home/furong-one";
import { arcadeVisit, furongHouses } from "../src/pages/home/furong-plan";
import { angleDiff, distance, Game, type Point } from "../src/pages/home/game";
import {
  isLocationOnlyNumberedBuilding,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";
import { terrainHeight } from "../src/pages/home/relief";
import { worldSections } from "../src/pages/home/scenery";
import { routes } from "../src/pages/home/stamp-book";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const approaches = [
  ["湖东", -529.04, -234.13, -2.299963],
  ["坡脚", -611.78, -60.9, 0],
  ["坡顶", -585.85, 0.85, 0],
  ["原评折返点", -594.6, -11.5, -0.573613],
] as const;
const records = [
  ["osm-155906953", "06953", -405.25, -26.89, -419.7, 24.5],
  ["osm-152570674", "70674", -526.12, 102.66, -483.4, 42.1],
] as const;

function fixture(high: boolean) {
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
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain the normal world loader, including the stairs and foreground planting.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function lanternAndDoorPoints() {
  const [x, z, yaw, , depth] = furongHouses[0];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const base = terrainHeight(x, z);
  const at = (u: number, v: number, h: number) =>
    new Vector3(x + c * u + s * (depth / 2 + v), base + h, z - s * u + c * (depth / 2 + v));
  return [
    at(-2.15, 0.94, 0.43),
    at(2.15, 0.94, 0.43),
    at(0, 1.21, 3.65),
    at(-2.86, 1.73, 3.25),
    at(2.86, 1.73, 3.25),
  ];
}

function checkFrame(game: Game, label: string) {
  const features = lanternAndDoorPoints();
  for (const first of [false, true]) {
    game.firstPerson = first;
    for (const aspect of [1360 / 800, 390 / 844]) {
      const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 120; i++) follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      for (const feature of features) {
        const point = feature.clone().project(camera);
        expect(Math.max(Math.abs(point.x), Math.abs(point.y)), label).toBeLessThan(0.95);
        expect(Math.abs(point.z), label).toBeLessThan(1);
        for (let i = 1; i < 18; i++) {
          const ray = camera.position.clone().lerp(feature, i / 20);
          const h = ray.y - terrainHeight(ray.x, ray.z);
          expect(game.solid(ray.x, ray.z, 0.02, h), label).toBe(false);
        }
      }
    }
  }
  game.firstPerson = false;
}

function followTo(game: Game, target: Point, label: string) {
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
  expect(guide.state, label).toBe("ready");
  guide.toggleFollow();
  for (let i = 0; i < 4800 && guide.following && distance(game.player, target) >= 0.4; i++) {
    const move = guide.steer(0, 1, dt, true);
    game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
    guide.update();
  }
  expect(guide.following, label).toBe(true);
  expect(distance(game.player, target), label).toBeLessThan(0.4);
  guide.dispose();
}

test("ordinary Furong 1 searches offer the precise lantern arch visit", () => {
  const place = searchPlaces("芙蓉1", "")[0]!;
  expect(place.key).toBe(furongOneKey);
  expect(place.access).toEqual(furongOneDoor.access);
  const target = walkTarget(place);
  expect([target.x, target.z]).toEqual(furongOneDoor.walk);
  expect([target.entrance?.x, target.entrance?.z]).toEqual(furongOneDoor.look);
  expect(target.arrivalHint).toBe(furongOneDoor.access.hint);
  for (const alias of ["芙蓉1连廊", "芙蓉1号楼连廊"]) {
    expect(searchPlaces(alias, "").map(({ key }) => key)).toContain(furongOneKey);
  }
});

test("the Furong 1 door name covers the forecourt without claiming the arcade or grove", () => {
  const [arcadeX, arcadeZ] = arcadeVisit(furongOneKey)!.walk;
  const [x, z] = furongHouses[0];
  expect(furongOneDoorAt(...furongOneDoor.walk)).toBe(furongOneKey);
  expect(furongOneDoorAt(-571.69, -106.88)).toBe(furongOneKey);
  expect(furongOneDoorAt(arcadeX!, arcadeZ!)).toBeUndefined();
  expect(furongOneDoorAt(-611.78, -60.9)).toBeUndefined();
  expect(furongOneDoorAt(x, z)).toBeUndefined();
});

test("the two numbered exteriors keep their IDs, old marks and map directions", () => {
  const saved = new Set(records.map(([key]) => key));
  const collection = passportCollection(sites, saved);
  expect(collection.referenceCollected).toBe(2);
  expect(collection.mainCollected).toBe(0);
  for (const [key, number, , , x, z] of records) {
    const site = byKey.get(key)!;
    expect(collection.references).toContain(site);
    expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
    expect(routes.flatMap((route) => route.sites)).not.toContain(site);
    for (const query of [number, key.slice(4)]) {
      const place = searchPlaces(query, "").find((result) => result.key === key)!;
      expect(place.displayName).toBe("思明建筑 · " + number);
      expect(place.access?.label).toBe("楼外记录 · 楼名待核");
      expect(place.noStamp).toBe(true);
      const target = walkTarget(place);
      expect(target).toMatchObject({ key, x, z, outlineCenter: { x: place.x, z: place.z } });
      expect(target.entrance).toBeUndefined();
    }
  }
});

for (const high of [false, true]) {
  test(`R13 outdoor walks reach the lanterns and numbered exteriors · high=${high}`, () => {
    const game = fixture(high);
    const [x, z] = furongOneDoor.walk;
    const [lookX, lookZ] = furongOneDoor.look;
    const feet = { x, z };
    const aim = { x: lookX, z: lookZ };
    expect(game.solid(x, z, 0.72)).toBe(false);
    for (const [label, x, z, yaw] of approaches) {
      expect(game.walkTo({ x, z }, yaw, 0.025), label).toBe(true);
      const start = { ...game.player };
      expect(distance(start, { x, z }), label).toBeLessThan(0.04);
      const count = game.relocations;
      followTo(game, feet, label);
      // Turn off following rotation as in the review, then recenter at the door.
      game.faceArrival(aim, 0, furongOneDoor.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      const bearing = Math.atan2(aim.x - game.player.x, game.player.z - aim.z);
      expect(Math.abs(angleDiff(game.view, bearing)), label).toBeLessThan(0.08);
      expect(furongOneDoorAt(game.player.x, game.player.z), label).toBe(furongOneKey);
      expect(game.walkingOnGround, label).toBe(true);
      expect(game.relocations, label).toBe(count);
      checkFrame(game, label);

      const turned = (game.view += 0.8);
      game.manualView = 1;
      for (let i = 0; i < 30; i++) game.tick(dt, 0, 0, false, false);
      expect(game.view, label).toBe(turned);
      game.manualView = 0;
      followTo(game, start, `返回${label}`);
      expect(game.relocations, label).toBe(count);
    }

    for (const [key, number, x, z] of records) {
      const place = searchPlaces(number, "").find((result) => result.key === key)!;
      const target = walkTarget(place);
      expect(game.solid(target.x, target.z, 0.72), number).toBe(false);
      expect(game.walkTo({ x, z }, 0), number).toBe(true);
      const count = game.relocations;
      followTo(game, target, number);
      expect(game.relocations, number).toBe(count);
    }
  }, 15000);
}
