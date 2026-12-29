import { expect, test } from "bun:test";
import type { OutputBundle } from "rollup";
import { skyPreload } from "../sky-preload";

test("the sandbox starts both models before layer code without warming them on the white map", () => {
  const modules = [
    "main",
    "atlas/main",
    "game",
    "scene",
    "load-actor",
    "load-changfeng",
    "hall-directory",
    "dining-places",
    "field-plan",
    "photo-walk",
    "sports",
    "south-door-model",
    "lake",
    "bronze",
    "hall-plaza",
    "sizhen",
    "shuren-cast",
    "atlas/entry",
    "district/streets",
    "atlas/massing-layer",
    "atlas/sandbox-layer",
  ];
  const bundle = Object.fromEntries(
    modules.map((name) => [
      name + ".js",
      { type: "chunk", fileName: name + ".js", moduleIds: ["/src/" + name + ".ts"], imports: [] },
    ]),
  ) as unknown as OutputBundle;
  const models = [
    "architecture",
    "sports",
    "mingde",
    "changfeng",
    "egret-lite",
    "lanyu-lite",
    "lakeside",
    "gallery-cast",
  ];
  const script = skyPreload(
    bundle,
    models.map((name) => ({
      source: name + ".glb",
      length: 2,
      sha256: "",
      files: [name + "-1.bin", name + "-2.bin"],
    })),
  );
  const plan = JSON.parse(/const plan = (\{[^<]+?\});/.exec(script)![1]!);
  expect(plan.sandbox).toEqual([
    "architecture-1.bin",
    "architecture-2.bin",
    "sports-1.bin",
    "sports-2.bin",
    "atlas/sandbox-layer.js",
    "sports.js",
    "south-door-model.js",
  ]);
  expect(plan.white).toEqual(["atlas/massing-layer.js", "mingde-1.bin", "mingde-2.bin"]);
  expect(plan.shared).toEqual(["atlas/main.js"]);
});
