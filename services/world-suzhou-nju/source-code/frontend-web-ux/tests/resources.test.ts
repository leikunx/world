import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { resourcePage } from "@libraries/world-resources/tests/page";

test("actor parts are gzip and the remaining neighbor loads in order when visible", async () => {
  using page = resourcePage("NJU_ASSETS", "njuOpening");
  const { assets, initial, calls, respond, win } = page;
  const raw = new Uint8Array([1, 3, 7]);
  assets["actor.glb"] = ["actor"];
  initial.set("actor", {
    response: Promise.resolve(new Response(gzipSync(raw))),
    controller: new AbortController(),
  });
  assets.nearby = ["a", "b"];
  for (const key of assets.nearby) respond.set(key, () => new Response(raw));

  const { modelBytes, prioritize, warm } = await import("../resources");
  expect(Object.hasOwn(win, "njuOpening")).toBe(false);
  expect(new Uint8Array(await modelBytes("actor.glb"))).toEqual(raw);
  expect(initial.size).toBe(0);
  page.document.hidden = true;
  warm("nearby");
  expect(calls).toHaveLength(0);
  page.document.hidden = false;
  page.document.dispatchEvent(new Event("visibilitychange"));
  await new Promise<void>((resolve) => setImmediate(resolve));
  expect(calls.map(({ url, init }) => [url, init.priority])).toEqual([
    ["a", "low"],
    ["b", "low"],
  ]);
  expect(await page.slots(modelBytes)).toEqual([8, 8]);
  expect(await page.slots(modelBytes, prioritize)).toEqual([8, 8]);
});
