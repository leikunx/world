import { expect, test } from "bun:test";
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
