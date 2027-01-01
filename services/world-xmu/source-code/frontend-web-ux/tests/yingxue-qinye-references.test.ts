import { expect, test } from "bun:test";
import {
  matchingCafes,
  matchingDirectoryHistory,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { nearbyFacility, qinyeRestroom } from "../src/pages/home/nearby-facilities";
import { yingxueCafeHistory } from "../src/pages/home/yingxue-cafe";

const resultKeys = (query: string, category = "") =>
  searchPlaces(query, category).map(({ key }) => key);

test("Yingxue café exact aliases resolve an independent school history entry", () => {
  const cafe = yingxueCafeHistory;
  for (const query of [cafe.name, ...cafe.aliases]) {
    expect(matchingDirectoryHistory(query, "餐饮")).toEqual(cafe);
    expect(resultKeys(query)).toEqual([]);
  }
  expect(matchingDirectoryHistory(cafe.name, "楼宇")).toBeUndefined();
});

test("Yingxue retains two institutional sources without a game location", () => {
  const cafe = yingxueCafeHistory;
  expect(cafe.hint).toContain("保欣丽英楼（嘉庚一）二楼");
  expect(cafe.hint).toContain("游戏内暂未还原，现址、入口及营业状态待核");
  expect(cafe.origin).toEqual({
    label: "厦大党委组织部 · 2013 年报道",
    url: "https://zzb.xmu.edu.cn/info/1061/17321.htm",
  });
  expect(cafe.additionalOrigin).toEqual({
    label: "厦大管理学院 · 2024 年青年论坛",
    url: "https://sm.xmu.edu.cn/info/1049/43514.htm",
  });
  for (const property of ["key", "parentKey", "walk", "view", "x", "z"])
    expect(cafe).not.toHaveProperty(property);
});

test("ordinary Yingxue and management building searches remain independent", () => {
  expect(resultKeys("映雪")).toEqual(["b382377"]);
  expect(resultKeys("映雪一")).toEqual(["b382377"]);
  expect(resultKeys("保欣丽英楼")).toEqual(["b382423"]);
  expect(resultKeys("管理学院")).toEqual(["b382423"]);
  expect(matchingDirectoryHistory("映雪")).toBeUndefined();
  expect(matchingDirectoryHistory("保欣丽英楼")).toBeUndefined();
});

test("the Phoenix café still uses the existing library frontage", () => {
  const query = "图书馆凤凰花咖啡屋";
  const [library] = searchPlaces(query, "");
  expect(library?.key).toBe("b382413");
  const target = walkTarget(library!);
  expect(target.key).toBe("b382413");
  expect(target.x).toBeCloseTo(-772.570567, 5);
  expect(target.z).toBeCloseTo(-460.527344, 5);
  expect(matchingCafes(library!.key, query)[0]?.origin.url).toBe(
    "https://zchqc.xmu.edu.cn/info/1362/3241.htm",
  );
});

test("the Qinye restroom search takes the diner to the shared outdoor reference", () => {
  const [wc] = searchPlaces("勤业餐厅一楼公厕", "公厕");
  for (const alias of qinyeRestroom.aliases) expect(resultKeys(alias)).toEqual([qinyeRestroom.key]);
  expect(nearbyFacility(qinyeRestroom.key)).toBe(qinyeRestroom);
  expect(wc).toMatchObject({ key: qinyeRestroom.key, x: -460.6, z: -407.2, noStamp: true });
  expect(wc?.view).toBeUndefined();
  const diner = searchPlaces("勤业餐厅", "餐饮").find(({ key }) => key === "b382489")!;
  expect(walkStart(wc!)).toEqual(walkStart(diner));
  const exterior = walkTarget(diner);
  for (const direct of [false, true])
    expect(walkTarget(wc!, direct)).toMatchObject({
      key: qinyeRestroom.key,
      x: exterior.x,
      z: exterior.z,
      entrance: exterior.entrance,
      reference: {
        label: "勤业餐厅楼外参考点",
        hint: "一楼公厕的入口和可用情况待核",
      },
    });
  expect(walkTarget(wc!).reference?.hostKey).toBeUndefined();
});
