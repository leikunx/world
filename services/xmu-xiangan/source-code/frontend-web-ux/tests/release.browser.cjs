const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict");

const base = process.env.XA_URL || "http://127.0.0.1:3037";
const webKit = process.env.BROWSER_CHANNEL === "webkit";

async function run() {
  // WebKit private contexts discard fetches between navigations. Use a fresh
  // temporary profile to measure an ordinary repeat visit without shared saves.
  const options = {
    viewport: webKit ? { width: 390, height: 844 } : { width: 1280, height: 820 },
    hasTouch: webKit,
    extraHTTPHeaders: { DNT: "1" },
    headless: true,
  };
  const context = webKit
    ? await webkit.launchPersistentContext("", options)
    : await chromium.launchPersistentContext("", {
        ...options,
        channel: process.env.BROWSER_CHANNEL || "msedge",
      });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(75000);
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(1500);
      Object.defineProperty(navigator, "doNotTrack", { value: "1" });
    });
    const errors = [];
    page.on("pageerror", (error) => {
      errors.push(error.message);
      console.error(error.message);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    const urls = [];
    page.on("request", (r) => urls.push(new URL(r.url()).pathname));
    const ready = () => page.waitForSelector("body[data-ready=true]");
    const capture = async (name) => {
      if (process.env.CAPTURE_DIR)
        await page.screenshot({ path: process.env.CAPTURE_DIR + "/" + name + ".jpg", quality: 86 });
    };
    const summary = () =>
      page.evaluate(() => {
        const resources = performance
          .getEntriesByType("resource")
          .filter((r) => r.name.includes("/assets/"));
        return {
          ms: Math.round(performance.now()),
          requests: resources.length,
          bytes: resources.reduce((n, r) => n + r.encodedBodySize, 0),
          transfer: resources.reduce((n, r) => n + r.transferSize, 0),
          // A WebKit disk hit may include a 300-byte header estimate with no body.
          cached: resources.filter(
            (r) => r.transferSize === 0 || (r.transferSize === 300 && r.encodedBodySize === 0),
          ).length,
          groups: Array.from(new Set(resources.map((r) => r.name.split("/").pop().split("-")[0]))),
          nav: document.querySelectorAll("nav button").length,
          sites: document.querySelectorAll("#site option").length,
        };
      });
    await page.goto(base + "/campus?mode=sandbox&prefetch=0");
    await ready();
    const cold = await summary();
    console.log("cold", JSON.stringify(cold));
    assert.equal(cold.nav, 60);
    assert.equal(cold.sites, 138);
    assert(cold.requests > 0 && cold.requests <= 24);
    assert(cold.bytes < 1_200_000);
    assert(
      !urls.some((url) => /^\/assets\/(?:capture|lake|interior|texture|petal|lin|pool)-/.test(url)),
    );
    assert.equal(urls.filter((url) => url.startsWith("/_telemetry/")).length, 0);
    await capture("overview");
    await page.goto(base + "/sky-view?prefetch=0");
    await ready();
    const repeat = await summary();
    console.log("repeat", JSON.stringify(repeat));
    assert.equal(repeat.requests, cold.requests);
    assert.equal(repeat.cached, repeat.requests);
    const button = (name) => page.getByRole("button", { name, exact: true });
    for (const [label, match] of [
      ["进入德旺图书馆", "德旺图书馆"],
      ["进入爱秋体育馆", "爱秋体育馆"],
    ]) {
      await button(label).click();
      await page.locator("#guide").click();
      assert((await page.innerText("#floorGuide")).includes(match));
      await capture(match);
      await page.locator("#guide").click();
      await page.locator("#map").click();
      await page.waitForSelector("body:not(.playing)");
    }
    assert.equal(urls.filter((url) => url.startsWith("/assets/interior-")).length, 1);
    await button("湖畔漫步").click();
    await page.waitForSelector("body.playing[data-mode=walk]");
    await page.waitForFunction(() =>
      performance.getEntriesByType("resource").some((e) => e.name.includes("/assets/lake-")),
    );
    await page.locator("#map").click();
    await page.locator("#start").click();
    await page.waitForSelector("body.playing[data-mode=walk]");
    await page.locator("#car").click();
    await page.waitForSelector("body.playing[data-mode=car]");
    await page.keyboard.down("w");
    await page.waitForTimeout(650);
    await page.keyboard.up("w");
    const save = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("xmu-xiangan:route:v1")));
    const before = await save();
    assert.equal(before.mode, "car");
    assert(before.z < 350);
    await capture("drive");
    await page.reload();
    await ready();
    await page.locator("#resume").click();
    await page.waitForSelector("body.playing[data-mode=car]");
    assert.deepEqual(await save(), before);
    await page.locator("#fly").click();
    await page.waitForSelector("body.playing[data-mode=fly]");
    await page.locator("#map").click();
    await page.selectOption("#site", { label: "映雪1（学生社区服务站）" });
    await page.locator("#visit").click();
    await page.waitForSelector("body.playing");
    await capture("destination");
    assert(!urls.some((url) => url.includes("/_telemetry/")));
    assert.deepEqual(errors, []);
    console.log(
      "Shared entry, indoor guides, lake module, driving, resume, flight and destination passed.",
    );
  } finally {
    await context.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
