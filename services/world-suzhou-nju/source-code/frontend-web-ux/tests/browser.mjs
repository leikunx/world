import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const key = "nju-suzhou:route:v1";
export const output = process.env.NJU_TEST_OUTPUT || (await mkdtemp(join(tmpdir(), "nju-campus-")));
await mkdir(output, { recursive: true });
export const shot = (page, name) =>
  page.screenshot({ path: join(output, name + ".jpg"), quality: 91 });
export const save = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
export const info = (page) =>
  page.evaluate(() => ({
    scene: document.body.dataset.scene,
    model: document.body.dataset.actor,
    heading: document.getElementById("north").style.transform,
    scale: document.getElementById("scale").style.width,
    buffer: [
      document.querySelector("body>canvas").width,
      document.querySelector("body>canvas").height,
    ],
    mark: performance.getEntriesByName("campus-ready")[0]?.startTime,
  }));
export const scene = async (page, name) => {
  await page
    .locator('body[data-ready="true"][data-scene="' + name + '"]:not([data-busy])')
    .waitFor({ timeout: 60000 });
  if (name !== "game")
    assert.equal(await page.locator("#" + name).getAttribute("aria-pressed"), "true");
  assert((await info(page)).buffer.every((n) => n > 100));
};
export const keys = async (page, key, ms) => {
  await page.keyboard.down(key);
  try {
    await page.waitForTimeout(ms);
  } finally {
    await page.keyboard.up(key);
  }
};
export async function drag(page, x = 540, y = 375) {
  const before = await info(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 142, y + 12, { steps: 15 });
  await page.mouse.up();
  await page.waitForFunction(
    (h) => document.getElementById("north").style.transform !== h,
    before.heading,
  );
}
export async function exercise(test, { checkCache = false } = {}) {
  let browser, server;
  let base = process.env.NJU_BASE_URL;
  const failures = [];
  const contexts = new Set();
  const requests = checkCache && !base ? [] : undefined;
  const disk = process.env.NJU_ENGINE === "webkit" && checkCache;
  try {
    if (!base) {
      const preview = requests
        ? "source-code/frontend-web-ux/tests/preview.ts"
        : "source-code/backend-service/index.ts";
      server = spawn("bun", ["--no-env-file", preview], {
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: "0",
          NODE_ENV: "test",
          WORLD_XMU_DATA_DIRECTORY: join(output, "isolated"),
        },
        stdio: ["ignore", "pipe", "inherit"],
      });
      const lines = createInterface({ input: server.stdout });
      lines.on("line", (line) => {
        if (line.startsWith("/assets/")) requests?.push(line.slice(8));
      });
      const [line] = await Promise.race([
        once(lines, "line"),
        once(server, "exit").then(() => {
          throw Error("Preview startup failed");
        }),
      ]);
      base = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    }
    assert(
      base &&
        /^(http:\/\/127\.0\.0\.1:\d+|https:\/\/world-suzhou-nju\.leikunx\.com)\/?$/.test(base),
    );
    if (!disk)
      browser =
        process.env.NJU_ENGINE === "webkit"
          ? await webkit.launch()
          : await chromium.launch({ channel: "chrome", headless: process.env.NJU_HEADED !== "1" });
    console.log("NJU QA", base, browser?.version() ?? "WebKit on temporary disk", output);
    const open = async (mobile = false) => {
      const options = {
        baseURL: base,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
        deviceScaleFactor: mobile ? 2 : 1.5,
        hasTouch: mobile,
        isMobile: mobile,
      };
      // Ephemeral WebKit contexts deliberately skip disk caching of fetch().
      // Playwright owns and removes this unique temporary profile on close.
      const ctx = disk
        ? await webkit.launchPersistentContext("", { ...options, headless: true })
        : await browser.newContext(options);
      contexts.add(ctx);
      ctx.on("close", () => contexts.delete(ctx));
      const page = await ctx.newPage();
      page.setDefaultTimeout(16000);
      page.on("pageerror", (err) => failures.push(err.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") failures.push(msg.text().slice(0, 250));
      });
      page.on("response", (r) => {
        if (r.status() >= 400) failures.push(r.status() + " " + r.url());
      });
      page.on("request", (r) => {
        if (r.method() !== "GET" || r.url().includes("/api/save"))
          failures.push(r.method() + " " + r.url());
      });
      return page;
    };
    await test({ browser, open, base, requests });
    assert.deepEqual(failures, []);
  } catch (error) {
    for (const context of contexts)
      for (const page of context.pages())
        if (!page.isClosed()) {
          await shot(page, "failure").catch(() => {});
          console.error(
            await page
              .locator("body")
              .innerText({ timeout: 1000 })
              .catch(() => {}),
            failures,
          );
        }
    throw error;
  } finally {
    if (disk) for (const ctx of contexts) await ctx.close();
    await browser?.close();
    if (server && server.exitCode === null) {
      const done = once(server, "exit");
      server.kill();
      await done;
    }
  }
}
