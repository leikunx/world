import { test, expect } from "bun:test";
import {
  campusPlaces,
  publicMap,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { diningStops, diningWalk, gardenVisit } from "../src/pages/home/dining-tour";
import { map, inside, type Outline } from "../src/pages/home/geography";
import { canteen } from "../src/pages/home/nanguang-plan";
import { terrainHeight } from "../src/pages/home/relief";
import { walkFromScene } from "../src/pages/home/scene-guide";
import osm from "../../../data/osm/recreation.json" with { type: "json" };

test("the shaded stair and the east-facing Nanguang canteen both have their own approaches", () => {
  const [upper, , lower] = map.roads.find(([id]) => id === 301007738)![3];
  expect(terrainHeight(...upper!) - terrainHeight(...lower!)).toBeCloseTo(6, 0);
  const step = walkStart(gardenVisit);
  expect(inside(osm.park.w301007741.outer[0] as Outline, step.x, step.z)).toBe(true);
  expect(gardenVisit.origin?.url).toContain("301007741");
  const arrival = walkStart(campusPlaces.find((p) => p.key === "p389981")!);
  expect(arrival.x).toBeGreaterThan(canteen.x);
  expect(arrival.yaw).toBeCloseTo(-canteen.yaw, 2);
  for (const [i, s] of diningStops.entries())
    for (const key of s.keys) {
      const p = campusPlaces.find((q) => q.key === key)!;
      expect(p.view).toBe(s.view);
      const { x, z, yaw } = walkStart(p);
      for (const shot of [2 * i, 2 * i + 1]) {
        const [spot, angle] = walkFromScene(diningWalk, shot);
        expect(spot).toEqual({ x, z });
        expect(angle).toBeCloseTo(yaw, 3);
        expect(diningWalk.chapters?.[shot]?.name).toBe(p.displayName ?? p.name);
      }
    }
});

test("Lingyun Dining keeps its school marker while routing to a visible house exterior", () => {
  const [place] = searchPlaces("凌云餐厅", "");
  const [alias] = searchPlaces("凌云食堂", "");
  const [host] = searchPlaces("勤业4", "");
  const direct = walkTarget(place!, true);
  const route = walkTarget(place!);
  const hostTarget = walkTarget(host!, true);
  expect(place).toBe(alias);
  expect(place).toMatchObject({
    key: "p389989",
    name: "凌云餐厅",
    displayName: "凌云餐厅区域 · 店面未核",
    x: -370.3,
    z: -439.8,
    noStamp: true,
    access: { label: "店面未核" },
  });
  expect(publicMap(place!)).toBe("https://map.xmu.edu.cn/#/poi/detail/poi/389989");
  expect(place!.access!.hint).toContain("校图图签为估绘");
  expect(direct).toEqual(route);
  expect(route).toMatchObject({
    key: "p389989",
    name: place!.displayName,
    x: hostTarget.x,
    z: hostTarget.z,
    entrance: hostTarget.entrance,
    pitch: hostTarget.pitch,
    reference: { hostKey: "b393342", label: "勤业4楼外", hideStamp: true },
  });
  expect(route.reference!.hint).toContain("凌云餐厅区域 · 店面未核");
  expect(hostTarget.reference).toBeUndefined();
  expect(host!.noStamp).toBeUndefined();
});
