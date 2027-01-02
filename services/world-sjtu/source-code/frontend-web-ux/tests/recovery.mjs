// Only a local preview may inject transport failures or a simulated slow link.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { preview, ready, visit, settle, state, capture } from "./site.mjs";

const { site, stop, out } = await preview();
assert(["localhost", "127.0.0.1"].includes(new URL(site).hostname));
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
const results = [];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
async function scenario(name, test) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(40000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    const info = await test(page);
    assert.deepEqual(errors, []);
    results.push({ name, info });
    console.log(name, info);
  } catch (error) {
    console.error(name, errors);
    await capture(page, out, name + "-failed").catch(() => {});
    throw error;
  } finally {
    await page.close();
  }
}
function once(page, pattern, action) {
  const seen = [];
  return page
    .route(pattern, async (route) => {
      seen.push(route.request().url());
      if (seen.length === 1) return action(route);
      await route.continue();
    })
    .then(() => seen);
}
try {
  await scenario("estimates-without-events", async (page) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        value: { effectiveType: "4g", saveData: true, downlink: 8 },
      });
    });
    await visit(page, site, "/", true);
    await settle(page);
    const { body } = await state(page);
    assert.equal(body.place, "gate");
    return { place: body.place };
  });
  await scenario("camera-return", async (page) => {
    const floors = await once(page, "**/floor-33-0-*.bin", (r) =>
      r.fulfill({ status: 503, body: "" }),
    );
    const progress = () =>
      page.evaluate(() =>
        ["world-sjtu:visits:v1", "world-sjtu:walk:v1"].map((name) => localStorage.getItem(name)),
      );
    await visit(page, site, "/?camera=0");
    await settle(page);
    assert.equal((await state(page)).shot, 0);
    assert.equal(floors.length, 0);
    assert.deepEqual(await progress(), [null, null]);
    const exit = page.getByRole("button", { name: "退出取景", exact: true });
    await exit.click();
    await page.getByText("无法返回漫游，请检查网络后重试", { exact: true }).waitFor();
    assert.equal(floors.length, 1);
    assert.equal(new URL(page.url()).searchParams.get("camera"), "0");
    assert.equal((await state(page)).shot, 0);
    assert.deepEqual(await progress(), [null, null]);
    await exit.click();
    await page.waitForSelector('body[data-mode="walk"][data-skin="霜刃"][data-actor="changfeng"]');
    await settle(page);
    assert.equal(floors.length, 2);
    assert.equal((await state(page)).body.place, "gate");
    assert(!new URL(page.url()).searchParams.has("camera"));
    assert.deepEqual(JSON.parse((await progress())[0]), [339]);
    return { attempts: floors.length };
  });
  await scenario("slow-sandbox", async (page) => {
    // Simulate the first uncached switch from the white model on a slow
    // connection. Neither the planting layout nor lighting can be skipped.
    let releaseLayout, releaseLight;
    const layout = new Promise((resolve) => (releaseLayout = resolve));
    const light = new Promise((resolve) => (releaseLight = resolve));
    const plants = await once(page, "**/planting-0-*.bin", async (r) => {
      await layout;
      await r.continue();
    });
    const lights = await once(page, "**/light-0-*.bin", async (r) => {
      await light;
      await r.continue();
    });
    try {
      await visit(page, site, "/sky-view");
      await settle(page);
      assert.equal(plants.length + lights.length, 0);
      await page.getByRole("button", { name: "全景沙盘", exact: true }).click();
      await page.waitForSelector('body[data-model="sandbox"]');
      await page.waitForTimeout(300);
      assert.equal(plants.length, 1);
      assert.equal(lights.length, 1);
      const loading = await state(page);
      assert.equal(loading.instances, 0);
      assert(loading.pending >= 2);
      releaseLayout();
      await page.waitForFunction(() => window.sjtuStats().instances > 0);
      assert((await state(page)).pending >= 1);
      releaseLight();
      await settle(page);
      const ready = await state(page);
      assert(ready.instances > 0);
      await page.getByRole("button", { name: "建筑白模", exact: true }).click();
      await settle(page);
      assert.equal((await state(page)).instances, 0);
      return { pending: loading.pending, instances: ready.instances };
    } finally {
      releaseLayout();
      releaseLight();
    }
  });
  await scenario("lost-part", async (page) => {
    const gate = await once(page, "**/gate-0-*.bin", (r) => r.abort("connectionreset"));
    const suit = await once(page, "**/changfeng-1-*.glb", (r) => r.abort("connectionreset"));
    const rest = [];
    page.on("request", (r) => {
      if (/\/(gate-1-|changfeng-0-)/.test(r.url())) rest.push(r.url());
    });
    await visit(page, site, "/");
    await settle(page);
    await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
    assert.equal(gate.length, 2);
    assert.equal(suit.length, 2);
    assert.equal(rest.length, 2);
    assert(rest.some((url) => url.includes("/gate-1-")));
    assert(rest.some((url) => url.includes("/changfeng-0-")));
    return { gate: gate.length, mech: suit.length, other: rest.length };
  });
  await scenario("retry-opening", async (page) => {
    const seen = await once(page, "**/places-0-*.bin", (route) =>
      route.fulfill({ status: 503, body: "try again" }),
    );
    await page.goto(site + "/?inspect=1&prefetch=0", { waitUntil: "commit" });
    const retry = page.getByRole("button", { name: "重新加载" });
    await retry.waitFor();
    assert.equal(seen.length, 1);
    assert.equal(await page.locator("body").getAttribute("data-ready"), null);
    await retry.click();
    await ready(page);
    await settle(page);
    assert.equal(seen.length, 2);
    return { manualRetry: seen.length };
  });
  await scenario("reconnect", async (page) => {
    const mech = await once(page, "**/changfeng-0-*.glb", (r) =>
      r.fulfill({ status: 503, body: "temporarily unavailable" }),
    );
    const tree = await once(page, "**/item-52-0-*.bin", (r) =>
      r.fulfill({ status: 503, body: "temporarily unavailable" }),
    );
    await visit(page, site, "/");
    await page.waitForFunction(() => {
      const s = window.sjtuStats();
      return !s.pending && !s.queue.length && s.unavailable.includes(52);
    });
    assert.equal((await state(page)).body.actor, "none");
    await page.getByRole("button", { name: "重新载入角色" }).waitFor();
    await page.context().setOffline(true);
    await page.waitForFunction(() => !navigator.onLine);
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.sjtuStats().pace > 0.45);
    await page.keyboard.up("w");
    await page.waitForFunction(() => window.sjtuStats().speed === 0);
    const where = await state(page);
    await page.context().setOffline(false);
    await page.waitForFunction(
      () => navigator.onLine && document.body.dataset.actor === "changfeng",
    );
    await settle(page);
    const reconnected = await state(page);
    assert.equal(reconnected.body.skin, "霜刃");
    assert((await page.getByText("当前角色 · 长风机甲 · 霜刃", { exact: true }).count()) === 1);
    assert(await page.locator(".actor-load").isHidden());
    assert(distance(reconnected, where) < 0.02);
    assert.equal(mech.length, 2);
    assert.equal(tree.length, 2);
    return { mech: mech.length, tree: tree.length, offlineMovement: where.pace };
  });
  await scenario("graphics-restore", async (page) => {
    await visit(page, site, "/?place=lake");
    await settle(page);
    await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
    const from = await state(page);
    assert(
      await page.evaluate(() => {
        const gl = document.querySelector("#viewer").getContext("webgl2");
        const extension = gl.getExtension("WEBGL_lose_context");
        if (!extension) return false;
        window.restoreScene = () => extension.restoreContext();
        extension.loseContext();
        return true;
      }),
    );
    await page.locator("#restore").waitFor();
    await page.waitForTimeout(300);
    await page.evaluate(() => window.restoreScene());
    await page.locator("#restore").waitFor({ state: "hidden" });
    await settle(page);
    assert(distance(from, await state(page)) < 0.02);
    await page.keyboard.down("s");
    await page.waitForFunction(() => window.sjtuStats().pace > 0.18);
    await page.keyboard.up("s");
    await capture(page, out, "restored-lake");
    return { place: from.body.place, recovered: (await state(page)).pace };
  });
  await scenario("throttled", async (page) => {
    const cd = await page.context().newCDPSession(page);
    await cd.send("Network.enable");
    await cd.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 100,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
    });
    const report = [];
    for (const pass of ["cold", "repeat"]) {
      await visit(page, site, "/");
      await page.keyboard.down("w");
      const prev = (await state(page)).pace;
      await page.waitForFunction((d) => window.sjtuStats().pace > d + 0.03, prev);
      await page.keyboard.up("w");
      const motion = await page.evaluate(() => performance.now());
      await page.waitForFunction(() => document.body.dataset.actor === "changfeng");
      const suit = await page.evaluate(() => performance.now());
      await settle(page);
      const profile = await page.evaluate(() => {
        const at = performance.getEntriesByName("sjtu-playable")[0].startTime;
        const resources = performance.getEntriesByType("resource");
        return {
          ready: at,
          visible: performance.now(),
          requests: resources.length,
          cached: resources.filter((e) => !e.transferSize && e.decodedBodySize).length,
          transfer: resources.reduce((n, e) => n + e.transferSize, 0),
          early: resources.filter((e) => e.startTime < at).reduce((n, e) => n + e.transferSize, 0),
        };
      });
      report.push({ pass, ...profile, motion, suit });
      await page.goto("about:blank");
    }
    assert(report[1].cached > 12 && report[1].transfer < report[0].transfer);
    return report;
  });
} finally {
  writeFileSync(resolve(out, "recovery.json"), JSON.stringify(results, null, 2));
  await browser.close();
  await stop();
}
