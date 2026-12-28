import { expect, test } from "bun:test";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";

const key = "b390021";
const displayName = "萨本栋楼 · 海韵教学楼";

test("the Haiyun teaching building's old name and notice aliases share one entrance", () => {
  for (const query of [
    "海韵教学楼",
    "海韵园教学楼",
    "萨本栋楼",
    "萨本栋",
    "海韵园萨本栋楼",
    "海韵园 萨本栋楼",
    "海韵园萨本栋楼（海韵教学楼）",
    "海韵园　萨本栋楼 ( 海韵教学楼 ) ",
    "（海韵教学楼）",
    displayName,
  ]) {
    const places = searchPlaces(query, "");
    expect(places.map((place) => place.key)).toEqual([key]);
    const place = places[0]!;
    expect(place).toMatchObject({ name: "海韵教学楼", displayName, access: { label: "两层教室" } });
    for (const direct of [false, true]) {
      const target = walkTarget(place, direct);
      expect(target).toMatchObject({ key, name: displayName });
      expect(target.x).toBeCloseTo(902.322283, 5);
      expect(target.z).toBeCloseTo(456.450796, 5);
      expect(target.entrance!.x).toBeCloseTo(903.477222, 5);
      expect(target.entrance!.z).toBeCloseTo(443.652803, 5);
    }
  }
});

test("teaching aliases leave the gate, stop, apartments and institute distinct", () => {
  const keysFor = (query: string) => searchPlaces(query, "").map((place) => place.key);
  expect(keysFor("海韵园")).toEqual(expect.arrayContaining(["b392913", "b390018", key]));
  expect(keysFor("海韵园校门")).toEqual(["b392913"]);
  expect(keysFor("曾厝垵西路站")).toEqual(["p389913"]);
  expect(keysFor("学生公寓教学楼")).toEqual(["b390034"]);
  expect(keysFor("智能制造学院")).toEqual(["b382400"]);
  expect(keysFor("萨本栋微米纳米科学技术研究院")).not.toContain(key);
});

test("楼群方向词仍可单独检索，楼名精确命中不混入相邻翼", () => {
  for (const [name, key] of [
    ["海韵教学楼群东端", "east-1"],
    ["海韵教学楼群西端", "east-3"],
  ] as const) {
    expect(searchPlaces(name, "")[0]?.key).toBe(key);
  }
  expect(searchPlaces("海韵教学楼", "").map((p) => p.key)).toEqual(["b390021"]);
});
