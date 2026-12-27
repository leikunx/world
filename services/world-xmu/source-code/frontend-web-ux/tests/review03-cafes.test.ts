import { expect, test } from "bun:test";
import {
  campusPlaces,
  directoryPlaces,
  matchingCafes,
  publicMap,
  searchPlaces,
  walkStart,
} from "../src/pages/home/campus-index";
import { cafeReferences } from "../src/pages/home/nearby-facilities";

const cases = [
  {
    name: "图书馆凤凰花咖啡屋",
    queries: ["凤凰花咖啡屋", "凤凰花咖啡厅"],
    key: "b382413",
    category: "文化",
    floor: "图书馆二楼休息区外露台",
    source: "https://zchqc.xmu.edu.cn/info/1362/3241.htm",
  },
  {
    name: "经济楼三味咖啡屋",
    queries: ["三味咖啡屋", "三味咖啡", "鹿鸣厅"],
    key: "b382397",
    category: "楼宇",
    floor: "经济楼新楼五楼",
    source: "https://wise.xmu.edu.cn/info/1831/153361.htm",
  },
  {
    name: "经济楼王亚南书院咖啡屋",
    queries: ["王亚南书院咖啡屋", "王亚南书院"],
    key: "b382397",
    category: "楼宇",
    floor: "经济楼一楼图书馆外",
    source: "https://wise.xmu.edu.cn/info/1831/153361.htm",
  },
];

for (const venue of cases) {
  test(venue.name + " resolves the existing host and its outdoor walk point", () => {
    const host = campusPlaces.find((place) => place.key === venue.key)!;
    const reference = cafeReferences.find((cafe) => cafe.name === venue.name);
    expect(reference?.parentKey).toBe(venue.key);
    expect(reference?.origin.url).toBe(venue.source);
    expect(reference?.label).toBe("入口未核定");
    expect(reference?.hint).toContain(venue.floor);
    expect(reference?.hint).toContain("营业状态待核");
    expect(reference?.hint).toContain("楼外参考点");
    expect(directoryPlaces.some((place) => place.name === venue.name)).toBe(false);
    for (const query of [venue.name, ...venue.queries]) {
      const matches = searchPlaces(query, "");
      expect(matches.map((place) => place.key)).toEqual([venue.key]);
      expect(walkStart(matches[0]!)).toEqual(walkStart(host));
      expect(matchingCafes(venue.key, query).map((cafe) => cafe.name)).toEqual([venue.name]);
      expect(searchPlaces(query, venue.category).map((place) => place.key)).toEqual([venue.key]);
      expect(searchPlaces(query, "医疗")).toEqual([]);
    }
  });
}

test("broad searches resolve each café host once and the library AED remains independent", () => {
  const cafes = searchPlaces("咖啡", "").map((place) => place.key);
  for (const key of ["b382413", "b382397", "b382415"]) {
    expect(cafes.filter((match) => match === key)).toHaveLength(1);
  }
  expect(matchingCafes("b382397", "咖啡").map((cafe) => cafe.name)).toEqual([
    "经济楼三味咖啡屋",
    "经济楼王亚南书院咖啡屋",
  ]);
  expect(searchPlaces("王亚南经济研究院", "").map((place) => place.key)).toEqual(["b382397"]);
  expect(matchingCafes("b382397", "王亚南经济研究院")).toEqual([]);
  expect(matchingCafes("b382413", "图书馆")).toEqual([]);
  expect(searchPlaces("图书馆", "").map((place) => place.key)).toContain("p395589");
  const medical = searchPlaces("AED（图书馆2楼过道）", "医疗");
  expect(medical.map((place) => place.key)).toEqual(["p395589"]);
  expect(publicMap(medical[0]!)).toBe("https://map.xmu.edu.cn/#/poi/detail/poi/395589");
});
