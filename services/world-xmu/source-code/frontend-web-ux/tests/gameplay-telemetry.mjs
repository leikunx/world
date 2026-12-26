// Exercise both release builds without allowing the browser to contact a live site.
import { returningPlayer } from "./returning-player.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";

const origin = "https://world-xmu.leikunx.com";
const assets = fileURLToPath(new URL("../../../dist/client/", import.meta.url));
if (!process.env.ANALYTICS_COLLECTOR)
  throw Error("Set ANALYTICS_COLLECTOR to the local built telemetry-client.js");
const collector = await readFile(process.env.ANALYTICS_COLLECTOR, "utf8");
const key = randomUUID();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--host-resolver-rules=MAP world-xmu.leikunx.com ~NOTFOUND"],
});

async function scene(
  path,
  { dnt = false, delayed = false, blocked = false, simulate = false } = {},
) {
  const page = await browser.newPage({
    viewport: { width: 1120, height: 700 },
    serviceWorkers: "block",
  });
  await page.addInitScript(returningPlayer, true);
  const errors = [],
    events = [],
    requests = [],
    payloads = [];
  await page.context().routeWebSocket("**/*", (socket) => socket.close());
  if (simulate) await page.clock.install();
  const config = Promise.withResolvers();
  if (!delayed) config.resolve();
  page.on("pageerror", (error) => errors.push(error.message));
  if (dnt)
    await page.addInitScript(() => Object.defineProperty(navigator, "doNotTrack", { value: "1" }));
  await page.context().route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin !== origin) return route.abort();
    const path = url.pathname;
    requests.push(path);
    if (path === "/_telemetry/client.js")
      return blocked
        ? route.abort()
        : route.fulfill({ body: collector, contentType: "text/javascript" });
    if (path === "/_telemetry/config") {
      await config.promise;
      return route.fulfill({ json: { instrumentationKey: key, sites: ["world-xmu"] } });
    }
    if (path === "/_telemetry/v2/track") {
      const body = req.postData();
      payloads.push({
        bytes: Buffer.byteLength(body),
        method: req.method(),
        query: url.search,
        headers: req.allHeaders(),
      });
      events.push(...JSON.parse(body));
      return route.fulfill({ json: { itemsAccepted: 1 } });
    }
    if (path.startsWith("/api/")) return route.fulfill({ json: {} });
    const file =
      path === "/"
        ? "/index.html"
        : ["/campus", "/sky-view"].includes(path)
          ? "/campus.html"
          : path;
    if (!/^\/[\w./-]+$/.test(file) || file.includes("..")) return route.abort();
    try {
      return await route.fulfill({ path: assets + file.slice(1) });
    } catch {
      if (!page.isClosed()) await route.fulfill({ status: 404, body: "" });
    }
  });
  const home = path.startsWith("/?") || path === "/";
  await page.goto(origin + path, { waitUntil: "commit" });
  const mark = home ? "xmu-playable" : "xmu-campus-interactive";
  // Playwright's simulated clock replaces PerformanceEntry collection.
  if (simulate) await page.locator("script[data-lx-telemetry]").waitFor({ state: "attached" });
  else await page.waitForFunction((name) => performance.getEntriesByName(name).length === 1, mark);
  return {
    page,
    events,
    requests,
    ready: config.resolve,
    modes: () => events.map((e) => e.data.baseData.properties.mode),
    games: () => events.filter((e) => e.data.baseType === "EventData").map((e) => e.data.baseData),
    async close() {
      assert.deepEqual(errors, []);
      for (const { bytes, method, query, headers } of payloads) {
        // The existing relay rejects other origins, URL parameters and large posts.
        const sent = await headers;
        assert.equal(method, "POST");
        assert.equal(sent.origin, origin);
        assert.equal(sent["content-type"], "application/json");
        assert.ok(bytes < 2048 && !query && !sent.cookie && !sent.authorization && !sent.referer);
      }
      assert.doesNotMatch(JSON.stringify(events), /private-|#secret|[?&]view=/);
      const early = simulate
        ? undefined
        : await page.evaluate((name) => {
            const mark = performance.getEntriesByName(name)[0].startTime;
            return performance
              .getEntriesByType("resource")
              .filter((e) => /_telemetry|playtime-/.test(e.name) && e.startTime < mark - 0.1)
              .length;
          }, mark);
      if (!simulate) assert.equal(early, 0);
      console.log(
        JSON.stringify({
          path: path.split("?")[0],
          dnt,
          blocked,
          early,
          views: events
            .filter((e) => e.data.baseType === "PageviewData")
            .map((e) => e.data.baseData.properties.mode ?? e.data.baseData.properties.path),
          play: this.games().map((e) => [e.properties.state, e.measurements.seconds]),
          sizes: payloads.map((p) => p.bytes),
        }),
      );
      await page.context().close();
    },
  };
}

async function sky() {
  const test = await scene("/sky-view", { delayed: true });
  const { page, events, modes } = test;
  await page.locator("#white").click();
  await page.locator("#plus").click();
  await page.locator("#color").click();
  await page.locator("#labels").click();
  test.ready();
  await expect.poll(modes).toEqual(["whitebox", "sandbox"]);
  assert.equal(new Set(events.map((e) => e.tags["ai.user.id"])).size, 1);
  assert.equal(new Set(events.map((e) => e.data.baseData.id)).size, 2);
  await page.locator("#color").click();
  await page.locator("#plus").click();
  await page.evaluate(() =>
    history.replaceState(null, "", "?mode=sandbox&view=private-view#secret"),
  );
  await page.locator("#white").click();
  await expect.poll(modes).toEqual(["whitebox", "sandbox", "whitebox"]);
  assert.ok(events.every((e) => e.data.baseData.url === origin + "/sky-view"));
  assert.ok(!test.requests.some((p) => p.includes("playtime-")));
  await test.close();
  for (const mode of ["sandbox", "whitebox"]) {
    const view = await scene("/sky-view?mode=" + mode + "&x=private-1#secret");
    await expect.poll(view.modes).toEqual([mode]);
    await view.close();
  }
  const legacy = await scene("/campus");
  await legacy.page.locator("#color").click();
  await legacy.page.locator("#white").click();
  await expect.poll(legacy.modes).toEqual([undefined]);
  await legacy.close();
}

