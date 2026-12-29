import { expect, test } from "bun:test";
import { mapPageEntry } from "../src/vite";

function mount() {
  const plugin = mapPageEntry("map", "https://example.test");
  type Server = Parameters<typeof plugin.configureServer>[0];
  const hooks: Parameters<Server["middlewares"]["use"]>[0][] = [];
  plugin.configureServer({ middlewares: { use: (hook) => hooks.push(hook) } });
  expect(hooks).toHaveLength(1);
  return hooks[0]!;
}

test("entry names and HTML origins are independent for each service", () => {
  const a = mapPageEntry("a", "https://a.test");
  const b = mapPageEntry("b", "https://b.test");
  expect([a.name, b.name]).toEqual(["a", "b"]);
  const html = "%ORIGIN%/ %ORIGIN%/sky-view %origin%";
  expect(b.transformIndexHtml(html)).toBe("https://b.test/ https://b.test/sky-view %origin%");
  expect(a.transformIndexHtml(html)).toBe("https://a.test/ https://a.test/sky-view %origin%");
});

test("map and sky aliases select the correct page before continuing once", () => {
  const handle = mount();
  for (const [path, page] of [
    ["/map", "/index.html"],
    ["/map.html", "/index.html"],
    ["/sky-view", "/white.html"],
    ["/sky-view/", "/white.html"],
  ] as const) {
    for (const query of ["", "?", "?mode=sandbox&x=1&x=+%2F?z"]) {
      const request = { url: path + query };
      const seen: string[] = [];
      handle(request, {}, () => seen.push(request.url));
      expect(seen).toEqual([page + query]);
      expect(request.url).toBe(page + query);
    }
  }
});

test("unrelated requests pass through without a URL assignment", () => {
  const handle = mount();
  for (const url of [
    undefined,
    "",
    "/",
    "/map/",
    "/map.html/",
    "/mapxhtml",
    "/map/tile",
    "/maps",
    "/sky-view//",
    "/sky-view.html",
    "/sky_view",
    "/sky-view/north",
    "/api/?to=/map",
    "/index.html",
    "/white.html",
    "/MAP",
    "/map#hash",
  ]) {
    const request = Object.freeze({ url });
    let count = 0;
    handle(request, {}, () => count++);
    expect(count).toBe(1);
    expect(request.url).toBe(url);
  }
});

test("downstream failures propagate without retrying the middleware", () => {
  const handle = mount();
  const request = { url: "/sky-view/?keep" };
  const failure = new Error("downstream failed");
  let calls = 0;
  expect(() =>
    handle(request, {}, () => {
      calls++;
      throw failure;
    }),
  ).toThrow(failure);
  expect(request.url).toBe("/white.html?keep");
  expect(calls).toBe(1);
});
