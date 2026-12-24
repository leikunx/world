import { expect, test } from "bun:test";
import { checkStaticImports } from "../static-imports";

test("cold routes may share geometry, but emitted modules must not initialize each other", () => {
  const graph = new Map([
    ["game", ["campus", "navigation"]],
    ["campus", ["exterior"]],
    ["navigation", ["campus", "exterior"]],
    ["exterior", []],
  ]);
  expect(() => checkStaticImports(graph)).not.toThrow();
  graph.set("exterior", ["campus"]);
  expect(() => checkStaticImports(graph)).toThrow("campus -> exterior -> campus");
  graph.set("exterior", []);
  graph.set("atlas", ["labels"]);
  graph.set("labels", ["atlas"]);
  expect(() => checkStaticImports(graph)).toThrow("atlas -> labels -> atlas");
});
