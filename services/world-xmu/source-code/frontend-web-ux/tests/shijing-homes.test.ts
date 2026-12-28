import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Scene, Vector3 } from "three";
import { directoryPlaces, matchingService, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, type Point } from "../src/pages/home/game";
import { residenceArrival, residencePorch } from "../src/pages/home/residence-arrivals";
import { worldSections } from "../src/pages/home/scenery";
import {
  shijingHome,
  shijingHomeApproach,
  shijingHomeFronts,
  type ShijingHome,
} from "../src/pages/home/shijing-homes";

// Archived ground arrivals and the graded model's paired glass centers.
const reviewed = [
  ["b389931", -273.27, -57.95, 20.572],
  ["b389938", -198.54, -42.24, 28.933],
  ["b389942", -243.46, -77.12, 18.089],
  ["b389997", -255.72, -21.18, 30.88],
  ["b389999", -207.19, -28.24, 34.486],
  ["b390001", -156.61, -35.91, 36.688],
  ["b390004", -189.12, -0.16, 38.814],
  ["b390006", -151, 21.29, 40.077],
  ["b390008", -150.37, -58.53, 33.413],
] as const;
const dt = 1 / 60;
const point = ([x, z]: [number, number]) => ({ x, z });
const heading = (from: Point, to: Point) => Math.atan2(to.x - from.x, from.z - to.z);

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
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Use the published runtime walking surfaces and collision model.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function outside(home: ShijingHome, u: number, v: number) {
  const [x, z] = home.threshold;
  const s = Math.sin(home.yaw);
  const c = Math.cos(home.yaw);
  return { x: x + c * u + s * v, z: z - s * u + c * v };
}

test("the nine directory stops resolve only to their own exterior doorways", () => {
  for (const [key, x, z] of reviewed) {
    const home = shijingHome(key)!;
    expect(shijingHomeApproach(x, z)?.key).toBe(key);
    expect(shijingHomeApproach(...home.walk)).toBe(home);
    expect(residenceArrival(key)?.look).toEqual(home.threshold);
    expect(residencePorch(key)).toBe(home.access);
    expect(home.access.hint).toContain("游戏内宿舍门关闭");
    for (const p of [outside(home, 3.9, 4), outside(home, 0, 9), outside(home, 0, -0.3)])
      expect(shijingHomeApproach(p.x, p.z), key).toBeUndefined();
  }
  const pair = shijingHome("b390004")!;
  expect(pair.name).toBe("石井4-5");
  expect(pair.access.hint).toContain("4号与5号的独立门位待核");
  for (const key of ["p1585144", "场所-397", "C312", "397", "石井4", "石井5"])
    expect(shijingHome(key)).toBeUndefined();
  expect(shijingHomeApproach(-215.82, 3.25)).toBeUndefined();
  expect(shijingHomeApproach(-151.53, -45.21)).toBeUndefined();
});

test("directory walking targets use the door while the AED and service remain references", () => {
  expect(shijingHomeFronts().map(({ key }) => key)).toEqual(reviewed.map(([key]) => key));
  for (const home of shijingHomeFronts()) {
    const place = directoryPlaces.find(({ key }) => key === home.key)!;
    for (const direct of [true, false]) {
      const target = walkTarget(place, direct);
      expect(target).toMatchObject({
        ...point(home.walk),
        key: home.key,
        name: home.name,
        entrance: point(home.threshold),
        pitch: home.pitch,
        arrivalHint: home.access.hint,
      });
      expect(target.reference).toBeUndefined();
    }
  }
  const aed = directoryPlaces.find(({ key }) => key === "p1585144")!;
  expect(aed.kind).toBe("医疗");
  expect(walkTarget(aed, true)).toMatchObject({ x: -216.5, z: 3.3, key: aed.key });
  expect(walkTarget(aed, true).entrance).toBeUndefined();
  const service = matchingService("b389942", "石井片区便民服务站");
  expect(service?.label).toBe("服务站入口待核");
  expect(service?.exterior).toBeUndefined();
});

for (const high of [false, true]) {
  test(`the registered feet walk straight to each closed door and retreat · high=${high}`, () => {
    const game = district(high);
    for (const [key] of reviewed) {
      const home = shijingHome(key)!;
      const stop = point(home.walk);
      const target = point(home.threshold);
      const yaw = heading(stop, target);
      expect(game.walkTo(stop, yaw + 1.5, 0.025), key).toBe(true);
      expect(game.player).toMatchObject(stop);
      const moved = game.relocations;
      game.faceArrival(target, 0, home.pitch);
      for (let i = 0; i < 180; i++) game.tick(dt, 0, 0, false, false);
      expect(Math.cos(game.view - yaw), key).toBeGreaterThan(0.99999);
      expect(game.pitch, key).toBeCloseTo(home.pitch, 5);
      for (let i = 0; i < 210; i++) game.tick(dt, 0, 1, false, false);
      const stand = game.footSupport;
      const gap = Math.hypot(game.player.x - target.x, game.player.z - target.z);
      expect(stand?.floor, key).toBe(0);
      expect(gap, key).toBeGreaterThan(0.33);
      expect(gap, key).toBeLessThan(0.64);
      expect(shijingHomeApproach(game.player.x, game.player.z), key).toBe(home);
      const stopped = { ...game.player };
      for (let i = 0; i < 35; i++) game.tick(dt, 0, 1, false, false);
      expect(game.player, key).toEqual(stopped);
      for (let i = 0; i < 130; i++) game.tick(dt, 0, -1, false, false);
      expect(Math.hypot(game.player.x - target.x, game.player.z - target.z), key).toBeGreaterThan(
        4,
      );
      expect(game.relocations, key).toBe(moved);
    }
  });
}

test("arrival framing keeps both door leaves and the canopy line in frame", () => {
  const game = district(true);
  for (const [key, , , y] of reviewed) {
    const home = shijingHome(key)!;
    const stop = point(home.walk);
    const yaw = heading(stop, point(home.look));
    for (const aspect of [390 / 844, 1360 / 800]) {
      for (const eye of [true, false]) {
        expect(game.walkTo(stop, yaw, home.pitch), key).toBe(true);
        game.roomView = eye;
        const camera = new PerspectiveCamera(61, aspect, 0.19, 300);
        const chase = chaseState({ matches: false });
        for (let i = 0; i < 40; i++) follow(game, camera, chase, dt);
        camera.updateMatrixWorld(true);
        for (const u of [-1.2, 1.2]) {
          const { x, z } = outside(home, u, 0);
          for (const height of [y - 1.1, y + 1.49]) {
            const mark = new Vector3(x, height, z).project(camera);
            expect(Math.max(Math.abs(mark.x), Math.abs(mark.y)), key).toBeLessThan(0.98);
            expect(Math.abs(mark.z), key).toBeLessThan(1);
          }
        }
      }
    }
  }
});
