import { expect, test } from "bun:test";
import {
  directoryPlaces,
  matchingDirectoryHistory,
  matchingParkingApproach,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";

const resultKeys = (query: string, category = "") =>
  searchPlaces(query, category).map((place) => place.key);

const chemistryKeys = ["b382392", "b382394", "b387933"];

test("chemistry department queries lead with its three distinct buildings", () => {
  for (const query of ["化学学院", "化院", "化学化工学院", "厦大化院"]) {
    expect(resultKeys(query)).toEqual(chemistryKeys);
    expect(resultKeys(query, "楼宇")).toEqual(chemistryKeys);
  }
  expect(resultKeys("化工")).toEqual([...chemistryKeys, "b392905"]);
  expect(resultKeys("化工", "校门")).toEqual(["b392905"]);
});

test("specific buildings, gate names, and medical results retain their own entries", () => {
  expect(resultKeys("卢嘉锡楼")).toEqual(["b382392"]);
  expect(resultKeys("化学楼")).toEqual(["b382394"]);
  expect(resultKeys("化学报告厅")).toEqual(["b387933"]);
  expect(resultKeys("化工门")).toEqual(["b392905"]);
  expect(resultKeys("南侧门（原化工校门）")).toEqual(["b392905"]);
  expect(resultKeys("AED", "医疗")).toContain("p419422");
  expect(resultKeys("化院", "医疗")).toEqual([]);
});

test("Ea coffee is a historical directory reference without a mapped place", () => {
  for (const query of ["Ea咖啡", " ＥＡ 咖啡 ", "化学楼旁", "化学楼旁Ea咖啡"]) {
    const history = matchingDirectoryHistory(query);
    expect(history).toMatchObject({
      name: "化学楼旁Ea咖啡",
      label: "历史资料",
      origin: { url: "https://tw.xmu.edu.cn/info/1061/9265.htm" },
    });
    expect(history).not.toHaveProperty("placeKey");
    expect(history).not.toHaveProperty("walk");
    expect(resultKeys(query)).toEqual([]);
  }
  expect(matchingDirectoryHistory("Ea咖啡", "餐饮")).toBeDefined();
  expect(matchingDirectoryHistory("Ea咖啡", "楼宇")).toBeUndefined();
  expect(matchingDirectoryHistory("化学楼")).toBeUndefined();
  expect(matchingDirectoryHistory("咖啡")).toBeUndefined();
  expect(directoryPlaces.some((place) => place.name.includes("Ea咖啡"))).toBe(false);
});

test("the parking name finds the existing Lingyun 10 pedestrian approach", () => {
  const [building] = searchPlaces("凌云10", "居住");
  expect(building).toBeDefined();
  const ordinary = building!;
  const start = { x: -322.68, z: -585.33 };
  for (const query of ["凌云十号停车场", "凌云10号停车场", "凌云10停车场", "凌云十号楼停车场"]) {
    expect(searchPlaces(query, "居住")).toEqual([ordinary]);
    expect(resultKeys(query, "校门")).toEqual([]);
    expect(matchingParkingApproach(ordinary.key, query)?.label).toBe("车场旁入口");
    expect(walkStart(ordinary)).toMatchObject(start);
    expect(walkTarget(ordinary)).toMatchObject({ ...start, key: "b394444", name: "凌云10" });
    expect(walkTarget(ordinary, true)).toMatchObject(start);
  }
  expect(matchingParkingApproach(ordinary.key, "凌云10")).toBeUndefined();
  expect(matchingParkingApproach("b382394", "凌云十号停车场")).toBeUndefined();
});

test("chemistry has three exterior walks in one passport group, each with an explicit stamp", async () => {
  const { region, regions } = await import("../src/pages/home/stamp-book");
  const { sites } = await import("../../backend-service/social-sites");
  const { exteriorAt, exteriorName, exteriorStart } = await import(
    "../src/pages/home/outdoor-visit"
  );
  const keys = ["b382392", "b382394", "b387933"];
  expect(regions).toContain("化学楼群");
  expect(
    sites
      .filter((site) => region(site) === "化学楼群")
      .map((s) => s.key)
      .sort(),
  ).toEqual(keys);
  for (const key of keys) {
    const place = directoryPlaces.find((p) => p.key === key)!;
    expect(place.noStamp).toBe(true);
    const stop = walkStart(place);
    expect(exteriorStart(key)).toMatchObject(stop);
    expect(exteriorAt(stop.x, stop.z)).toBe(key);
    expect(exteriorName(key)).toBe(place.name);
    expect(walkTarget(place, true)).toMatchObject({ x: stop.x, z: stop.z, key });
  }
});
