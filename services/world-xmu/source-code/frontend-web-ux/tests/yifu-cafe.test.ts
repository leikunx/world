import { expect, test } from "bun:test";
import { directoryPlaces, matchingCafes, searchPlaces } from "../src/pages/home/campus-index";
import { yifuCafe } from "../src/pages/home/yifu-cafe";

test("Yifu's historical café resolves its existing hall and an outdoor reference", () => {
  const host = directoryPlaces.find((place) => place.key === yifuCafe.parentKey)!;
  expect(host.name).toBe("逸夫楼");
  expect(directoryPlaces.some((place) => place.name === yifuCafe.name)).toBe(false);
  for (const query of [yifuCafe.name, ...yifuCafe.aliases]) {
    expect(searchPlaces(query, "")).toEqual([host]);
    expect(matchingCafes(host.key, query)).toEqual([yifuCafe]);
  }
  expect(searchPlaces("咖啡", "").filter((place) => place.key === host.key)).toHaveLength(1);
  expect(yifuCafe.origin.url).toBe("https://iaec.xmu.edu.cn/info/1691/18981.htm");
  expect(yifuCafe.hint).toContain("现址与营业状态待核");
  expect(yifuCafe.arrival.label).toBe("逸夫楼大堂外参考点");
  expect(yifuCafe.arrival.hint).toContain("入口及营业状态待核");
});

test("ordinary Yifu search keeps the hall, restroom, and medical entry", () => {
  const places = searchPlaces("逸夫楼", "").map((place) => place.key);
  expect(places).toEqual(["b382466", "p389974", "p422817"]);
  expect(matchingCafes("b382466", "逸夫楼")).toEqual([]);
  expect(searchPlaces("AED（逸夫楼大堂入口右侧）", "医疗").map((place) => place.key)).toEqual([
    "p422817",
  ]);
});
