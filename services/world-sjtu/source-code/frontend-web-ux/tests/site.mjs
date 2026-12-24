import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

export async function preview() {
  const out = process.env.SJTU_TEST_OUTPUT || (await mkdtemp(resolve(tmpdir(), "world-sjtu-")));
  await mkdir(out, { recursive: true });
  if (process.env.SJTU_BASE_URL) {
    const u = new URL(process.env.SJTU_BASE_URL);
    assert(
      ["localhost", "127.0.0.1"].includes(u.hostname) ||
        u.origin === "https://world-sjtu.leikunx.com",
    );
    return { out, site: u.origin, stop: async () => {} };
  }
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const env = {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: "0",
    NODE_ENV: "test",
    WORLD_XMU_DATA_DIRECTORY: resolve(out, "siming"),
    WORLD_SJTU_DATA_DIRECTORY: resolve(out, "minhang"),
  };
  delete env.BACKEND_VERSION_FILE;
  const child = spawn("bun", ["source-code/backend-service/index.ts"], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const finished = once(child, "exit");
  const stop = async () => {
    if (child.exitCode === null && !child.signalCode) child.kill();
    await finished;
  };
  const timer = setTimeout(() => child.kill(), 15000);
  try {
    const rl = createInterface({ input: child.stdout });
    const [line] = await Promise.race([
      once(rl, "line"),
      finished.then(() => {
        throw Error("Preview server failed to start");
      }),
    ]);
    assert.match(line, /^world-sjtu http:\/\/127\.0\.0\.1:\d+\/$/);
    const site = new URL(line.split(" ")[1]).origin;
    assert.deepEqual(await (await fetch(site + "/api/health")).json(), {
      service: "world-sjtu",
      status: "ok",
      campus: "sjtu-minhang",
    });
    return { site, out, stop };
  } catch (e) {
    await stop();
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export const ready = async (p) => {
  await p.waitForSelector('body[data-ready="1"]');
  await p.waitForFunction(
    () => typeof window.sjtuStats === "function" && window.sjtuStats().draw > 0,
  );
};
export const settle = async (p) => {
  await ready(p);
  await p.waitForFunction(() => {
    const { pending, queue, failed, unavailable } = window.sjtuStats();
    return !pending && !queue.length && !failed.length && !unavailable.length;
  });
  await p.evaluate(
    () =>
      new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))),
  );
};
export const state = async (p) =>
  p.evaluate(() => ({ ...window.sjtuStats(), body: { ...document.body.dataset } }));
export const action = (p, text) => p.getByRole("button", { name: text, exact: true }).click();
export async function visit(p, site, path, prefetch = false) {
  const u = new URL(path, site);
  u.searchParams.set("inspect", "1");
  if (!prefetch) u.searchParams.set("prefetch", "0");
  await p.goto(u.href, { waitUntil: "commit" });
  await ready(p);
}
export const capture = async (p, out, name) => {
  await p.screenshot({
    type: "jpeg",
    quality: 90,
    path: resolve(out, name + ".jpg"),
    timeout: 15000,
  });
};
