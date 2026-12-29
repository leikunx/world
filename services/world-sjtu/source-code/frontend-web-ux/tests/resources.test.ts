import { expect, test } from "bun:test";
import { resourcePage } from "@libraries/world-resources/tests/page";

test("raw rider data is adopted once and motion gates the next missing part", async () => {
  using page = resourcePage("SJTU_ASSETS", "sjtuOpening");
  const { assets, initial, calls, respond, win } = page;
  const raw = new Uint8Array([1, 3, 7]);
  assets["actor.glb"] = ["first"];
  assets.nearby = ["first", "second", "third"];
  initial.set("first", {
    response: Promise.resolve(new Response(raw)),
    controller: new AbortController(),
  });
  respond.set("second", () => new Response(raw));
  respond.set("third", () => new Response(raw));

  const { modelBytes, prioritize, warm, setMoving } = await import("../resources");
  expect(Object.hasOwn(win, "sjtuOpening")).toBe(false);
  expect(new Uint8Array(await modelBytes("actor.glb"))).toEqual(raw);
  expect(initial.size).toBe(0);
  setMoving(true);
  warm("nearby");
  expect(calls).toHaveLength(0);
  setMoving(false);
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(calls.map(({ url, init }) => [url, init.priority])).toEqual([["second", "low"]]);
  expect(await page.slots(modelBytes)).toEqual([6, 2]);
  expect(await page.slots(modelBytes, prioritize)).toEqual([6, 2]);
});
