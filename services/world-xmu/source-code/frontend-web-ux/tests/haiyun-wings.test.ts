import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { byKey } from "../../backend-service/social-sites";
import {
  apartmentVisits,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { galleries } from "../src/pages/home/east-plan";
import { Game, type Point, type WalkTarget } from "../src/pages/home/game";
import {
  haiyunWingForKey,
  haiyunWingPlace,
  haiyunWingPlaces,
  haiyunWingTarget,
} from "../src/pages/home/haiyun-wings";
import { worldSections } from "../src/pages/home/scenery";
import { walkClear, WalkingGuide, walkingRoute } from "../src/pages/home/walking-route";

const courts = [
  {
    number: 5,
    main: "haiyun-5",
    side: "hy-26",
    alias: "P420",
    old: "27",
    origin: [1061.34, -375.4],
  },
  {
    number: 16,
    main: "haiyun-16",
    side: "hy-11",
    alias: "P414",
    old: "12",
    origin: [1161.54, -409.78],
  },
  {
    number: 17,
    main: "haiyun-17",
    side: "hy-13",
    alias: "P415",
    old: "14",
    origin: [1124.75, -480.91],
  },
] as const;

test("two wings of the same Haiyun address retain their original identities and link together", () => {
  expect(haiyunWingPlaces.map(({ key }) => key)).toEqual(courts.map(({ side }) => side));
  for (const { number, main, side } of courts) {
    const original = apartmentVisits.find(({ key }) => key === main)!;
    const north = haiyunWingPlace(original)!;
    const south = haiyunWingPlaces.find(({ key }) => key === side)!;
    const name = "海韵学生公寓" + number + "号楼";
    expect(north).toMatchObject({ key: main, name, displayName: name + " · 北翼" });
    expect(south).toMatchObject({ key: side, name: name + " · 南翼", kind: "居住" });
    expect(north.related?.key).toBe(side);
    expect(south.related?.key).toBe(main);
    const start = walkStart(original);
    expect(walkStart(north)).toMatchObject({ x: start.x, z: start.z });
    expect(walkStart(north).yaw).toBeCloseTo(start.yaw, 10);
    for (const place of [north, south]) {
      const wing = haiyunWingForKey(place.key)!;
      expect(byKey.get(place.key)).toMatchObject({
        key: place.key,
        x: wing.block[0],
        z: wing.block[1],
      });
      expect(wing.buildingKey).toBe(main);
      expect(place.noStamp).toBeUndefined();
      expect(haiyunWingTarget(place)).toMatchObject({
        ...wing.approach,
        key: place.key,
        entrance: wing.door,
      });
      expect(place.access?.label).toContain("楼外会合");
      expect(place.access?.hint).toContain("游戏内宿舍门关闭");
    }
  }
});

test("the Haiyun directory finds both wings and accepts the full former stamp label", () => {
  for (const { number, main, side, alias, old } of courts) {
    const name = "海韵学生公寓" + number + "号楼";
    const south = haiyunWingPlaces.find(({ key }) => key === side)!;
    const results = searchPlaces(name, "居住").filter(({ key }) => key === main || key === side);
    expect(results.map(({ key }) => key)).toEqual([main, side]);
    expect(walkTarget(results[0]!)).toMatchObject(haiyunWingTarget(results[0]!)!);
    for (const query of [name + "南翼", alias, "打卡 · 海韵公寓" + number + "号楼 · 侧翼 " + old]) {
      const [result] = searchPlaces(query, "居住");
      expect(result?.key).toBe(side);
      expect(walkTarget(result!)).toMatchObject(haiyunWingTarget(south)!);
    }
  }
});

function simulation(high: boolean) {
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
      // Load the live district's collision geometry and stepped surfaces.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function expectRoute(game: Game, start: Point, end: Point, label: string) {
  expect(game.walkTo(start, 0), label).toBe(true);
  expect(game.player, label).toMatchObject(start);
  const route = walkingRoute(game, end);
  let step = route.next();
  while (!step.done) step = route.next();
  expect(step.value?.at(-1), label).toMatchObject(end);
}

function expectGuidedArrival(game: Game, target: WalkTarget) {
  const guide = new WalkingGuide(game, target, true);
  const distance = () => Math.hypot(game.player.x - target.x, game.player.z - target.z);
  const relocations = game.relocations;
  const dt = 1 / 60;
  try {
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, target.name).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 3600 && guide.following && distance() >= 0.4; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      if (i % 5 === 0) guide.update();
    }
    expect(distance(), target.name).toBeLessThan(0.4);
    expect(game.relocations, target.name).toBe(relocations);
  } finally {
    guide.dispose();
  }
}

for (const high of [false, true]) {
  test(
    "wing approaches and gallery passages stay walkable in " + (high ? "high" : "low") + " detail",
    () => {
      const game = simulation(high);
      for (const {
        number,
        main,
        side,
        origin: [x, z],
      } of courts) {
        const north = haiyunWingForKey(main)!;
        const south = haiyunWingForKey(side)!;
        for (const { key, name, approach, door } of [north, south]) {
          expect(game.solid(approach.x, approach.z, 0.72), name).toBe(false);
          expect(game.walks?.sample(approach.x, approach.z), name).toBeUndefined();
          expect(game.solid(door.x, door.z, 0.34), name).toBe(true);
          const place = [...apartmentVisits, ...haiyunWingPlaces].find((p) => p.key === key)!;
          expect(game.walkTo({ x, z }, 0), name).toBe(true);
          expectGuidedArrival(game, haiyunWingTarget(place)!);
        }
        expectRoute(game, north.approach, south.approach, south.name);
        expectRoute(game, south.approach, north.approach, north.name);
        for (const {
          sign,
          lot: [x, z, yaw, width],
        } of galleries.filter((g) => g.number === number)) {
          const point = (side: number) => ({
            x: x + side * (width / 2 + 2) * Math.cos(yaw),
            z: z - side * (width / 2 + 2) * Math.sin(yaw),
          });
          const street = point(sign),
            courtyard = point(-sign);
          expect(walkClear(game, street, courtyard), String(number)).toBe(true);
          expect(walkClear(game, courtyard, street), String(number)).toBe(true);
          expectRoute(game, street, north.approach, north.name);
          expectRoute(game, street, south.approach, south.name);
        }
      }
    },
  );
}
