import { expect, test } from "bun:test";
import { CanvasTexture, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { around, byKey, metres, stampRange } from "../../backend-service/social-sites";
import { matchingCafes, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game, groundLevel } from "../src/pages/home/game";
import {
  chengzhiCafe,
  chengzhiCafeExterior,
  nanguangParcelReference,
  nanguangRestroomExterior,
  nanguangRestroomReference,
} from "../src/pages/home/nanguang-services";
import { worldSections } from "../src/pages/home/scenery";
import { walkingRoute } from "../src/pages/home/walking-route";

function prepareWorld(high: boolean) {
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
  const scene = new Scene();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Use the same collision registration as the normal scene.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  scene.updateMatrixWorld(true);
  return { game, scene };
}

const resultKeys = (query: string, category = "") =>
  searchPlaces(query, category).map(({ key }) => key);

test("the Nanguang parcel record keeps both names, the source dates and its map pin", () => {
  for (const query of ["南光鸟箱", "南光鸟箱驿站", "南光快递驿站"])
    expect(resultKeys(query, "邮局物流")).toEqual([nanguangParcelReference.key]);

  const [record] = searchPlaces("南光鸟箱驿站", "邮局物流");
  expect(record).toMatchObject({
    ...nanguangParcelReference,
    name: "南光鸟箱",
    kind: "邮局物流",
    x: -422.8,
    z: -44.6,
  });
  expect(record!.access?.hint).toContain("南光餐厅旁");
  expect(record!.origin?.label).toContain("2024-08-22");
  expect(nanguangParcelReference.additionalOrigin.label).toContain("2026-12-21");
});

test("the restroom pin leads to the outdoor junction with no facility or building stamp", () => {
  for (const query of ["南光公厕", "南光卫生间", "南光六公厕"])
    expect(resultKeys(query, "公厕")).toEqual([nanguangRestroomReference.key]);

  const [place] = searchPlaces("南光公厕", "公厕");
  expect(place).toMatchObject({
    ...nanguangRestroomReference,
    kind: "公厕",
    x: -455.1,
    z: -68.4,
  });
  const start = walkStart(place!);
  expect(start).toMatchObject({ x: nanguangRestroomExterior.x, z: nanguangRestroomExterior.z });
  for (const walking of [false, true]) {
    const target = walkTarget(place!, walking);
    expect(target).toMatchObject(nanguangRestroomExterior);
    expect(target.entrance).toBeUndefined();
    expect(target.reference).toEqual({
      label: "南光六外侧路口",
      hint: "实际公厕入口和可用情况待核",
      hideStamp: true,
    });
  }
});

test("the Chengzhi café query selects the dated record on the original building pin", () => {
  const { parentKey } = chengzhiCafe;
  for (const query of [chengzhiCafe.name, ...chengzhiCafe.aliases]) {
    expect(resultKeys(query)).toEqual([parentKey]);
    expect(matchingCafes(parentKey, query)).toEqual([chengzhiCafe]);
  }
  expect(matchingCafes(parentKey, "成智楼")).toEqual([]);
  expect(chengzhiCafe.origin.label).toContain("2012-03-13");
  expect(chengzhiCafe.hint).toContain("营业状态待核");
  expect(chengzhiCafeExterior.reference).toEqual({
    label: "成智楼外参考点",
    hint: "咖啡厅门面、入口、视野和营业状态待核",
    hideStamp: true,
  });
  expect(Object.hasOwn(chengzhiCafeExterior, "entrance")).toBe(false);
});

test("both references have walkable model approaches and visible outdoor bearings", () => {
  const reviewerBankExit = { x: -450.68, z: -85.07, yaw: 6.9 };
  const reviewerChengzhiStart = { x: -527.17, z: 41.84, yaw: 0.58 };
  const stops = [
    { origin: reviewerBankExit, target: nanguangRestroomExterior },
    { origin: reviewerChengzhiStart, target: chengzhiCafeExterior },
  ];
  for (const high of [false, true]) {
    const { game, scene } = prepareWorld(high);
    for (const { origin, target } of stops) {
      const { x, z, lookAt } = target;
      expect(game.walkTo(origin, origin.yaw)).toBe(true);
      expect(game.player).toMatchObject({ x: origin.x, z: origin.z });
      const route = walkingRoute(game, target);
      let step = route.next();
      while (!step.done) step = route.next();
      expect(step.value?.at(-1), target.name).toMatchObject({ x, z });
      expect(game.solid(x, z, 0.72), target.name).toBe(false);
      const yaw = Math.atan2(lookAt.x - x, z - lookAt.z);
      expect(game.walkTo(target, yaw, target.pitch)).toBe(true);
      expect(game.player).toMatchObject({ x, z });
      expect(game.walkingOnGround).toBe(true);

      const aim = new Vector3(lookAt.x, groundLevel(lookAt.x, lookAt.z) + 1.65, lookAt.z);
      for (const firstPerson of [false, true]) {
        game.firstPerson = firstPerson;
        const camera = new PerspectiveCamera(61, 390 / 844, 0.19, 2400);
        follow(game, camera, chaseState({ matches: false }), 1 / 60);
        camera.updateMatrixWorld();
        const screen = aim.clone().project(camera);
        expect(Math.abs(screen.x), target.name).toBeLessThan(1);
        expect(Math.abs(screen.y), target.name).toBeLessThan(1);
        expect(Math.abs(screen.z), target.name).toBeLessThan(1);
        const sight = aim.clone().sub(camera.position);
        const ray = new Raycaster(
          camera.position,
          sight.clone().normalize(),
          0,
          sight.length() - 0.06,
        );
        expect(ray.intersectObjects(scene.children, true), target.name).toHaveLength(0);
      }
    }
  }
});

test("the reference suppresses stamps even when a nearby building is in range", () => {
  for (const [target, stampKey] of [
    [nanguangRestroomExterior, "b382456"],
    [chengzhiCafeExterior, "b382432"],
  ] as const) {
    const { x, z } = target;
    const point = { x, z, y: groundLevel(x, z) };
    const site = byKey.get(stampKey)!;
    expect(around(point).map((entry) => entry.site)).toContain(site);
    expect(metres(site, point)).toBeLessThan(stampRange);
    expect(target.reference.hideStamp).toBe(true);
  }
});
