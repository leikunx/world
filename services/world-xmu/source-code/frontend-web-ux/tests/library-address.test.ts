import { expect, test } from "bun:test";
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
  haiyunLibraryKey,
  haiyunLibraryPlace,
  libraryAddressPlace,
  libraryAddressTarget,
} from "../src/pages/home/library-address";
import { libraryExitDoor } from "../src/pages/home/library-exit";
import { teachingMeetingKey } from "../src/pages/home/teaching-meeting";

const teachingKey = "b390034";
const branchQueries = [
  "海韵学生公寓分馆",
  "海韵学生公寓图书馆",
  "曾厝垵学生公寓分馆",
  "原信息工程分馆",
  "海韵分馆",
  "分馆南门",
  "097 分馆",
];

test("分馆在圆厅南门外集合，正对门牌并沿用 097 校图", () => {
  const target = libraryAddressTarget(haiyunLibraryPlace)!;
  expect(target.key).toBe(haiyunLibraryKey);
  expect(target.name).toBe("海韵学生公寓分馆");
  expect(target.surface).toBe("ground");
  expect(target.x).toBe(libraryExitDoor.outside.x);
  expect(target.z).toBe(libraryExitDoor.outside.z);
  expect(target.x).toBeCloseTo(1084, 2);
  expect(target.z).toBeCloseTo(-265.75, 2);
  expect(target.entrance).toEqual(libraryExitDoor.threshold);
  expect(target.entrance?.z).toBeLessThan(target.z - 4);
  expect(target.arrivalHint).toContain("分馆南门外");
  expect(target.reference?.hostKey).toBe(teachingKey);
  expect(target.reference?.hideStamp).toBe(true);
  expect(walkStart(haiyunLibraryPlace).yaw).toBeCloseTo(0, 2);
  expect(haiyunLibraryPlace.noStamp).toBe(true);
  expect(haiyunLibraryPlace.additionalOrigin.url).toMatch(/390034$/);
  expect(haiyunLibraryPlace.origin.url).toContain("library.xmu.edu.cn");
  expect(haiyunLibraryPlace.related.key).toBe(teachingKey);
  expect(siteById(haiyunLibraryKey)).toBeUndefined();
});

test("分馆各称只找到南门卡，097 保留教学楼在前并呈现两个目的地", () => {
  for (const query of branchQueries) {
    expect(
      searchPlaces(query, "").map(({ key }) => key),
      query,
    ).toEqual([haiyunLibraryKey]);
    expect(searchPlaces(query, "文化")[0]?.key, query).toBe(haiyunLibraryKey);
  }
  const [teaching, branch] = searchPlaces("097", "");
  expect(teaching?.key).toBe(teachingKey);
  expect(branch?.key).toBe(haiyunLibraryKey);
  expect(searchPlaces("097", "楼宇")[0]?.key).toBe(teachingKey);
  expect(searchPlaces("097", "文化")[0]?.key).toBe(haiyunLibraryKey);
  expect(directoryPlaces.filter(({ key }) => key === haiyunLibraryKey)).toHaveLength(1);
  expect(walkTarget(branch!)).toEqual(libraryAddressTarget(haiyunLibraryPlace)!);
  expect(walkTarget(branch!, true)).toEqual(walkTarget(branch!));
});

test("教学楼名称、前场导航、拱外直接步行和双塔会合点沿用旧条目", () => {
  const baseline = campusPlaces.find(({ key }) => key === teachingKey)!;
  const teaching = libraryAddressPlace(baseline)!;
  expect(publicMap(teaching)).toBe(haiyunLibraryPlace.additionalOrigin.url);
  expect(teaching.walk).toEqual(baseline.walk);
  expect(teaching.junction).toEqual(baseline.junction);
  expect(teaching.access).toEqual(baseline.access);
  for (const query of [
    "曾厝垵学生公寓教学楼",
    "曾厝垵学生公寓教学楼（分馆）",
    "曾厝垵学生公寓教学楼入口",
    "海韵学生公寓教学楼",
    "097 教学楼",
  ]) {
    const [hit] = searchPlaces(query, "");
    expect(hit?.key, query).toBe(teachingKey);
    expect(walkTarget(hit!), query).toEqual(walkTarget(baseline));
    expect(walkTarget(hit!, true), query).toEqual(walkTarget(baseline, true));
  }
  expect(searchPlaces("双塔穿廊会合点", "")[0]?.key).toBe(teachingMeetingKey);
  expect(searchPlaces("143", "")[0]?.key).toBe("b392915");
  expect(searchPlaces("347", "")[0]?.key).toBe("g-apartments-west");
});
