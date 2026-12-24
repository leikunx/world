import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { startBackend } from "../index";

test("production serves only the health and version APIs", async () => {
  const server = await startBackend(undefined, 0, true);
  try {
    for (const path of ["/", "/campus", "/campus.js", "/campus.glb"])
      expect((await fetch(new URL(path, server.url))).status).toBe(404);
    const health = await fetch(new URL("/api/health", server.url));
    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ service: "xmu-xiangan", campus: 377508, status: "ok" });
  } finally {
    await server.stop(true);
  }
});

test("serves the campus page and health endpoint", async () => {
  const server = await startBackend(resolve(import.meta.dir, "../../frontend-web-ux"), 0);
  try {
    const request = (path: string) => fetch(new URL(path, server.url));
    expect(await (await request("/api/health")).json()).toEqual({
      service: "xmu-xiangan",
      campus: 377508,
      status: "ok",
    });
    expect(await (await request("/")).text()).toContain("厦门大学翔安校区");
    expect((await request("/package.json")).status).toBe(404);
    expect((await fetch(server.url, { method: "POST" })).status).toBe(405);
  } finally {
    await server.stop(true);
  }
});

test("production version belongs to the selected release and never exposes extra fields", async () => {
  const { mkdtemp, rm, writeFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const directory = await mkdtemp(resolve(tmpdir(), "xiangan-version-"));
  const path = resolve(directory, "version.json");
  const release = {
    version: "a".repeat(12),
    commitId: "a".repeat(40),
    githubLink: "https://github.com/leikunx/world/commit/" + "a".repeat(40),
    buildTime: "2026-12-24T12:00:00Z",
  };
  try {
    await writeFile(path, JSON.stringify({ ...release, onlyForInstaller: "omitted" }));
    const server = await startBackend(undefined, 0, true, path);
    try {
      const response = await fetch(new URL("/api/version", server.url));
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ service: "xmu-xiangan", ...release });
    } finally {
      await server.stop(true);
    }
    await writeFile(path, "{}");
    await expect(startBackend(undefined, 0, true, path)).rejects.toThrow("Missing release field");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
