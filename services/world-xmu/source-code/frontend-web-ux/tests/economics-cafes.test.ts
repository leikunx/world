import { expect, test } from "bun:test";
import { matchingCafes, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import {
  economicsCafeHost,
  economicsCafeReferenceLabel,
  sanweiCafeReference,
  wangYananCafeReference,
} from "../src/pages/home/nearby-facilities";

const shops = [sanweiCafeReference, wangYananCafeReference];

test("the two Economics Building cafés are independently discoverable by name and alias", () => {
  for (const shop of shops)
    for (const query of [shop.name, ...shop.aliases]) {
      expect(searchPlaces(query, "").map(({ key }) => key)).toEqual([economicsCafeHost]);
      expect(matchingCafes(economicsCafeHost, query)).toEqual([shop]);
    }
  expect(matchingCafes(economicsCafeHost, "咖啡")).toEqual(shops);
  expect(matchingCafes(economicsCafeHost, "经济楼")).toEqual([]);
  expect(matchingCafes(economicsCafeHost, "王亚南经济研究院")).toEqual([]);
});

test("the historical descriptions preserve identity and disclose missing access", () => {
  expect(sanweiCafeReference.hint).toContain("经济楼新楼五楼");
  expect(wangYananCafeReference.hint).toContain("经济楼一楼图书馆外");
  for (const shop of shops) {
    expect(shop.hint).toContain("2014 年校方旧闻");
    expect(shop.hint).toContain("游戏内暂未还原，入口及营业状态待核");
    expect(shop.hint).toContain(economicsCafeReferenceLabel);
    expect(shop.origin.url).toBe("https://wise.xmu.edu.cn/info/1831/153361.htm");
    expect(shop).not.toHaveProperty("key");
    expect(shop).not.toHaveProperty("walk");
    expect(shop).not.toHaveProperty("view");
  }
});

test("each café uses the same walking point and bearing as the ordinary building", () => {
  const [building] = searchPlaces("经济楼", "楼宇");
  expect(building?.key).toBe(economicsCafeHost);
  const exterior = walkTarget(building!);
  const pose = walkStart(building!);
  for (const shop of shops) {
    const [hit] = searchPlaces(shop.name, "楼宇");
    expect(hit).toBe(building);
    expect(walkTarget(hit!)).toEqual(exterior);
    expect(walkStart(hit!)).toEqual(pose);
  }
});
