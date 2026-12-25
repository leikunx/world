import { test, expect } from "bun:test";
import { join } from "node:path";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { serveWalkSnapshot } from "./server.mjs";

test("the isolated walk snapshot serves the exact archive alongside a live local Malaysia companion", async () => {
  const dir = await mkdtemp(join(tmpdir(), "xmum-fixture-"));
  try {
    const body = "<title>frozen campus</title>";
    await writeFile(join(dir, "index.html"), body);
    const { origin, server } = await serveWalkSnapshot(dir);
    try {
      expect(new URL(origin).hostname).toBe("127.0.0.1");
      expect(await (await fetch(origin + "/")).text()).toBe(body);
      const health = await (await fetch(origin + "/api/campus/health")).json();
      expect(health.campus).toBe("malaysia");
      expect(health.service).toBe("world-xmu-social");
      expect(health.status).toBe("ok");
      expect((await fetch(origin + "/assets/not-found.bin")).status).toBe(404);
    } finally {
      await server.close();
      await server.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 65000);
