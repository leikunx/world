import { expect, test } from "bun:test";
import { dependencies } from "../walk-preload";
import { entryProfile } from "../../frontend-web-ux/src/entry-profile";

test("direct views and quality overrides agree before and after module loading", () => {
  const profile = (path: string, search = "", coarse = false) =>
    entryProfile(path, new URLSearchParams(search), coarse);
  for (const path of ["/campus.html", "/campus", "/sky-view"])
    for (const query of ["", "mode=sandbox", "mode=whitebox", "quality=high"])
      expect(profile(path, query, true).directMap).toBe(true);
  expect(profile("/", "mode=sandbox").directMap).toBe(true);
  expect(profile("/")).toEqual({ directMap: false, small: false });
  expect(profile("/", "prefetch=0&place=gate", true)).toEqual({ directMap: false, small: true });
  expect(profile("/", "quality=mobile", false).small).toBe(true);
  expect(profile("/", "quality=high", true).small).toBe(false);
});

test("preload the static walk graph once, then only full quality's extra dependencies", () => {
  const graph = new Map([
    ["index", ["engine", "kit"]],
    ["walk", ["kit", "plant", "land"]],
    ["plant", ["engine", "land"]],
    ["contact", ["engine", "land", "reflect"]],
    ["reflect", ["engine"]],
    ["land", ["kit"]],
    ["kit", ["engine"]],
    ["engine", []],
    ["drawing", []],
  ]);
  const seen = new Set<string>();
  expect(dependencies(graph, "index", seen)).toEqual(["index", "engine", "kit"]);
  expect(dependencies(graph, "walk", seen)).toEqual(["walk", "plant", "land"]);
  expect(dependencies(graph, "contact", seen)).toEqual(["contact", "reflect"]);
  expect(dependencies(graph, "contact", seen)).toEqual([]);
  expect(seen.has("drawing")).toBe(false);
  expect(() => dependencies(graph, "missing", seen)).toThrow("Missing walk dependency");
});
