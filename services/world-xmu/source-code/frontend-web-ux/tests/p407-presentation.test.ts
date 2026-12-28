import { expect, test } from "bun:test";
import { byKey } from "../../backend-service/social-sites";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import {
  isArchivalNumberedBuilding,
  isLocationOnlyNumberedBuilding,
  numberedBuildingReference,
  passportCollection,
  passportSiteName,
} from "../src/pages/home/numbered-building-presentation";

const key = "osm-1587334105";
const displayName = "棒垒球场外的红顶楼";
const oldName = "海韵建筑 · 34105";

test("P407 resolves its exterior description and existing numbers to the same map destination", () => {
  const site = byKey.get(key)!;
  const reference = numberedBuildingReference(site)!;
  expect(site.name).toBe(oldName);
  expect(passportSiteName(site)).toBe(displayName);
  expect(reference.hint).toContain("楼名及入口待核");

  for (const query of [
    displayName,
    ...reference.aliases,
    oldName,
    "34105",
    "３４１０５",
    "1587334105",
  ]) {
    const place = searchPlaces(query, "").find((result) => result.key === key)!;
    expect(place).toMatchObject({ key, name: oldName, displayName, noStamp: true });
    expect(place.access).toMatchObject({ label: "楼外记录 · 楼名待核" });
    expect(place.access?.hint).toContain("部分来路不连通，可选「在此步行」。");
    expect(place.access?.hint).toContain("楼名及入口待核");
    for (const direct of [false, true]) {
      const target = walkTarget(place, direct);
      expect(target).toMatchObject({
        key,
        name: displayName,
        x: 1274.7,
        z: -861.6,
        outlineCenter: { x: site.x, z: site.z },
      });
      expect(target.entrance).toBeUndefined();
    }
  }
});

test("P407 retains prior exterior marks and yields to a future verified name", () => {
  const site = byKey.get(key)!;
  expect(isLocationOnlyNumberedBuilding(site)).toBe(false);
  expect(isArchivalNumberedBuilding(site)).toBe(false);
  const marks = new Set([key]);
  expect(passportCollection([site], marks)).toEqual({
    main: [],
    references: [site],
    mainCollected: 0,
    referenceCollected: 1,
  });

  const verified = { key, name: "已核对的实际楼名" };
  expect(numberedBuildingReference(verified)).toBeUndefined();
  expect(passportSiteName(verified)).toBe(verified.name);
  expect(passportCollection([verified], marks).mainCollected).toBe(1);
});
