import { expect, test } from "bun:test";
import { haiyunStudentIndex, haiyunStudentApproach } from "../../backend-service/landmarks";
import { siteById } from "../../backend-service/social-sites";
import {
  campusPlaces,
  directoryPlaces,
  publicMap,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import {
  haiyunAddressPlace,
  haiyunAddressPlaces,
  haiyunAddressTarget,
} from "../src/pages/home/haiyun-addresses";
import { haiyunStudentStop } from "../src/pages/home/haiyun-student-stop";
import { crossesRoad } from "../src/pages/home/paving";

const mainKey = "b392915";
const westKey = "g-apartments-west";
const northKey = "g-north";
const driveKey = "门线-P253";
const phaseTwoKey = "haiyun-housing-phase-2";
const housingKey = "haiyun-housing";
const gateQueries = [
  [
    mainKey,
    "校门",
    "海韵学生公寓大门",
    "学生公寓主入口",
    "海韵学生公寓主入口",
    "曾厝垵北路主入口",
    "143",
  ],
  [westKey, "校门", "海韵学生公寓西门", "学生公寓西门", "公寓西门", "347"],
  [northKey, "校门", "海韵北区住宅门", "海韵北区门", "教工住宿区门", "348"],
  [
    driveKey,
    "院门",
    "海韵教工住宅二期西里车道门",
    "西里车道门",
    "海韵教工住宅二期入口",
    "386",
    "P253",
  ],
] as const;

function entry(key: string) {
  const place = haiyunAddressPlaces.find((p) => p.key === key);
  if (!place) throw new Error("缺少海韵目录位置 " + key);
  return place;
}

test("海韵门卡用游戏步行端点、独立门位和无新增盖章的到达提示", () => {
  for (const [key, x, z, entranceX, entranceZ] of [
    [westKey, 1108.489, -227.778, 1110.2, -229.6],
    [northKey, 901.049, -243.779, 902, -249.5],
    [driveKey, 1073.6367, -138.1055, 1072.714, -139.351],
    [phaseTwoKey, 1131.7841, -187.6511, 1128.7115, -184.3878],
  ] as const) {
    const place = entry(key);
    const target = haiyunAddressTarget(place)!;
    const start = walkStart(place);
    expect(target.name).toBe(place.name);
    expect(target.surface).toBe("ground");
    expect(target.key).toBe(key);
    expect(target.x).toBeCloseTo(x, 2);
    expect(target.z).toBeCloseTo(z, 2);
    expect(target.entrance?.x).toBeCloseTo(entranceX, 2);
    expect(target.entrance?.z).toBeCloseTo(entranceZ, 2);
    expect(start.x).toBe(target.x);
    expect(start.z).toBe(target.z);
    expect(start.yaw).toBeCloseTo(Math.atan2(entranceX - x, z - entranceZ), 2);
    expect(target.reference?.hideStamp).toBe(true);
    expect(target.arrivalHint).toBe(place.access.hint);
    expect(place.noStamp).toBe(true);
    expect(publicMap(place)).toBeUndefined();
    expect(siteById(key)).toBeUndefined();
  }
  for (const {
    walk: [x, z],
  } of haiyunAddressPlaces) {
    expect(crossesRoad(x, z, -10000, 0.34)).toBe(false);
  }
  expect(entry(westKey).access.hint).toContain("绕开自行车架");
  expect(entry(northKey).access.hint).toMatch(/入口.*黄色网格/);
  expect(entry(driveKey).access.hint).toMatch(/车栏关闭.*北二路.*待核/);
  expect(entry(phaseTwoKey).related?.key).toBe(driveKey);
});

test("海韵主门保留校图和探索脚点，身份独立于公寓探索卡", () => {
  const original = campusPlaces.find((p) => p.key === mainKey)!;
  const place = haiyunAddressPlace(original)!;
  const target = haiyunAddressTarget(place)!;
  expect(place.key).toBe(original.key);
  expect(place.view).toBe(original.view);
  expect(place.walk).toEqual(original.walk);
  expect(place.aliases).toContain("厦大学生公寓");
  expect(publicMap(place)).toMatch(/392915$/);
  expect(siteById(mainKey)?.key).toBe(mainKey);
  expect(target.key).toBe(mainKey);
  expect(target.name).toBe("海韵学生公寓大门");
  expect(target.x).toBe(haiyunStudentStop.x);
  expect(target.z).toBe(haiyunStudentStop.z);
  expect(target.entrance).toEqual(haiyunStudentStop.entrance);
  expect(haiyunStudentApproach(target.x, target.z)).toBe(true);
  expect(target.reference).toBeUndefined();
  expect(target.surface).toBe("ground");
  expect(haiyunStudentIndex).toBe(17);
  expect(haiyunStudentStop.key).toBe("stop-17");
});

test("查楼按门名、俗称和资料编号查到单一海韵门卡", () => {
  for (const [key, category, ...queries] of gateQueries) {
    for (const query of queries) {
      expect(searchPlaces(query, "")[0]?.key, query).toBe(key);
      expect(
        searchPlaces(query, category).map((place) => place.key),
        query,
      ).toEqual([key]);
    }
    expect(directoryPlaces.filter((p) => p.key === key)).toHaveLength(1);
    const place = directoryPlaces.find((p) => p.key === key)!;
    const target = haiyunAddressTarget(place);
    expect(target).toBeDefined();
    expect(walkTarget(place)).toEqual(target!);
  }
  expect(searchPlaces("３４７", "校门")[0]?.key).toBe(westKey);
});

test("片区别名优先找到住宅或生活区，保留各自的院门和餐厅", () => {
  expect(searchPlaces("海韵北区", "")[0]?.key).toBe(housingKey);
  expect(searchPlaces("324", "居住")[0]?.key).toBe(housingKey);
  expect(searchPlaces("海韵教工住宅二期", "居住")[0]?.key).toBe(phaseTwoKey);
  expect(searchPlaces("海韵教工住宅2期", "")[0]?.key).toBe(phaseTwoKey);
  expect(searchPlaces("海韵二期", "")[0]?.key).toBe(phaseTwoKey);
  expect(searchPlaces("海韵二期餐厅", "餐饮").map(({ key }) => key)).toContain("p389992");
  expect(searchPlaces("海韵二期", "餐饮").map(({ key }) => key)).toContain("b390043");
  for (const query of ["厦大学生公寓", "海韵学生公寓生活区", "海韵公寓", "330"])
    expect(searchPlaces(query, "")[0]?.key, query).toBe(haiyunStudentStop.key);
  expect(searchPlaces("学生公寓主入口", "宿舍")).toEqual([]);
  expect(walkTarget(searchPlaces("海韵公寓", "宿舍")[0]!)).toEqual(haiyunStudentStop);
});
