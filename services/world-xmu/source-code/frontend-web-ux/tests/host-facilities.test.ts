import { expect, test } from "bun:test";
import {
  campusPlaces,
  directoryPlaces,
  publicMap,
  searchPlaces,
  walkTarget,
} from "../src/pages/home/campus-index";
import { hostFacility } from "../src/pages/home/host-facility";

const pins = [
  ["p394528", "b382480", -600.2, -467.9, "克立楼买水", "超市"],
  ["p394529", "b382480", -611.9, -470.8, "克立楼文创", "文创店"],
  ["p394533", "b391215", -520.4, -456.7, "敬贤2南强书苑", "南强书苑"],
  ["p389974", "b382466", -639.3, -407.4, "逸夫楼卫生间", "洗手间"],
] as const;

for (const [key, hostKey, x, z, query, name] of pins) {
  test(query + " identifies the original map feature and walks only to its host exterior", () => {
    const original = campusPlaces.find((p) => p.key === key)!;
    const host = directoryPlaces.find((p) => p.key === hostKey)!;
    expect([original.x, original.z]).toEqual([x, z]);
    const [pin] = searchPlaces(query, original.kind);
    expect(pin?.key).toBe(key);
    expect([pin!.x, pin!.z]).toEqual([x, z]);
    expect(pin!.name).toBe(original.name);
    expect(pin!.noStamp).toBe(true);
    expect(publicMap(pin!)).toMatch(new RegExp("/" + key.slice(1) + "$"));
    expect(pin!.access?.hint).toContain("未还原");
    const target = walkTarget(original);
    const exterior = walkTarget(host);
    expect(target.key).toBe(key);
    expect(target.name).toBe(original.name);
    expect(target.reference?.hostKey).toBe(hostKey);
    expect(target.reference?.hint).toContain(name);
    expect(target.reference?.hint).toContain("未还原");
    expect(target.reference?.hint).not.toContain("店店");
    expect(target.entrance).toBeDefined();
    expect(target.entrance).toEqual(exterior.entrance);
    expect([target.x, target.z, target.pitch]).toEqual([exterior.x, exterior.z, exterior.pitch]);
    expect(walkTarget(pin!, true)).toEqual(target);
    expect(exterior.reference).toBeUndefined();
    expect(hostFacility(hostKey)).toBeUndefined();
  });
}

test("the Yifu AED remains a medical pin without a hosted facility route", () => {
  const [aed] = searchPlaces("AED（逸夫楼大堂入口右侧）", "医疗");
  expect(aed!.key).toBe("p422817");
  expect(hostFacility(aed!.key)).toBeUndefined();
  expect(walkTarget(aed!).reference).toBeUndefined();
});
