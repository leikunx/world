import { expect, test } from "bun:test";
import { campusPlaces, publicMap, searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { nearbyFacility, scienceCafe } from "../src/pages/home/nearby-facilities";

const approximatePins = [
  ["校园文创产品店（科学艺术中心）", "科艺中心文创", "商店", "p394531", "未还原店面"],
  ["三角公厕", "三角厕所", "公厕", "p389970", "未还原设施"],
  ["南强二移动公厕", "南强二移动厕所", "公厕", "p389980", "未还原设施"],
  ["群贤二公厕", "群贤二厕所", "公厕", "p389967", "未还原设施"],
] as const;

for (const [name, alias, category, key, limitation] of approximatePins) {
  test(name + " · search resolves the existing map pin and its outdoor reference", () => {
    const [place] = searchPlaces(name, category);
    expect(place?.key).toBe(key);
    expect(searchPlaces(alias, category).map((p) => p.key)).toEqual([key]);
    expect(place?.access?.hint).toContain(limitation);
    expect(nearbyFacility(key)?.arrivalHint).toContain(limitation);
    expect(publicMap(place!)).toMatch(new RegExp("/" + key.slice(1) + "$"));
    const target = walkTarget(place!);
    expect(target.entrance).toBeUndefined();
    expect(walkTarget(place!, true)).toEqual(target);
    if (key === "p394531") {
      expect([place?.x, place?.z]).toEqual([-644.3, -139.9]);
      expect([target.x, target.z]).toEqual([-637.2, -132.8]);
    }
  });
}

test("the historical café entry resolves its host without inventing another walk point", () => {
  const host = campusPlaces.find((p) => p.key === scienceCafe.parentKey)!;
  for (const query of [scienceCafe.name, ...scienceCafe.aliases]) {
    const matches = searchPlaces(query, "");
    expect(matches).toEqual([host]);
    expect(walkTarget(matches[0]!)).toEqual(walkTarget(host));
  }
  expect(scienceCafe.label).toBe("入口未核定");
  expect(campusPlaces.some((p) => p.name === scienceCafe.name)).toBe(false);
});

test("the other campus shop and the AED keep their original identities", () => {
  const otherShop = searchPlaces("校园文创产品店（克立楼）", "商店")[0]!;
  expect(otherShop.key).toBe("p394529");
  expect(nearbyFacility(otherShop.key)).toBeUndefined();
  const medical = searchPlaces("AED（科艺中心2楼入口）", "医疗")[0]!;
  expect(medical.key).toBe("p395602");
  expect(nearbyFacility(medical.key)).toBeUndefined();
});
