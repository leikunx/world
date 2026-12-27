import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import {
  around,
  byKey,
  metres,
  siteById,
  sites,
  stampRange,
} from "../../backend-service/social-sites";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import {
  dongyuanUnicomExterior,
  dongyuanUnicomReference,
} from "../src/pages/home/dongyuan-services";
import { distance, Game, groundLevel, type Point, type WalkTarget } from "../src/pages/home/game";
import { distanceToSegment, inside, map } from "../src/pages/home/geography";
import {
  isLocationOnlyNumberedBuilding,
  numberedBuildingReference,
  passportCollection,
} from "../src/pages/home/numbered-building-presentation";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const outlineKey = "osm-560033616";
const oldUnicom = { x: -317.46, z: -208.24, yaw: 2.75878 };
const oldComplex = { x: -330.15, z: -236.26, yaw: 0.47826 };
const oldFurong12 = { x: -359.07, z: -182.2, yaw: -1.64051 };
const at = (query: string) => searchPlaces(query, "")[0]!;

function model(high: boolean) {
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
      // Drain the normal procedural scene, including the retaining walls.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function followTo(game: Game, start: Point & { yaw: number }, target: WalkTarget) {
  expect(game.walkTo(start, start.yaw)).toBe(true);
  expect(game.player).toMatchObject({ x: start.x, z: start.z });
  const guide = new WalkingGuide(game, target, true);
  for (let i = 0; i < 1500 && guide.state === "planning"; i++) guide.update();
  expect(guide.state, target.name).toBe("ready");
  guide.toggleFollow();
  const previousRelocations = game.relocations;
  const dt = 1 / 60;
  for (let i = 0; i < 1800 && guide.following && distance(game.player, target) >= 0.4; i++) {
    const steer = guide.steer(0, 1, dt, false);
    game.tick(dt, steer?.x ?? 0, steer?.y ?? 1, true, false);
    if (i % 5 === 0) guide.update();
  }
  expect(distance(game.player, target), target.name).toBeLessThan(0.4);
  expect(game.walkingOnGround, target.name).toBe(true);
  expect(game.relocations, target.name).toBe(previousRelocations);
}

test("the Unicom listing stays separate from the historical dining hall stamp", () => {
  const service = at("联通营业厅");
  expect(service).toMatchObject({
    ...dongyuanUnicomReference,
    name: "联通营业厅",
    x: -314,
    z: -199.6,
  });
  expect(at("东苑联通")).toEqual(service);
  expect(searchPlaces("联通营业厅", "周边服务资料")).toEqual([service]);
  expect(service.access?.hint).toContain("2026 年厦大校图收录联通营业厅");
  expect(service.access?.hint).toContain("现行营业状态待核");

  const host = siteById(service.key);
  expect(host?.key).toBe("b389965");
  const reference = walkTarget(service);
  expect(reference).toMatchObject(dongyuanUnicomExterior);
  expect(walkTarget(service, true)).toEqual(reference);
  expect(reference.reference).toEqual({
    label: "东苑路矮挡墙北端参考点",
    hint: "联通营业厅门面、入口及现行营业状态待核",
    hideStamp: true,
  });
  expect(reference.entrance).toBeUndefined();
  const restaurant = walkTarget(at("东苑餐厅"));
  expect(restaurant.key).not.toBe(service.key);
  expect(distance(restaurant, reference)).toBeGreaterThan(15);
});

test("33616 keeps its passport identity while serving as a location clue", () => {
  const site = byKey.get(outlineKey)!;
  expect(site.name).toBe("思明建筑 · 33616");
  expect(isLocationOnlyNumberedBuilding(site)).toBe(true);
  const progress = passportCollection(sites, new Set([outlineKey]));
  expect(progress.references).toContain(site);
  expect(progress.referenceCollected).toBe(1);
  expect(progress.mainCollected).toBe(0);

  const reference = numberedBuildingReference(site)!;
  for (const query of [
    site.name,
    "33616",
    "560033616",
    reference.displayName,
    ...reference.aliases,
  ]) {
    const place = at(query);
    expect(place).toMatchObject({
      key: outlineKey,
      name: site.name,
      displayName: "东苑路 · 矮挡墙窗列外",
      noStamp: true,
      access: { label: "楼外记录 · 楼名待核", hint: reference.hint },
    });
    const target = walkTarget(place);
    expect(target).toMatchObject({
      x: -323,
      z: -202,
      lookAt: { x: -311.9, z: -206.1 },
      outlineCenter: { x: -298.1, z: -210.1 },
    });
    expect(target.entrance).toBeUndefined();
  }
});

test("both destinations can be followed on foot to distinct stops outside the road and building", () => {
  const unicom = at("联通营业厅");
  const numbered = at("33616");
  const service = walkTarget(unicom);
  const clue = walkTarget(numbered);
  expect(distance(service, clue)).toBeGreaterThan(9);

  const [, roadWidth, , path] = map.roads.find(([id]) => id === 425103822)!;
  const outline = map.buildings.find(([way]) => way === 560033616)![2];
  for (const high of [false, true]) {
    const game = model(high);
    for (const place of [unicom, numbered]) {
      const { x, z, yaw } = walkStart(place);
      const y = groundLevel(x, z);
      const roadDistance = Math.min(
        ...path.slice(1).map((b, i) => distanceToSegment(x, z, path[i]!, b)),
      );
      expect(roadDistance).toBeGreaterThan(roadWidth / 2);
      expect(inside(outline, x, z)).toBe(false);
      expect(game.solid(x, z, 0.75)).toBe(false);
      expect(game.walkTo({ x, z }, yaw, place.pitch)).toBe(true);
      expect(game.player).toMatchObject({ x, z });
      expect(game.walkingOnGround).toBe(true);
      expect(metres(byKey.get(outlineKey)!, { x, y, z })).toBeLessThan(stampRange);
      // Nearby sites are still in collection range, making suppression necessary.
      expect(around({ x, y, z }).length).toBeGreaterThan(1);
    }

    for (const start of [oldComplex, oldUnicom, oldFurong12]) followTo(game, start, service);
    followTo(game, walkStart(unicom), clue);
    followTo(game, walkStart(numbered), service);
  }
});
