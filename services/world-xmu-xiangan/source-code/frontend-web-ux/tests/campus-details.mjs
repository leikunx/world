// Integrations unique to the expanded campus. Use disposable profiles even
// against production. Do not create telemetry records or write to the API.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium, webkit } from "@playwright/test";
import sharp from "sharp";
const origin = process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023";
const output = process.env.XIANGAN_TEST_OUTPUT || (await mkdtemp(join(tmpdir(), "xiang-details-")));
const touch = process.env.BROWSER_CHANNEL === "webkit";
const browser = touch
  ? await webkit.launch()
  : await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
const observations = [];
const errors = [];
try {
  await mkdir(output, { recursive: true });
  const context = await browser.newContext({
    viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: touch,
    extraHTTPHeaders: { DNT: "1" },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(2000);
    Object.defineProperty(navigator, "doNotTrack", { value: "1" });
  });
  const urls = [];
  const models = new Set();
  page.on("requestfinished", (r) => models.delete(r));
  page.on("requestfailed", (r) => {
    if (models.delete(r)) errors.push([new URL(r.url()).pathname, r.failure()?.errorText]);
  });
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.includes("_telemetry/") || r.method() !== "GET") errors.push([path, r.method()]);
    if (path.startsWith("/assets/")) urls.push(path);
    if (path.startsWith("/assets/") && path.endsWith(".bin")) models.add(r);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  page.on("console", (m) => {
    if (m.type() === "error" && /WebGL|[sS]hader|TypeError|Texture|GLTF/.test(m.text()))
      errors.push(m.text().slice(0, 180));
  });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("xmu-xiangan:route:v1")));
  const open = async (path) => {
    await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('body[data-ready="true"]');
  };
  const click = (loc) => (touch ? loc.tap() : loc.click());
  const id = (name) => click(page.locator("#" + name));
  const nav = (name) =>
    click(
      page.getByRole("navigation", { name: "快捷机位" }).getByRole("button", { name, exact: true }),
    );
  const resource = (stem) =>
    page.waitForFunction(
      (stem) =>
        performance
          .getEntriesByType("resource")
          .some((r) => r.name.includes("/assets/" + stem + "-") && r.responseEnd > 0),
      stem,
    );
  // Opening a new document cancels any detail files still on the wire.
  // Finish the current view before navigating so screenshots include its meshes.
  async function finishModels() {
    const deadline = Date.now() + 30000;
    do {
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
          ),
      );
      if (!models.size) return;
      if (Date.now() > deadline)
        throw Error("Model still pending: " + [...models].map((r) => new URL(r.url()).pathname));
      await page.waitForTimeout(32);
    } while (true);
  }
  const shot = async (name) => {
    await finishModels();
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
    );
    const image = await page.screenshot({
      path: join(output, name + ".jpg"),
      type: "jpeg",
      quality: 88,
    });
    const stats = await sharp(image).stats();
    assert(
      stats.channels.some((c) => c.stdev > 15),
      name + " looks blank",
    );
    const scene = await page.evaluate(() => ({
      ...document.body.dataset,
      position: document.querySelector("#roomInfo")?.textContent,
    }));
    observations.push({ name, scene, requests: urls.length });
    console.log(name, scene.scene, scene.venue || "", urls.length);
  };
  await open("/campus?mode=sandbox&prefetch=0");
  const cold = urls.slice();
  const baseMesh = cold.filter((path) => path.startsWith("/assets/campus-"));
  assert(baseMesh.length > 1, "Expected split campus base mesh");
  assert.equal(
    new Set(baseMesh).size,
    baseMesh.length,
    "Each base mesh part should load once, including in WebKit",
  );
  assert.equal(await page.locator("#site option").count(), 138);
  assert((await page.locator("nav button").count()) >= 60);
  assert(
    !cold.some((u) =>
      /\/(?:game|interior|survey-buildings|Dewang|Kunluan|lake-view|music-petal|lin-facade|aiqiu-facade|landmark-details)-/.test(
        u,
      ),
    ),
    "Optional features on the overview",
  );
  await nav("八闽园入口");
  await shot("garden");
  await nav("芙蓉湖木栈道");
  await resource("lake-view");
  await resource("wood_table_001_diff");
  await shot("boardwalk");
  await nav("学生广场");
  await resource("music-petal");
  await shot("stage");
  await nav("爱秋馆正门");
  await resource("aiqiu-facade");
  await shot("arena-facade");
  await page.selectOption("#site", { label: "德旺图书馆" });
  assert(
    !urls.some((u) => /\/Dewang-v4-white-/.test(u)),
    "Dome should wait for demand with prefetch=0",
  );
  await id("atrium");
  await page.waitForSelector("body[data-atrium]");
  await resource("Dewang-v4-white");
  await shot("dome");
  await id("outer");
  await id("whitebox");
  await page.waitForSelector("body[data-scene=whitebox]");
  await shot("dewang-survey");
  await page.selectOption("#site", { label: "坤銮楼（国际学院/海外教育学院）" });
  await resource("Kunluan-white");
  await shot("kunluan-survey");
  await id("sandbox");
  await page.waitForSelector("body[data-scene=sandbox]");
  await resource("Kunluan-detail");
  await shot("kunluan-detail");
  // Turning the map white a second time must restore the courtyard model.
  await id("whitebox");
  await page.waitForSelector("body[data-scene=whitebox]");
  await page.selectOption("#site", { label: "德旺图书馆" });
  await id("sandbox");
  await page.waitForSelector("body[data-scene=sandbox]");
  await shot("library-entry");
  assert(!urls.some((p) => p.includes("/interior-")));
  for (const [venue, name, floors] of [
    ["library", "德旺图书馆", 6],
    ["arena", "爱秋体育馆", 2],
  ]) {
    if (venue === "library") await id("enterVenue");
    else await nav("进入" + name);
    await page.waitForSelector("body[data-venue=" + venue + "]");
    const outside = await saved();
    assert.equal(outside.mode, "walk");
    assert(Math.abs(outside.z) > 100);
    assert.match(await page.innerText("#roomInfo"), new RegExp(name + ".*2F"));
    await shot(venue);
    await id("levels");
    assert.equal(await page.isVisible("#toast"), false, "Stamp popup obscured the floor guide");
    const guide = await page.innerText("#floorGuide");
    for (let f = 1; f <= floors; f++) assert(guide.includes(f + "F"));
    await shot(venue + "-guide");
    await id("levels");
    await id("interact");
    assert(await page.isVisible("#floorGuide"));
    await id("interact");
    if (touch) {
      const pad = await page.locator("#pad").boundingBox();
      assert(pad);
      await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height * 0.17);
      await page.mouse.down();
      await page.waitForTimeout(460);
      await page.mouse.up();
    } else {
      await page.keyboard.down("w");
      await page.waitForTimeout(460);
      await page.keyboard.up("w");
    }
    await shot(venue + "-walk");
    assert.deepEqual(await saved(), outside, "An interior movement overwrote the campus position");
    if (touch) await id("leaveRoom");
    else await page.keyboard.press("r");
    await page.waitForSelector("body:not([data-venue]) #inside");
    assert.deepEqual(await saved(), outside);
    if (touch) await id("inside");
    else await page.keyboard.press("i");
    await page.waitForSelector("body[data-venue=" + venue + "]");
    await id("leaveRoom");
    await page.waitForSelector("body:not([data-venue]) #inside");
    await id("map");
    await page.waitForSelector("body[data-scene=sandbox]");
  }
  assert.equal(urls.filter((u) => u.includes("/interior-")).length, 1);
  await nav("湖畔漫步");
  await page.waitForSelector("body[data-scene=game][data-mode=walk]");
  const lake = await saved();
  assert.equal(lake.x, 220);
  assert.equal(lake.z, -98.75);
  await shot("lakeside-walk");
  await id("map");
  await page.waitForSelector("body[data-scene=sandbox]");
  await page.selectOption("#site", { label: "映雪1（学生社区服务站）" });
  await id("land");
  await page.waitForSelector("body[data-scene=game][data-mode=walk]");
  await shot("yingxue");
  await open("/?place=bridge&prefetch=0");
  await id("fly");
  await page.waitForSelector("body[data-mode=fly]");
  await id("fly");
  await page.waitForSelector("body[data-mode=walk]");
  const bridge = await saved();
  assert.deepEqual([bridge.x, bridge.z], [50, -95]);
  await finishModels();
  await page.reload();
  await page.waitForSelector('body[data-ready="true"]');
  assert.deepEqual(await saved(), bridge);
  await shot("bridge-return");
  assert.deepEqual(errors, []);
  console.log("PASS", observations.length, "captures", cold.length, "initial resources");
} finally {
  await writeFile(
    join(output, "campus-details.json"),
    JSON.stringify({ observations, errors }, null, 2),
  );
  await browser.close();
}
