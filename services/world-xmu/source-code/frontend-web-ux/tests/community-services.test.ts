import { expect, test } from "bun:test";
import {
  directoryPlaces,
  matchingService,
  searchPlaces,
  walkTarget,
} from "../src/pages/home/campus-index";
import {
  communityServiceReferences,
  fengtingServiceExterior,
} from "../src/pages/home/community-services";
import { nearbyFacility } from "../src/pages/home/nearby-facilities";

const hosts = [
  "b389895",
  "b389942",
  "b393344",
  "b393364",
  "b390917",
  "D01",
  "haiyun-9",
  "haiyun-15",
  "haiyun-16",
];

test("service searches resolve the nine documented hosts once each", () => {
  expect(communityServiceReferences.map((reference) => reference.parentKey)).toEqual(hosts);
  const broad = searchPlaces("便民", "").map((place) => place.key);
  for (const reference of communityServiceReferences) {
    expect(broad.filter((key) => key === reference.parentKey)).toHaveLength(1);
    const host = directoryPlaces.find((place) => place.key === reference.parentKey)!;
    expect(host).toBeDefined();
    expect(reference.hint).toContain(reference.aliases[1]!);
    expect(reference.hint).toContain("现场开放情况待核");
    expect(reference.origin.url).toBe("https://hqjt.xmu.edu.cn/info/1023/285522.htm");
    for (const query of [reference.name, ...reference.aliases]) {
      expect(searchPlaces(query, "")[0]).toBe(host);
      expect(matchingService(host.key, query)).toBe(reference);
    }
    expect(matchingService(host.key, host.name)).toBeUndefined();
    expect(directoryPlaces.some((place) => place.name === reference.name)).toBe(false);
  }
});

test("the Fengting reference uses the original host exterior and preserves AED identities", () => {
  const host = directoryPlaces.find((place) => place.key === "b390917")!;
  const target = walkTarget(host, true);
  expect(fengtingServiceExterior).toMatchObject({ key: target.key, x: target.x, z: target.z });
  expect(target.entrance).toEqual(fengtingServiceExterior.entrance);
  expect(target.pitch).toBe(fengtingServiceExterior.pitch);
  expect(fengtingServiceExterior.name).toBe("丰庭片区便民服务站");
  expect(fengtingServiceExterior.reference.label).toBe("丰庭4楼外参考点");
  expect(fengtingServiceExterior.reference.hint).toContain(fengtingServiceExterior.name);
  expect(fengtingServiceExterior.reference.hint).toContain("107室");
  expect(fengtingServiceExterior.reference.hint).toContain("服务站入口待核");
  expect(fengtingServiceExterior.reference.hint).toContain("西侧通道");
  const aed = searchPlaces("AED（学生公寓16栋1楼入口）", "医疗");
  expect(aed.map((place) => place.key)).toEqual(["p395595"]);
  expect(nearbyFacility(aed[0]!.key)).toBeUndefined();
});

test("Fengting neighborhood and property searches retain their reference cards", () => {
  const reference = communityServiceReferences.find((site) => site.parentKey === "b390917")!;
  const area = searchPlaces("丰庭园区", "").map((place) => place.key);
  expect(area[0]).toBe(reference.parentKey);
  expect(area).toContain("courtyard-376");
  expect(area).toContain("courtyard-378");
  expect(searchPlaces("物业服务处", "").map((place) => place.key)).toEqual([reference.parentKey]);
  expect(searchPlaces("物业", "").map((place) => place.key)).toEqual([
    reference.parentKey,
    "b393344",
  ]);
  for (const query of ["丰庭园区", "物业服务处", "物业", "便民"]) {
    expect(matchingService(reference.parentKey, query)).toBe(reference);
  }
  expect(matchingService(reference.parentKey, "丰庭4")).toBeUndefined();
});

test("only reviewed service exteriors link to their host buildings", () => {
  const exteriors = communityServiceReferences.filter((reference) => reference.exterior);
  expect(exteriors.map(({ parentKey }) => parentKey)).toEqual([
    "b389895",
    "b393344",
    "b393364",
    "b390917",
  ]);

  for (const [key, name] of [
    ["b389895", "芙蓉10"],
    ["b393344", "勤业6"],
    ["b393364", "凌云2"],
  ] as const) {
    const host = searchPlaces(name, "")[0]!;
    const station = exteriors.find(({ parentKey }) => parentKey === key)!;
    const label = name + "楼外";
    const target = walkTarget(host, true);
    expect(station.label).toBe("服务站入口待核");
    expect(station.hint).toContain(label);
    expect(station.exterior).toMatchObject({
      key,
      x: target.x,
      z: target.z,
      entrance: target.entrance,
      pitch: target.pitch,
      directLabel: "在" + label + "步行",
      routeLabel: "导航到" + label,
      reference: { hostKey: key, label, hideStamp: true },
    });
    const hint = station.exterior!.reference.hint;
    expect(hint).toContain(station.name);
    expect(hint).toContain(station.aliases[1]!);
    expect(hint).toContain("服务站入口待核");
    expect(target.reference).toBeUndefined();
    expect(host.noStamp).toBeUndefined();
  }
});
