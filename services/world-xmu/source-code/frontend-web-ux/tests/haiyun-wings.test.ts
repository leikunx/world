import { expect, test } from "bun:test";
import { byKey } from "../../backend-service/social-sites";
import {
  apartmentVisits,
  matchingService,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { type Point } from "../src/pages/home/game";
import {
  haiyunWingForKey,
  haiyunWingPlace,
  haiyunWingPlaces,
  haiyunWingTarget,
} from "../src/pages/home/haiyun-wings";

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
  const previousKeys: string[] = courts.map(({ side }) => side);
  const keys = haiyunWingPlaces.map(({ key }) => key);
  expect(keys.filter((key) => previousKeys.includes(key))).toEqual(previousKeys);
  expect(keys).toEqual([
    "hy-18",
    "hy-20",
    "hy-22",
    "hy-24",
    "hy-26",
    "hy-1",
    "hy-3",
    "hy-27",
    "hy-5",
    "hy-7",
    "hy-28",
    "hy-30",
    "hy-11",
    "hy-13",
  ]);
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

type ReviewedResidence = {
  number: number;
  id: string;
  mainIndex: number;
  sideIndex?: number;
  sideId?: string;
  origin: Point;
};

const reviewed: readonly ReviewedResidence[] = [
  {
    number: 1,
    id: "298",
    mainIndex: 17,
    sideIndex: 18,
    sideId: "P416",
    origin: { x: 998.04, z: -560.05 },
  },
  {
    number: 2,
    id: "299",
    mainIndex: 19,
    sideIndex: 20,
    sideId: "P417",
    origin: { x: 995.57, z: -561.18 },
  },
  {
    number: 3,
    id: "300",
    mainIndex: 21,
    sideIndex: 22,
    sideId: "P418",
    origin: { x: 942.19, z: -512.76 },
  },
  {
    number: 4,
    id: "301",
    mainIndex: 23,
    sideIndex: 24,
    sideId: "P419",
    origin: { x: 1048.42, z: -532.09 },
  },
  {
    number: 6,
    id: "303",
    mainIndex: 0,
    sideIndex: 1,
    sideId: "P410",
    origin: { x: 1153.34, z: -526.41 },
  },
  {
    number: 7,
    id: "304",
    mainIndex: 2,
    sideIndex: 3,
    sideId: "P411",
    origin: { x: 1184.15, z: -475.85 },
  },
  {
    number: 8,
    id: "305",
    mainIndex: 8,
    sideIndex: 27,
    sideId: "P421",
    origin: { x: 1210.63, z: -414.44 },
  },
  {
    number: 9,
    id: "306",
    mainIndex: 4,
    sideIndex: 5,
    sideId: "P412",
    origin: { x: 1275.1, z: -537.66 },
  },
  {
    number: 10,
    id: "307",
    mainIndex: 6,
    sideIndex: 7,
    sideId: "P413",
    origin: { x: 1238.37, z: -585.99 },
  },
  { number: 11, id: "308", mainIndex: 15, origin: { x: 1145.54, z: -606.67 } },
  { number: 12, id: "309", mainIndex: 14, origin: { x: 1208.85, z: -623.88 } },
  {
    number: 13,
    id: "310",
    mainIndex: 16,
    sideIndex: 28,
    sideId: "P422",
    origin: { x: 1110.24, z: -652.27 },
  },
  {
    number: 14,
    id: "311",
    mainIndex: 29,
    sideIndex: 30,
    sideId: "P423",
    origin: { x: 1172.41, z: -672.9 },
  },
  { number: 15, id: "312", mainIndex: 9, origin: { x: 1141.14, z: -696.96 } },
  { number: 18, id: "315", mainIndex: 31, origin: { x: 1327.03, z: -488.21 } },
];

test("the directory finds exterior entrances by building, wing, dataset ID, and historic stamp", () => {
  for (const { number, id, mainIndex, sideIndex, sideId } of reviewed) {
    const buildingKey = "haiyun-" + number;
    const sideKey = sideIndex === undefined ? undefined : "hy-" + sideIndex;
    const name = "海韵学生公寓" + number + "号楼";
    const result = searchPlaces(name, "居住").filter(
      ({ key }) => key === buildingKey || key === sideKey,
    );
    expect(
      result.map(({ key }) => key),
      name,
    ).toEqual(sideKey ? [buildingKey, sideKey] : [buildingKey]);
    const [main, side] = result;
    const mainDirection = sideKey ? (number === 6 ? "南翼" : "北翼") : "";
    const metadata = haiyunWingForKey(buildingKey)!;
    expect(metadata, name).toMatchObject({ index: mainIndex, wing: mainDirection, primary: true });
    expect(byKey.get(buildingKey), name).toMatchObject({
      x: metadata.block[0],
      z: metadata.block[1],
    });
    expect(main!.name, name).toBe(name);
    expect(main!.displayName, name).toBe(name + " · " + (mainDirection || "入口"));
    expect(searchPlaces(id, "居住")[0]?.key, name).toBe(buildingKey);
    expect(searchPlaces(name + (mainDirection || "入口"), "居住")[0]?.key, name).toBe(buildingKey);
    expect(main!.related?.key, name).toBe(sideKey);
    expect(main!.noStamp, name).toBeUndefined();
    expect(main!.access?.label, name).toContain("楼外会合");
    expect(walkTarget(main!), name).toMatchObject({
      ...metadata.approach,
      entrance: metadata.door,
    });
    if (sideIndex !== undefined) {
      const wing = haiyunWingForKey(sideKey)!;
      const direction = number === 6 ? "北翼" : "南翼";
      expect(wing, name).toMatchObject({ index: sideIndex, wing: direction, primary: false });
      expect(side!.related?.key, name).toBe(buildingKey);
      expect(side!.noStamp, name).toBeUndefined();
      expect(byKey.get(sideKey!), name).toMatchObject({ x: wing.block[0], z: wing.block[1] });
      expect(walkTarget(side!), name).toMatchObject({ ...wing.approach, entrance: wing.door });
      const old = "海韵公寓" + number + "号楼 · 侧翼 " + (sideIndex + 1);
      for (const query of [name + direction, sideId!, old, "打卡 · " + old])
        expect(searchPlaces(query, "居住")[0]?.key, query).toBe(sideKey);
    } else {
      expect(metadata.related, name).toBeUndefined();
      expect(main!.access?.label, name).toContain("入口");
    }
  }

  for (const number of [9, 15]) {
    const key = "haiyun-" + number;
    const query = number + "号楼便民服务站";
    expect(matchingService(key, query)?.hint).toContain("未还原");
    expect(matchingService(key, "海韵学生公寓" + number + "号楼")).toBeUndefined();
  }
});

test("the directory places both 1 and 3 wing choices first and keeps the AED reference separate", () => {
  const courts = [
    ["haiyun-1", "hy-18", 1],
    ["haiyun-3", "hy-22", 3],
  ] as const;
  for (const [main, side, number] of courts) {
    const name = "海韵学生公寓" + number + "号楼";
    expect(
      searchPlaces(name, "居住")
        .slice(0, 2)
        .map(({ key }) => key),
    ).toEqual([main, side]);
  }
  const [reference] = searchPlaces("AED（海韵学生公寓1号楼北侧楼梯口）", "医疗");
  expect(reference).toMatchObject({ key: "p1585150", kind: "医疗" });
  expect(byKey.has("p1585150")).toBe(false);
  expect(haiyunWingTarget(reference!)).toBeUndefined();
});
