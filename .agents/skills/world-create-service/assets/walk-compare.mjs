// Run from a service with @playwright/test and a local installation of Chrome.
// Change the scene hooks and routes below to match your own service.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const scene = {
  selector: "#world",
  ready: "mingde-interactive",
  assetPath: "/assets/",
  outfit: /\/(?:egret|lanyu)-(?:lite-)?\d+-|\/load-actor-/,
  landings: [
    ["gate", "third"],
    ["hall-dorm-middle", "third"],
    ["gate", "first"],
  ],
  route: (place, camera) => "/?place=" + place + "&view=" + camera + "&prefetch=0",
  movement: "w",
};
const network = [
  { latency: 100, rate: 1_250_000 },
  { latency: 150, rate: 400_000 },
];

const origins = process.argv.slice(2).map((arg) => {
  const url = new URL(arg);
  assert(url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
  assert.equal(url.href, url.origin + "/");
  return url.origin;
});
assert(origins.length === 2 && origins[0] !== origins[1], "Supply two different loopback origins");
const { chromium } = createRequire(resolve("package.json"))("@playwright/test");

async function measure(browser, { origin, place, camera, rate, latency }) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block",
  });
  const errors = [];
  const requested = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  page.on("request", (r) => {
    if (r.url().includes(scene.assetPath)) requested.push(r.url());
  });
  const world = page.locator(scene.selector);
  const url = origin + scene.route(place, camera);
  const open = async () => {
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForFunction((name) => performance.getEntriesByName(name).length, scene.ready);
    assert.equal(await world.getAttribute("data-camera"), camera);
    assert.equal(await world.getAttribute("data-place"), place);
  };
  const metrics = () =>
    page.evaluate(
      ([mark, path]) => {
        const ready = performance.getEntriesByName(mark)[0].startTime;
        const done = performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes(path) && r.responseEnd <= ready);
        return {
          readyMs: Math.round(ready),
          parts: done.length,
          encodedBytes: done.reduce((n, r) => n + r.encodedBodySize, 0),
          transferBytes: done.reduce((n, r) => n + r.transferSize, 0),
        };
      },
      [scene.ready, scene.assetPath],
    );

  try {
    const client = await page.context().newCDPSession(page);
    await client.send("Network.enable");
    await client.send("Network.emulateNetworkConditions", {
      offline: false,
      latency,
      downloadThroughput: rate,
      uploadThroughput: rate,
    });
    // Hold the application's network policy constant while varying the link.
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "connection", {
        value: { effectiveType: "4g", downlink: 8, saveData: false },
      }),
    );
    await open();
    const start = await world.getAttribute("data-position");
    assert(start, "Missing starting position");
    await page.keyboard.down(scene.movement);
    try {
      await page.waitForFunction(
        ([selector, before]) => {
          const now = document.querySelector(selector)?.dataset.position;
          return now && now !== before;
        },
        [scene.selector, start],
      );
    } finally {
      await page.keyboard.up(scene.movement);
    }
    const movedMs = await page.evaluate(() => Math.round(performance.now()));
    const cold = await metrics();
    assert(cold.parts > 0 && cold.encodedBytes > 0 && cold.transferBytes > 0);
    if ((await world.getAttribute("data-detail")) === "lite") {
      await page.waitForFunction(
        (selector) => document.querySelector(selector)?.dataset.detail === "full",
        scene.selector,
      );
    }
    assert.equal(new Set(requested).size, requested.length, "Duplicate asset request");
    await page.goto("about:blank");
    await open();
    const repeat = await metrics();
    assert(repeat.parts > 0, "No repeat assets measured");
    assert.equal(repeat.transferBytes, 0, "Uncached repeat assets at entry");
    if (camera === "first")
      assert.deepEqual(
        requested.filter((s) => scene.outfit.test(s)),
        [],
      );
    assert.deepEqual(errors, []);
    return { movedMs, cold, repeat };
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const link of network) {
    for (const round of [0, 1]) {
      for (const [place, camera] of scene.landings) {
        for (const origin of round ? [...origins].reverse() : origins) {
          const sample = { origin, round, ...link, place, camera };
          try {
            console.log(JSON.stringify({ ...sample, ...(await measure(browser, sample)) }));
          } catch (error) {
            console.log(JSON.stringify({ ...sample, error: error.message }));
            process.exitCode = 1;
          }
        }
      }
    }
  }
} finally {
  await browser.close();
}
