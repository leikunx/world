import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { createApp, version } from "../index";
const req = (path: string, headers?: HeadersInit) =>
  new Request("http://localhost" + path, { headers });
test("isolated HTTP identity, local-only progress and API mode", async () => {
  const api = await createApp();
  const health = await api(req("/api/health"));
  expect(await health.json()).toMatchObject({ service: "world-changsha-mingde", status: "ok" });
  const release = await api(req("/api/version"));
  expect(await release.json()).toMatchObject({ commitId: "local", version: "0.1.0" });
  expect(release.headers.get("Cache-Control")).toBe("no-store");
  for (const url of [
    "/api/save",
    "/",
    "/white.html",
    "/sky_view",
    "/sky-view",
    "/campus",
    "/assets/file.bin",
  ])
    expect((await api(req(url))).status).toBe(404);
  expect((await api(new Request("http://localhost/api/save", { method: "POST" }))).status).toBe(
    405,
  );
});
test("release metadata is checked and extra fields stay private", async () => {
  const root = await mkdtemp(join(tmpdir(), "mingde-release-"));
  try {
    const file = join(root, "version.json");
    await Bun.write(file, "{}");
    await expect(version(file)).rejects.toThrow("Missing release");
    const fields = {
      version: "0.1.0",
      buildTime: "2026-12-22",
      commitId: "abc",
      githubLink: "https://example.com/abc",
    };
    await Bun.write(file, JSON.stringify({ ...fields, other: "omit" }));
    expect(await version(file)).toEqual(fields);
    // A production activation can precede public source publication.
    await Bun.write(file, JSON.stringify({ ...fields, githubLink: "" }));
    expect((await version(file)).githubLink).toBe("");
    await Bun.write(file, JSON.stringify({ ...fields, commitId: "" }));
    await expect(version(file)).rejects.toThrow("Missing release field commitId");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("immutable names support br, gzip, identity and missing-file responses", async () => {
  const root = await mkdtemp(join(tmpdir(), "mingde-static-"));
  try {
    const url = "/assets/arch-jhXbQc1n.glb",
      data = Buffer.from("model");
    const file = join(root, url);
    const app = await createApp(root);
    await Bun.write(file, data);
    await Bun.write(file + ".gz", gzipSync(data));
    await Bun.write(file + ".br", brotliCompressSync(data));
    await Bun.write(join(root, "assets/piece-0-abcdefgh.bin"), data);
    expect(
      (await app(req("/assets/piece-0-abcdefgh.bin"))).headers.get("Content-Disposition"),
    ).toBe("inline");
    await Bun.write(join(root, "index.html"), "walk");
    await Bun.write(join(root, "white.html"), "mass");
    for (const [enc, chosen] of [
      ["br, gzip", "br"],
      ["br;q=0, gzip", "gzip"],
      ["identity", null],
      ["gzip;q=0,br;q=0", null],
    ] as const) {
      const res = await app(req(url, { "accept-encoding": enc }));
      expect(res.headers.get("Content-Encoding")).toBe(chosen);
      expect(res.headers.get("Content-Disposition")).toBe("inline");
      expect(res.headers.get("Content-Type")).toBe("model/gltf-binary");
      expect(res.headers.get("Cache-Control")).toContain("immutable");
      expect(res.headers.get("Vary")).toBe("Accept-Encoding");
    }
    for (const link of [
      "/",
      "/sky_view",
      "/sky_view?mode=sandsandbox",
      "/sky_view?mode=sandbox",
      "/sky-view",
      "/sky-view?mode=sandbox",
      "/sky-view?mode=whitebox",
      "/campus",
      "/campus.html",
      "/white.html",
    ]) {
      const res = await app(req(link));
      expect(res.headers.get("Cache-Control")).toBe("no-cache");
      expect(res.headers.has("Content-Disposition")).toBe(false);
      expect(await res.text()).toBe(link === "/white.html" ? "mass" : "walk");
    }
    for (const link of [
      "/assets/missing.bin",
      url + ".br",
      "/models/mingde.sculta",
      "/api/nothing",
    ])
      expect((await app(req(link))).status).toBe(404);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
