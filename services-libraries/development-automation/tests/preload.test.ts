import { expect, test } from "bun:test";
import { preloadDependencies } from "../src/preload";

test("emit each module, its styles, then static imports in source order across entries", () => {
  const graph = new Map([
    ["one", { imports: ["a", "b", "a"], styles: new Set(["reset.css", "one.css"]) }],
    ["a", { imports: ["leaf", "one"], styles: new Set(["reset.css", "a.css"]) }],
    ["leaf", { imports: ["a"] }],
    ["b", { imports: ["leaf"] }],
    ["two", { imports: ["b", "c"] }],
    ["c", { imports: [] }],
  ]);
  const seen = new Set(["base"]);
  const reads: string[] = [];
  const read = (name: string) => {
    reads.push(name);
    return graph.get(name)!;
  };
  const first = ["one", "reset.css", "one.css", "a", "a.css", "leaf", "b"];
  expect(preloadDependencies("one", seen, read)).toEqual(first);
  expect(preloadDependencies("base", seen, read)).toEqual([]);
  expect(preloadDependencies("two", seen, read)).toEqual(["two", "c"]);
  expect([...seen]).toEqual(["base", ...first, "two", "c"]);
  expect(reads).toEqual(["one", "a", "leaf", "b", "two", "c"]);
});

test("leave the missing import out of seen and preserve the service error", () => {
  const seen = new Set<string>();
  const error = new Error("missing scene");
  const walk = () =>
    preloadDependencies("root", seen, (name) => {
      if (name === "scene") throw error;
      return { imports: ["scene", "later"] };
    });
  expect(walk).toThrow(error);
  expect([...seen]).toEqual(["root"]);
});

test("a long chain does not depend on the call stack", () => {
  const count = 20_000;
  const result = preloadDependencies("0", new Set(), (name) => ({
    imports: [String((Number(name) + 1) % count)],
  }));
  expect(result).toHaveLength(count);
  expect(result.at(-1)).toBe(String(count - 1));
});
