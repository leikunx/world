import { libraryAddressPlace, haiyunLibraryKey } from "../src/pages/home/library-address";
import { expect, test } from "bun:test";
import { haiyunStudentApproach } from "../../backend-service/landmarks";
import { siteById } from "../../backend-service/social-sites";
import {
  campusPlaces,
  directoryPlaces,
  publicMap,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { haiyunStudentStop } from "../src/pages/home/haiyun-student-stop";
import {
  haiyunMeetingKeys,
  teachingAddressPlace,
  teachingAddressTarget,
  teachingArchPlace,
} from "../src/pages/home/teaching-addresses";
import { teachingMeeting, teachingMeetingKey } from "../src/pages/home/teaching-meeting";

const buildingKey = "b390034";
const mainGateKey = "b392915";
const westGateKey = "g-apartments-west";

function entry(key: string) {
  const place = directoryPlaces.find((p) => p.key === key);
  if (!place) throw new Error("缺少目录条目 " + key);
  return place;
}

test("双塔会合点落在教学楼一层穿廊，正对院内通道且无额外印章", () => {
  const target = teachingAddressTarget(teachingArchPlace)!;
  expect(target.key).toBe(teachingMeetingKey);
  expect(target.x).toBeCloseTo(1127.558, 2);
  expect(target.z).toBeCloseTo(-294.201, 2);
  expect(target.entrance).toEqual(teachingMeeting.entrance);
  expect(target.entrance!.z).toBeLessThan(target.z - 5);
  expect(target.surface).toBe("ground");
  expect(target.arrivalHint).toContain("在穿廊下会合");
  expect(target.reference?.hideStamp).toBe(true);
  expect(teachingArchPlace.noStamp).toBe(true);
  expect(teachingArchPlace.origin.url).toMatch(/390034$/);
  expect(teachingArchPlace.view).toBe("?scene=haiyun-courts&angle=1");
  expect(publicMap(teachingArchPlace)).toBeUndefined();
  expect(haiyunStudentApproach(target.x, target.z)).toBe(false);
  expect(siteById(teachingMeetingKey)).toBeUndefined();
  expect(walkTarget(entry(teachingMeetingKey))).toEqual(target);
});

test("按照片特征、主西门会合和资料编号找到各自的卡片", () => {
  for (const [key, ...queries] of [
    [teachingMeetingKey, "双塔穿廊", "双圆塔", "双塔下见", "厦大学生公寓题字"],
    [buildingKey, "097", "曾厝垵学生公寓教学楼（分馆）"],
    [haiyunLibraryKey, "海韵学生公寓分馆"],
    [mainGateKey, "143", "学生公寓主入口", "公寓主门会合", "学生公寓主门会合点"],
    [westGateKey, "347", "海韵学生公寓西门", "西门会合", "学生公寓西门会合点"],
    [haiyunStudentStop.key, "330", "海韵学生公寓生活区"],
  ]) {
    for (const query of queries) expect(searchPlaces(query, "")[0]?.key, query).toBe(key);
    expect(directoryPlaces.filter((p) => p.key === key)).toHaveLength(1);
  }
  expect(searchPlaces("厦大学生公寓题字", "会合点").map(({ key }) => key)).toEqual([
    teachingMeetingKey,
  ]);
  expect(searchPlaces("厦大学生公寓题字", "校门")).toEqual([]);
});

test("宽泛的公寓搜索让原生活区和三处会合点优先显示", () => {
  const group = [haiyunStudentStop.key, mainGateKey, westGateKey, teachingMeetingKey];
  for (const query of ["学生公寓", "厦大学生公寓", "海韵学生公寓", "海韵公寓"])
    expect(
      searchPlaces(query, "")
        .slice(0, 4)
        .map(({ key }) => key),
      query,
    ).toEqual(group);
  expect(haiyunMeetingKeys("双塔穿廊")).toBeUndefined();
  expect(
    searchPlaces("学生公寓", "校门")
      .slice(0, 2)
      .map(({ key }) => key),
  ).toEqual([mainGateKey, westGateKey]);
  expect(searchPlaces("学生公寓", "居住").some(({ key }) => key === "haiyun-1")).toBe(true);
});

test("普通教学楼、主门、生活区和西门保留原路线及身份，可切换到穿廊", () => {
  const arch = entry(teachingMeetingKey);
  const teaching = entry(buildingKey);
  const baseline = campusPlaces.find((place) => place.key === buildingKey)!;
  expect(libraryAddressPlace(teachingAddressPlace(baseline)!)).toEqual(teaching);
  expect(publicMap(teaching)).toMatch(/390034$/);
  expect(walkStart(teaching)).toEqual(walkStart(baseline));
  expect(walkTarget(teaching)).toEqual(walkTarget(baseline));
  expect(walkTarget(teaching).x).toBeCloseTo(1121.187, 2);
  expect(walkTarget(teaching).z).toBeCloseTo(-284.865, 2);
  expect(teaching.related?.key).toBe(arch.key);
  expect(arch.related?.key).toBe(teaching.key);
  expect(entry(mainGateKey).related?.key).toBe(westGateKey);
  expect(entry(westGateKey).related?.key).toBe(arch.key);
  expect(entry(westGateKey).access?.hint).toContain("向东绕开自行车架");
  const life = entry(haiyunStudentStop.key);
  expect(life.related?.key).toBe(mainGateKey);
  expect(life.view).toBe("?scene=haiyun-courts&angle=3");
  expect(walkTarget(life)).toEqual(haiyunStudentStop);
  const main = walkTarget(entry(mainGateKey));
  expect(main.x).toBe(haiyunStudentStop.x);
  expect(main.z).toBe(haiyunStudentStop.z);
  expect(main.reference).toBeUndefined();
});
