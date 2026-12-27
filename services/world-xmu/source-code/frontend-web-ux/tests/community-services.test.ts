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
      expect(searchPlaces(query, "")).toEqual([host]);
      expect(matchingService(host.key, query)).toBe(reference);
    }
    expect(matchingService(host.key, host.name)).toBeUndefined();
    expect(directoryPlaces.some((place) => place.name === reference.name)).toBe(false);
  }
});

test("the Fengting reference uses the original host exterior and preserves AED identities", () => {
  const exteriorReferences = communityServiceReferences.filter((reference) => reference.exterior);
  expect(exteriorReferences.map((reference) => reference.parentKey)).toEqual(["b390917"]);
  const host = directoryPlaces.find((place) => place.key === "b390917")!;
  const target = walkTarget(host, true);
  expect(fengtingServiceExterior).toMatchObject({ key: target.key, x: target.x, z: target.z });
  expect(fengtingServiceExterior.reference.label).toBe("丰庭4楼外参考点");
  expect(fengtingServiceExterior.reference.hint).toContain("西侧通道");
  const aed = searchPlaces("AED（学生公寓16栋1楼入口）", "医疗");
  expect(aed.map((place) => place.key)).toEqual(["p395595"]);
  expect(nearbyFacility(aed[0]!.key)).toBeUndefined();
});
