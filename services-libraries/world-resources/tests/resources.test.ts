import { resolveObjectURL } from "node:buffer";
import { expect, test } from "bun:test";
import { createResources } from "../src/resources";
import { resourcePage } from "./page";

type Page = ReturnType<typeof resourcePage>;
const flush = () => new Promise<void>((done) => setImmediate(done));
const raw = (value: number) => new Response(new Uint8Array([value]));
function loader(page: Page) {
  return createResources({
    assets: page.assets,
    initial: page.initial,
    autoLimit: 6,
    radar: "chart",
    superseded: Symbol("stale"),
    rawModel: () => true,
  });
}

test("adopt the HTML response once, share a single failed part's reload and preserve order", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const queue = loader(page);
  page.assets.model = ["head", "body", "tail"];
  const controller = new AbortController();
  page.initial.set("head", { controller, response: Promise.resolve(raw(1)) });
  let attempt = 0;
  page.respond.set("body", () => (++attempt === 1 ? new Response(null) : raw(2)));
  page.respond.set("tail", () => raw(3));

  expect(queue.available("constructor")).toBeFalse();
  queue.startDownload("unknown");
  queue.startDownload("model");
  const reads = await Promise.all([queue.modelBytes("model"), queue.modelBytes("model")]);
  for (const bytes of reads) expect(new Uint8Array(bytes)).toEqual(new Uint8Array([1, 2, 3]));
  expect(controller.signal.aborted).toBeFalse();
  expect(page.initial.size).toBe(0);
  expect(page.calls.map(({ url, init }) => [url, init.cache])).toEqual([
    ["body", undefined],
    ["tail", undefined],
    ["body", "reload"],
  ]);

  // The same URLs in another queue must not reuse this page's cached body.
  page.respond.set("head", () => raw(4));
  expect(new Uint8Array(await loader(page).modelBytes("model"))[0]).toBe(4);
  expect(new Uint8Array(await queue.modelBytes("model"))[0]).toBe(1);
});

test("a null opening map falls back to a normal fetch", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  page.assets.model = ["part"];
  page.respond.set("part", () => raw(4));
  const queue = createResources({
    assets: page.assets,
    initial: null,
    radar: "chart",
    autoLimit: 6,
    superseded: Symbol("stale"),
    rawModel: () => true,
  });
  expect(new Uint8Array(await queue.modelBytes("model"))).toEqual(new Uint8Array([4]));
  expect(page.calls.map(({ url }) => url)).toEqual(["part"]);
});

test("reject lengths and decoded streams at 100 KB without retrying a permanent error", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const queue = loader(page);
  page.assets.model = ["part"];
  page.respond.set("part", () => new Response("x", { headers: { "Content-Length": "100000" } }));
  await expect(queue.modelBytes("model")).rejects.toThrow("Invalid resource length");
  page.respond.set(
    "part",
    () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(new Uint8Array(99_999));
            c.enqueue(new Uint8Array(1));
            c.close();
          },
        }),
      ),
  );
  await expect(queue.modelBytes("model")).rejects.toThrow("Oversized resource");
  page.respond.set("part", () => new Response(null, { status: 404 }));
  await expect(queue.modelBytes("model")).rejects.toThrow("Resource failed 404");
  page.respond.set(
    "part",
    () =>
      new Response(new Uint8Array(99_999), {
        headers: { "Content-Encoding": "gzip", "Content-Length": "10" },
      }),
  );
  expect((await queue.modelBytes("model")).byteLength).toBe(99_999);
  expect(page.calls.map(({ init }) => init.cache)).toEqual([
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
});

test("only nonempty progress moves the inactivity deadline and a stalled opening is aborted", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const alarms: Array<{ delay: number; fire: () => void }> = [];
  page.win.setTimeout = (fire, delay) => {
    alarms.push({ delay, fire });
    return setTimeout(fire, delay);
  };
  const queue = loader(page);
  page.assets.model = ["part"];
  const controller = new AbortController();
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(c) {
        stream = c;
        controller.signal.addEventListener("abort", () => c.error(new Error("aborted")));
      },
    }),
  );
  page.initial.set("part", { controller, response: Promise.resolve(response) });
  page.respond.set("part", () => raw(7));
  const read = queue.modelBytes("model");
  await flush();
  const first = alarms.at(-1)!;
  stream.enqueue(new Uint8Array(0));
  await flush();
  expect(alarms.at(-1)).toBe(first);
  stream.enqueue(new Uint8Array([5]));
  await flush();
  const next = alarms.at(-1)!;
  expect(next).not.toBe(first);
  expect(next.delay).toBe(30_000);
  next.fire();
  expect(new Uint8Array(await read)).toEqual(new Uint8Array([7]));
  expect(controller.signal.aborted).toBeTrue();
  expect(response.body?.locked).toBeFalse();
  expect(page.calls.map(({ init }) => init.cache)).toEqual(["reload"]);
});