async function game() {
  const test = await scene("/?angle=private-angle#secret");
  const { page, games, events } = test;
  await expect.poll(() => games()[0]?.properties.state).toBe("start");
  await page.keyboard.down("w");
  await page.waitForTimeout(2100);
  await page.keyboard.up("w");
  await page.locator("#pause").click();
  await expect.poll(() => games().at(-1)?.properties.state).toBe("paused");
  const paused = games().at(-1).measurements.seconds;
  await page.waitForTimeout(10300);
  assert.equal(games().length, 2);
  await page.keyboard.press("Escape");
  await expect.poll(() => games().at(-1)?.measurements.seconds, { timeout: 12000 }).toBe(10);
  assert.ok(paused >= 2 && paused < 10);
  assert.equal(events.filter((e) => e.data.baseType === "PageviewData").length, 1);
  assert.equal(new Set(events.map((e) => e.tags["ai.user.id"])).size, 1);
  await page.waitForTimeout(2300);
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent("pagehide"));
    window.dispatchEvent(new PageTransitionEvent("pagehide"));
  });
  await expect.poll(() => games().at(-1)?.properties.state).toBe("hidden");
  assert.equal(games().length, 4);
  const seconds = games().at(-1).measurements.seconds;
  await page.reload({ waitUntil: "commit" });
  await expect.poll(() => games().length, { timeout: 15000 }).toBe(5);
  assert.equal(games().at(-1).measurements.seconds, seconds);
  assert.equal(new Set(games().map((e) => e.properties.session)).size, 1);
  assert.equal(new Set(events.map((e) => e.tags["ai.user.id"])).size, 1);
  assert.equal(events.filter((e) => e.data.baseType === "PageviewData").length, 2);
  await test.close();
}
async function idleAndTravel() {
  const idle = await scene("/", { simulate: true });
  await expect.poll(() => idle.games().length).toBe(1);
  await idle.page.clock.fastForward(121_000);
  await expect.poll(() => idle.games().at(-1)?.properties.state).toBe("idle");
  assert.equal(idle.games().at(-1).measurements.seconds, 120);
  await idle.page.clock.fastForward(30 * 60_000);
  assert.equal(idle.games().length, 2);
  await idle.page.keyboard.press("w");
  await expect.poll(() => idle.games().length).toBe(3);
  assert.notEqual(idle.games().at(-1).properties.session, idle.games()[0].properties.session);
  await idle.close();

  const bus = await scene("/?ride=coast", { simulate: true });
  await bus.page.locator("#rideStart").click();
  await bus.page.locator("#rideBoard").waitFor();
  await expect.poll(() => bus.games().some((e) => e.properties.state === "start")).toBe(true);
  // Fast-forward the browser in steps, leaving a margin for deadline jitter.
  // Exercise real POSTs from the two built clients, including the second hour.
  const firstHour = [10, 30, 60, 120, 300, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600];
  const secondHour = [4200, 4800, 5400, 6000, 6600, 7200];
  let advanced = 0;
  for (const target of [...firstHour, ...secondHour]) {
    await bus.page.clock.fastForward((target + 4 - advanced) * 1000);
    advanced = target + 4;
    await expect
      .poll(() => bus.games().at(-1)?.measurements.seconds)
      .toBeGreaterThanOrEqual(target);
    assert.equal(bus.games().at(-1).properties.state, "playing");
  }
  const ticks = bus.games().filter((event) => event.properties.state === "playing");
  assert.equal(ticks.length, 19);
  assert.equal(ticks.filter((event) => event.measurements.seconds < 4200).length, 13);
  assert.equal(bus.events.filter((e) => e.data.baseType === "PageviewData").length, 1);
  assert.equal(new Set(bus.events.map((e) => e.tags["ai.user.id"])).size, 1);
  assert.equal(new Set(bus.games().map((e) => e.properties.session)).size, 1);
  await bus.close();
}

async function graphicsLoss() {
  const test = await scene("/", { simulate: true });
  const { page, games } = test;
  await expect.poll(() => games().length).toBe(1);
  await page.clock.fastForward(3_000);
  const ext = await page.locator("#world").evaluateHandle((canvas) => {
    const extension = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
    extension.loseContext();
    return extension;
  });
  await expect.poll(() => games().at(-1)?.properties.state).toBe("paused");
  await page.clock.fastForward(60_000);
  assert.equal(games().length, 2);
  await ext.evaluate((extension) => extension.restoreContext());
  await page.locator("#status").waitFor({ state: "hidden" });
  await page.clock.fastForward(8_000);
  await expect.poll(() => games().at(-1)?.properties.state).toBe("playing");
  assert.ok(games().at(-1).measurements.seconds < 20);
  await test.close();
}
try {
  await idleAndTravel();
  await graphicsLoss();
  await sky();
  for (const flags of [{ dnt: true }, { blocked: true }]) {
    const test = await scene("/", flags);
    await expect(test.page.locator("#hud")).toBeVisible();
    assert.equal(test.events.length, 0);
    if (flags.dnt)
      assert.ok(!test.requests.some((p) => p.includes("_telemetry") || p.includes("playtime-")));
    await test.close();
  }
  await game();
} finally {
  await browser.close();
}
