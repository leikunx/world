import { expect, test } from "bun:test";
import { resourcePage } from "@libraries/world-resources/tests/page";
import { gzipSync } from "node:zlib";
import { allowPrefetch, download, prefetch } from "../model-parts";

test("promote explicit loads and pause optional work on hidden or limited connections", async () => {
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const install = (key: string, value: unknown) => {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true });
  };
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const net = Object.assign(new EventTarget(), {
    effectiveType: "4g",
    saveData: false,
    downlink: 20,
  });
  const nav = { connection: net, onLine: true };
  const location = { search: "" };
  const calls: string[] = [];
  const finish = new Map<string, () => void>();
  try {
    install("document", doc);
    install("navigator", nav);
    install("location", location);
    install(
      "window",
      Object.assign(new EventTarget(), { requestIdleCallback: (f: () => void) => f() }),
    );
    install(
      "fetch",
      (url: string, options: RequestInit) =>
        new Promise<Response>((resolve) => {
          calls.push(url + "/" + options.priority);
          finish.set(url, () => resolve(new Response(gzipSync(url))));
        }),
    );
    expect(allowPrefetch()).toBe(true);
    for (const kind of ["slow-2g", "2g", "3g"]) {
      net.effectiveType = kind;
      expect(allowPrefetch()).toBe(false);
    }
    net.effectiveType = "4g";
    nav.onLine = false;
    expect(allowPrefetch()).toBe(false);
    nav.onLine = true;
    net.downlink = 0.5;
    expect(allowPrefetch()).toBe(false);
    net.downlink = 20;
    location.search = "?prefetch=0";
    prefetch(["disabled"]);
    location.search = "";
    net.saveData = true;
    prefetch(["first", "second", "third", "fourth"]);
    expect(calls).toEqual([]);
    net.saveData = false;
    net.dispatchEvent(new Event("change"));
    expect(calls).toEqual(["first/low", "second/low"]);
    doc.hidden = true;
    const one = download(["first"]);
    const four = download(["fourth"]);
    expect(calls).toEqual(["first/low", "second/low", "fourth/auto"]);
    for (const key of ["first", "second", "fourth"]) finish.get(key)!();
    expect(new TextDecoder().decode(await one)).toBe("first");
    expect(new TextDecoder().decode(await four)).toBe("fourth");
    expect(calls).toHaveLength(3);
    doc.hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(calls.at(-1)).toBe("third/low");
    const three = download(["third"]);
    finish.get("third")!();
    await three;
    expect(calls).toHaveLength(4);
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

test("preloaded campus parts match the browser and only interrupted downloads retry", async () => {
  const original = globalThis.fetch;
  const doc = Object.getOwnPropertyDescriptor(globalThis, "document");
  const nav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const calls: { url: string; options: RequestInit }[] = [];
  try {
    Object.defineProperty(globalThis, "document", { value: { hidden: false }, configurable: true });
    Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true });
    globalThis.fetch = (async (url: string, options: RequestInit) => {
      calls.push({ url, options });
      if (calls.length === 1) throw new TypeError("Load failed");
      if (url.endsWith("missing.bin")) return new Response(null, { status: 404 });
      return new Response(gzipSync(url));
    }) as typeof fetch;
    const path = "/assets/campus-0-mesh_001.bin";
    expect(new TextDecoder().decode(await download([path]))).toBe(path);
    expect(calls.length).toBe(2);
    for (const { options } of calls)
      expect(options).toMatchObject({ mode: "no-cors", credentials: "include", redirect: "error" });
    await expect(download(["/assets/missing.bin"])).rejects.toThrow("HTTP 404");
    expect(calls.length).toBe(3);
    expect(calls[2].options).toMatchObject({ mode: "cors", credentials: "same-origin" });
  } finally {
    globalThis.fetch = original;
    if (doc) Object.defineProperty(globalThis, "document", doc);
    else Reflect.deleteProperty(globalThis, "document");
    if (nav) Object.defineProperty(globalThis, "navigator", nav);
    else Reflect.deleteProperty(globalThis, "navigator");
  }
});

test("an explicit read can recover a live prefetch without restarting its other parts", async () => {
  using page = resourcePage("XA_ASSETS", "opening");
  Object.assign(page.win, { requestIdleCallback: (run: () => void) => run() });
  const first = Promise.withResolvers<Response>();
  const data = gzipSync("dome");
  const urls = ["roof", "glass"];
  page.respond.set("roof", () => first.promise);
  page.respond.set("glass", () => new Response(data.subarray(9)));
  prefetch(urls);
  const a = download(urls);
  const b = download(urls);
  expect(page.calls.map(({ init }) => init.priority)).toEqual(["low", "low"]);
  page.respond.set("roof", () => new Response(data.subarray(0, 9)));
  first.reject(new TypeError("interrupted"));
  const results = await Promise.all([a, b]);
  expect(results.map((bytes) => new TextDecoder().decode(bytes))).toEqual(["dome", "dome"]);
  expect(page.calls.map(({ url, init }) => [url, init.priority, init.cache])).toEqual([
    ["roof", "low", "force-cache"],
    ["glass", "low", "force-cache"],
    ["roof", "auto", "force-cache"],
  ]);
});
