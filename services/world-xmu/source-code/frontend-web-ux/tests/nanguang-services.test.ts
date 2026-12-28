import { expect, test } from "bun:test";
import { around, byKey, metres, stampRange } from "../../backend-service/social-sites";
import { matchingCafes, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { groundLevel } from "../src/pages/home/game";
import {
  chengzhiCafe,
  chengzhiCafeExterior,
  nanguangParcelReference,
  nanguangRestroomExterior,
  nanguangRestroomReference,
} from "../src/pages/home/nanguang-services";

const resultKeys = (query: string, category = "") =>
  searchPlaces(query, category).map(({ key }) => key);

test("the Nanguang parcel record keeps both names, the source dates and its map pin", () => {
  for (const query of ["南光鸟箱", "南光鸟箱驿站", "南光快递驿站"])
    expect(resultKeys(query, "邮局物流")).toEqual([nanguangParcelReference.key]);

  const [record] = searchPlaces("南光鸟箱驿站", "邮局物流");
  expect(record).toMatchObject({
    ...nanguangParcelReference,
    name: "南光鸟箱",
    kind: "邮局物流",
    x: -422.8,
    z: -44.6,
  });
  expect(record!.access?.hint).toContain("南光餐厅旁");
  expect(record!.origin?.label).toContain("2024-08-22");
  expect(nanguangParcelReference.additionalOrigin.label).toContain("2026-12-21");
});

test("the restroom pin leads to the outdoor junction with no facility or building stamp", () => {
  for (const query of ["南光公厕", "南光卫生间", "南光六公厕"])
    expect(resultKeys(query, "公厕")).toEqual([nanguangRestroomReference.key]);

  const [place] = searchPlaces("南光公厕", "公厕");
  expect(place).toMatchObject({
    ...nanguangRestroomReference,
    kind: "公厕",
    x: -455.1,
    z: -68.4,
  });
  const start = walkStart(place!);
  expect(start).toMatchObject({ x: nanguangRestroomExterior.x, z: nanguangRestroomExterior.z });
  for (const walking of [false, true]) {
    const target = walkTarget(place!, walking);
    expect(target).toMatchObject(nanguangRestroomExterior);
    expect(target.entrance).toBeUndefined();
    expect(target.reference).toEqual({
      label: "南光六外侧路口",
      hint: "实际公厕入口和可用情况待核",
      hideStamp: true,
    });
  }
});

test("the Chengzhi café query selects the dated record on the original building pin", () => {
  const { parentKey } = chengzhiCafe;
  for (const query of [chengzhiCafe.name, ...chengzhiCafe.aliases]) {
    expect(resultKeys(query)).toEqual([parentKey]);
    expect(matchingCafes(parentKey, query)).toEqual([chengzhiCafe]);
  }
  expect(matchingCafes(parentKey, "成智楼")).toEqual([]);
  expect(chengzhiCafe.origin.label).toContain("2012-03-13");
  expect(chengzhiCafe.hint).toContain("营业状态待核");
  expect(chengzhiCafeExterior.reference).toEqual({
    label: "成智楼外参考点",
    hint: "咖啡厅门面、入口、视野和营业状态待核",
    hideStamp: true,
  });
  expect(Object.hasOwn(chengzhiCafeExterior, "entrance")).toBe(false);
});

test("the reference suppresses stamps even when a nearby building is in range", () => {
  for (const [target, stampKey] of [
    [nanguangRestroomExterior, "b382456"],
    [chengzhiCafeExterior, "b382432"],
  ] as const) {
    const { x, z } = target;
    const point = { x, z, y: groundLevel(x, z) };
    const site = byKey.get(stampKey)!;
    expect(around(point).map((entry) => entry.site)).toContain(site);
    expect(metres(site, point)).toBeLessThan(stampRange);
    expect(target.reference.hideStamp).toBe(true);
  }
});
