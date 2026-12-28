import { expect, test } from "bun:test";
import {
  matchingDirectoryHistory,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import {
  softwareDirectoryPlaces,
  softwareDirectoryTarget,
  softwareParkRestaurant,
} from "../src/pages/home/software-directory";
import type { WalkTarget } from "../src/pages/home/game";
import { softwareParkArcade, softwareParkWestGate } from "../src/pages/home/software-park-walk";

test("software park directory cards use the corresponding playable walks", () => {
  const [park, gate, arcade] = softwareDirectoryPlaces;
  expect(park?.key).toBe("software");
  expect([park?.x, park?.z]).toEqual([1066, 359]);
  expect(park?.view).toBe("?place=厦门软件园一期");
  expect(gate?.key).toBe("software-park-west-gate");
  expect(arcade?.key).toBe("software-park-west-arcade");
  expect(gate?.related?.key).toBe(arcade?.key);
  for (const [place, target] of [
    [park!, softwareParkWestGate],
    [gate!, softwareParkWestGate],
    [arcade!, softwareParkArcade],
  ] as const) {
    expect(softwareDirectoryTarget(place.key)).toBe(target);
    const { x, z, yaw } = walkStart(place);
    const destination: WalkTarget = target;
    const focus = destination.lookAt ?? destination.entrance;
    expect([x, z, place.pitch]).toEqual([destination.x, destination.z, destination.pitch]);
    expect(focus).toBeDefined();
    expect(yaw).toBeCloseTo(Math.atan2(focus!.x - x, z - focus!.z), 9);
    expect(place.noStamp).toBe(true);
  }
  expect(gate?.walk).not.toEqual(arcade?.walk);
  expect(arcade?.access?.label).toContain("游戏楼外");
});

test("408 describes the documented address without a playable position", () => {
  const entry = softwareParkRestaurant;
  expect(entry.key).toBe("场所-408");
  expect(entry.label).toContain("入口待核");
  expect(entry.hint).toContain("海韵北路软件园一期");
  expect(entry.origin.url).toBe("https://hqjt.xmu.edu.cn/info/1023/273572.htm");
  expect(entry.related.key).toBe(softwareParkWestGate.key);
  expect(softwareDirectoryPlaces.some(({ key }) => key === entry.key)).toBe(false);
  expect(softwareDirectoryTarget(entry.key)).toBeUndefined();
  for (const field of ["x", "z", "walk", "look", "view", "entrance"])
    expect(Object.hasOwn(entry, field)).toBe(false);
});

test("map search distinguishes the park walks, the restaurant source and the apartment dining halls", () => {
  for (const query of ["345", "厦门软件园一期", "厦门软件园", "软件园"]) {
    const result = searchPlaces(query, "")[0]!;
    expect(result.key, query).toBe("software");
    expect(walkTarget(result), query).toEqual(softwareParkWestGate);
    expect(matchingDirectoryHistory(query), query).toBeUndefined();
  }
  for (const [query, target] of [
    ["软件园西门", softwareParkWestGate],
    ["软件园西侧柱廊", softwareParkArcade],
  ] as const) {
    const result = searchPlaces(query, "")[0]!;
    expect(result.key, query).toBe(target.key);
    expect(walkTarget(result), query).toEqual(target);
  }
  for (const query of ["408", "海韵园餐厅", "海韵餐厅", "软件园一期海韵园餐厅"]) {
    expect(matchingDirectoryHistory(query, "餐饮"), query).toBe(softwareParkRestaurant);
    expect(searchPlaces(query, "餐饮"), query).toHaveLength(0);
  }
  for (const [query, approach] of [
    ["098", "b390040"],
    ["海韵一期餐厅", "b390040"],
    ["099", "b390043"],
    ["海韵二期餐厅", "b390043"],
  ] as const) {
    const result = searchPlaces(query, "餐饮")[0]!;
    expect(walkTarget(result).key, query).toBe(approach);
    expect(matchingDirectoryHistory(query, "餐饮"), query).toBeUndefined();
  }
});