test("a visible choice can promote a hidden queued part without reviving the old view", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const stale = Symbol("stale");
  const queue = createResources({
    assets: page.assets,
    autoLimit: 8,
    radar: "chart",
    superseded: stale,
    rawModel: () => true,
  });
  page.assets.image = ["a"];
  page.respond.set("a", () => raw(6));
  page.document.hidden = true;
  const old = queue.modelBytes("image", "auto", () => false).catch((error: unknown) => error);
  expect(page.calls).toHaveLength(0);
  queue.prioritize("image");
  expect(await old).toBe(stale);
  expect(new Uint8Array(await queue.modelBytes("image"))).toEqual(new Uint8Array([6]));
  expect(page.calls.map(({ init }) => init.priority)).toEqual(["high"]);
});

test("a promoted live prefetch inherits foreground retry priority", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const queue = loader(page);
  page.assets.neighbor = ["part"];
  let fail!: (error: unknown) => void;
  page.respond.set(
    "part",
    () =>
      new Promise<Response>((_, reject) => {
        fail = reject;
      }),
  );
  queue.warm("neighbor");
  const selected = queue.modelBytes("neighbor");
  page.respond.set("part", () => raw(1));
  fail(new TypeError("interrupted"));
  expect((await selected).byteLength).toBe(1);
  expect(page.calls.map(({ init }) => [init.priority, init.cache])).toEqual([
    ["low", undefined],
    ["high", "reload"],
  ]);
});

test("disabled, slow or offline pages defer speculation and retain only the latest neighbor", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const queue = loader(page);
  page.assets.earlier = ["first"];
  page.assets.current = ["second"];
  page.respond.set("second", () => raw(2));
  page.location.search = "?prefetch=0";
  queue.warm("earlier");
  expect(queue.canWarm()).toBeFalse();
  page.location.search = "";
  page.network.onLine = false;
  expect(queue.canWarm()).toBeFalse();
  page.network.onLine = true;
  page.link.saveData = true;
  expect(queue.canWarm()).toBeFalse();
  page.link.saveData = false;
  page.link.effectiveType = "3g";
  expect(queue.canWarm()).toBeFalse();
  page.link.effectiveType = "4g";
  page.link.downlink = 1.499;
  queue.warm("current");
  expect(page.calls).toHaveLength(0);
  page.link.downlink = 1.5;
  page.link.dispatchEvent(new Event("change"));
  await flush();
  expect(page.calls.map(({ url, init }) => [url, init.priority])).toEqual([["second", "low"]]);
});

test("automatic retries pause after an offline error and resume once on reconnection", async () => {
  using page = resourcePage("TEST_ASSETS", "opening");
  const queue = loader(page);
  page.assets.model = ["tile"];
  page.network.onLine = false;
  page.respond.set("tile", () => {
    throw new TypeError("offline");
  });
  const job = queue.modelBytes("model", "auto");
  await flush();
  expect(page.calls).toHaveLength(1);
  page.respond.set("tile", () => raw(3));
  page.network.onLine = true;
  page.win.dispatchEvent(new Event("online"));
  expect((await job).byteLength).toBe(1);
  expect(page.calls.map(({ init }) => init.cache)).toEqual([undefined, "reload"]);
});

test("a split WebP can use a binary filename and a failed decode releases its URL", async () => {
  const urls: string[] = [];
  class Picture {
    src = "";
    async decode() {
      urls.push(this.src);
      const body = resolveObjectURL(this.src);
      expect(body?.type).toBe("image/webp");
      expect(await body?.text()).toBe("part1part2");
      if (urls.length === 1) throw Error("decode failed");
    }
  }
  using page = resourcePage("TEST_ASSETS", "opening", Picture);
  const queue = createResources({
    assets: page.assets,
    radar: "mask.bin",
    autoLimit: 8,
    superseded: Symbol("stale"),
  });
  page.assets["mask.bin"] = ["a", "b"];
  page.respond.set("a", () => new Response("part1"));
  page.respond.set("b", () => new Response("part2"));
  await expect(queue.loadRadar(() => true)).rejects.toThrow("decode failed");
  expect(resolveObjectURL(urls[0])).toBeUndefined();
  expect(queue.radarImage()).toBeUndefined();
  const next = queue.loadRadar(() => true);
  expect(queue.loadRadar(() => true)).toBe(next);
  await next;
  expect(queue.radarImage()?.src).toBe(urls[1]);
  expect(resolveObjectURL(urls[1])).toBeUndefined();
  expect(urls).toHaveLength(2);
  expect(page.calls.map(({ url }) => url)).toEqual(["a", "b"]);
});
