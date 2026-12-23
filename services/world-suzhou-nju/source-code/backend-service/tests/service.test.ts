import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../index";
test("API is read only and does not serve games or saves in production", async () => {
  const api = await createApp();
  const call = (route: string, method = "GET") =>
    api(new Request("http://localhost" + route, { method }));
  expect(await (await call("/api/health")).json()).toEqual({
    service: "world-suzhou-nju",
    status: "ok",
    campus: "nju-suzhou",
  });
  expect((await call("/api/version")).headers.get("Cache-Control")).toBe("no-store");
  for (const path of ["/", "/sky_view", "/api/save"]) expect((await call(path)).status).toBe(404);
  expect((await call("/api/save", "POST")).status).toBe(405);
});
test("preview handles canonical URLs, cache headers and redirects like the site", async () => {
  const dir = await mkdtemp(join(tmpdir(), "nju-test-"));
  try {
    await Bun.write(join(dir, "index.html"), "Campus");
    const asset = "/assets/engine-Za123456.js";
    const model = "/assets/part-Yb654321.bin";
    await Bun.write(join(dir, model), "compressed");
    await Bun.write(join(dir, asset), "payload");
    await Bun.write(join(dir, asset + ".gz"), Bun.gzipSync("payload"));
    const app = await createApp(dir);
    const call = (path: string, encoding = "identity") =>
      app(new Request("http://localhost" + path, { headers: { "Accept-Encoding": encoding } }));
    for (const path of ["/", "/sky_view", "/sky_view?mode=sandbox", "/sky-view", "/campus"]) {
      const res = await call(path);
      expect(await res.text()).toBe("Campus");
      expect(res.headers.get("Cache-Control")).toBe("no-cache");
    }
    expect((await call("/sky_view/?mode=sandbox")).headers.get("Location")).toBe(
      "/sky_view?mode=sandbox",
    );
    const compressed = await call(model, "br, gzip");
    expect(compressed.headers.get("Content-Encoding")).toBeNull();
    expect(await compressed.text()).toBe("compressed");
    const r = await call(asset, "br, gzip");
    expect(r.headers.get("Content-Encoding")).toBe("gzip");
    expect(r.headers.get("Cache-Control")).toContain("immutable");
    expect((await call(asset, "gzip;q=0")).headers.get("Content-Encoding")).toBeNull();
    for (const path of ["/assets/missing.bin", "/models/egret.glb", "/index.ts", "/api/nope"])
      expect((await call(path)).status).toBe(404);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
