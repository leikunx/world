import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { createApp, version } from "../index";

const name = "world-sjtu";
const asset = "/assets/walk-12345_AB.js";
const script = "export const ready = true;";
const release = {
  version: "0.1.0",
  buildTime: "2026-12-24T15:00:00Z",
  commitId: "1".repeat(40),
  githubLink: "https://github.com/leikunx/world/commit/" + "1".repeat(40),
};
let root: string;
let serve: Awaited<ReturnType<typeof createApp>>;
function request(url: string, options: RequestInit = {}) {
  return new Request(new URL(url, "http://127.0.0.1:3036"), options);
}
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "world-sjtu-api-"));
  await mkdir(join(root, "assets"));
  await Promise.all([
    writeFile(join(root, "version.json"), JSON.stringify({ ...release, internal: "test-only" })),
    writeFile(join(root, "index.html"), "<title>测试</title>"),
    writeFile(join(root, asset), script),
    writeFile(join(root, asset + ".gz"), gzipSync(script)),
    writeFile(join(root, asset + ".br"), brotliCompressSync(script)),
    writeFile(join(root, "assets/gate-abcdef01.bin"), new Uint8Array([9, 7, 1])),
  ]);
  serve = await createApp(root);
});
afterAll(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});
test("production only exposes release metadata and health for this campus", async () => {
  const api = await createApp(undefined, join(root, "version.json"));
  const health = await api(request("/api/health"));
  expect(await health.json()).toEqual({ service: name, status: "ok", campus: "sjtu-minhang" });
  const v = await api(request("/api/version"));
  expect(v.headers.get("cache-control")).toBe("no-store");
  expect(await v.json()).toEqual({ service: name, ...release });
  expect((await api(request("/"))).status).toBe(404);
  expect((await api(request("/api/save"))).status).toBe(404);
  expect((await api(request("/api/health", { method: "HEAD" }))).status).toBe(200);
  for (const method of ["POST", "PUT", "DELETE", "PATCH"]) {
    const r = await api(request("/api/version", { method }));
    expect(r.status).toBe(405);
    expect(r.headers.get("allow")).toBe("GET, HEAD");
  }
  const missing = join(root, "incomplete.json");
  await writeFile(missing, JSON.stringify({ version: release.version }));
  await expect(version(missing)).rejects.toThrow("Missing release field commitId");
});
test("preview serves the public routes and preserves queries on redirects", async () => {
  for (const route of ["/", "/campus", "/sky-view", "/sky_view", "/sky-view?mode=sandbox"]) {
    const r = await serve(request(route));
    expect(r.headers.get("cache-control")).toBe("no-cache");
    expect(await r.text()).toBe("<title>测试</title>");
  }
  for (const [url, target] of [
    ["/campus.html", "/campus"],
    ["/index.html", "/"],
    ["/sky_view/", "/sky_view"],
    ["/sky-view/", "/sky-view"],
  ]) {
    const r = await serve(request(url + "?mode=sandbox&place=gate"));
    expect(r.status).toBe(308);
    expect(r.headers.get("location")).toBe(target + "?mode=sandbox&place=gate");
  }
  for (const url of [
    "/version.json",
    "/test/dataset/",
    "/not-code/",
    "/models/places.bin",
    "/assets/no-file.js",
    asset + ".br",
  ]) {
    expect((await serve(request(url))).status).toBe(404);
  }
});
test("hashed assets cache immutable bytes and honor compression opt-outs", async () => {
  for (const [accept, coding] of [
    ["br,gzip", "br"],
    ["br;q=0,gzip", "gzip"],
    ["gzip;q=0,br;q=0", "identity"],
    ["identity", "identity"],
  ]) {
    const response = await serve(request(asset, { headers: { "Accept-Encoding": accept } }));
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
    expect(response.headers.get("content-encoding") ?? "identity").toBe(coding);
    expect(response.headers.get("cache-control")).toContain("immutable");
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes).toEqual(
      coding === "br"
        ? brotliCompressSync(script)
        : coding === "gzip"
          ? gzipSync(script)
          : Buffer.from(script),
    );
  }
  const binary = await serve(
    request("/assets/gate-abcdef01.bin", { headers: { "Accept-Encoding": "gzip,br" } }),
  );
  expect(binary.headers.has("content-encoding")).toBe(false);
  expect([...(await binary.bytes())]).toEqual([9, 7, 1]);
});
