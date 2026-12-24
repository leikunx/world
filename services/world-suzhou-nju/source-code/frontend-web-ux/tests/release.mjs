import assert from "node:assert/strict";
import { exercise, shot, info, save, drag, scene, keys, key } from "./browser.mjs";
const network = (p) =>
  p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((e) => e.name.startsWith(location.origin + "/assets/"))
      .map((e) => ({
        name: e.name.split("/").pop(),
        start: e.startTime,
        end: e.responseEnd,
        bytes: e.transferSize,
        decoded: e.decodedBodySize,
      })),
  );
const total = (rows) => rows.reduce((t, x) => t + x.bytes, 0);
const wait = async (p) => {
  await p.waitForLoadState("networkidle", { timeout: 75000 });
  await p.waitForTimeout(350);
};
async function verifyRelease({ open, requests }) {
  for (const [path, name] of [
    ["/", "game"],
    ["/sky_view", "whitebox"],
    ["/sky_view?mode=sandbox", "sandbox"],
  ]) {
    const before = requests?.length;
    const p = await open();
    const url = path + (path.includes("?") ? "&" : "?") + "prefetch=0";
    await p.goto(url, { waitUntil: "commit" });
    await scene(p, name);
    const { mark, buffer } = await info(p);
    assert(mark > 0);
    await wait(p);
    const rows = await network(p);
    const required = rows.filter((row) => row.end <= mark);
    if (requests) {
      const arrivals = requests.slice(before);
      assert.equal(arrivals.length, new Set(arrivals).size, "Duplicate server request on " + name);
      assert.deepEqual(arrivals.sort(), rows.map((row) => row.name).sort());
    }
    assert(required.some((row) => row.name.startsWith("silhouette-") && row.bytes));
    assert.equal(
      new Set(rows.filter((row) => row.bytes).map((r) => r.name)).size,
      rows.filter((r) => r.bytes).length,
    );
    assert(
      !rows.some((r) =>
        /^(tour-|paths-|lanyu-|cart-|cockpit-|coupe-|canopy-|sound-|photos-|directions-)/.test(
          r.name,
        ),
      ),
    );
    if (name === "game") {
      assert(required.some((r) => r.name.startsWith("egret-")));
      assert(required.some((r) => r.name.startsWith("nav-03-")));
      assert(!rows.some((r) => /^(atlas-|walk-21-|detail-42-)/.test(r.name)));
      assert(
        rows
          .filter((r) => /^(flora-|shade-|detail-|campus-|grass-|radar-|visitors-)/.test(r.name))
          .every((r) => r.start >= mark),
      );
      assert.equal((await info(p)).model, "egret");
    } else {
      assert(
        !rows.some((r) =>
          /^(egret-|game-|flight-|nav-|walk-|radar-|visitors-|detail-)/.test(r.name),
        ),
      );
      assert.equal(
        rows.some((r) => r.name.startsWith("flora-")),
        name === "sandbox",
      );
      assert(required.some((r) => r.name.startsWith("campus-")));
    }
    await shot(p, name + "-cold");
    const cold = requests?.length;
    await p.goto("about:blank");
    await p.goto(url);
    await scene(p, name);
    await wait(p);
    const second = await network(p);
    const repeated = requests?.slice(cold);
    if (repeated) assert.deepEqual(repeated, [], "Uncached assets on " + name);
    // For local WebKit, rely on the actual server count above. Its timing
    // entries may carry a nominal transfer size without any decoded bytes.
    const webkit = repeated && process.env.NJU_ENGINE === "webkit";
    const hits = required.filter(
      (row) =>
        row.bytes > 0 &&
        second.some(
          (r) =>
            r.name === row.name &&
            ((!r.bytes && r.decoded === row.decoded && r.decoded) ||
              (webkit && !r.decoded && (r.bytes === 300 || r.bytes === 0))),
        ),
    );
    assert.equal(hits.length, required.filter((r) => r.bytes > 0).length);
    console.log(name, {
      ms: Math.round(mark),
      initial: total(required),
      all: total(rows),
      reportedRepeatBytes: total(second),
      repeatServerRequests: repeated?.length,
      cached: hits.length,
    });
    if (name === "game") {
      await keys(p, "w", 600);
      await p.waitForTimeout(500);
      const moved = await save(p);
      assert(moved.z < 571);
      await p.keyboard.press("v");
      await p.locator('body[data-camera="first"]').waitFor();
      await p.reload();
      await scene(p, "game");
      assert.deepEqual(await save(p), moved);
      await wait(p);
      assert(!(await network(p)).some((r) => r.name.endsWith(".glb")));
      await p.click("#view");
      await p.locator('body[data-actor="egret"]').waitFor();
    } else {
      await drag(p);
      await p.waitForTimeout(700);
      assert.deepEqual((await info(p)).buffer, buffer);
      const rotated = (await info(p)).heading;
      const other = name === "whitebox" ? "sandbox" : "whitebox";
      await p.click("#" + other);
      await scene(p, other);
      assert.equal((await info(p)).heading, rotated);
      await p.click("#" + name);
      await scene(p, name);
      await drag(p);
      const oldScale = (await info(p)).scale;
      await p.click("#plus");
      await p.waitForFunction((v) => document.getElementById("scale").style.width !== v, oldScale);
      await p.click("#search");
      await p.fill('input[type="search"]', "beidalou");
      await p.keyboard.press("Enter");
      await p.waitForSelector("#card:not([hidden])");
      assert.equal(await p.innerText("#cardName"), "北大楼");
      await wait(p);
      // After a landmark search, the camera can settle before the first
      // high-detail response arrives on a cold connection.
      await p.waitForFunction(
        () =>
          performance
            .getEntriesByType("resource")
            .some((r) => r.name.includes("/assets/detail-") && r.responseEnd > 0),
        null,
        { timeout: 60000 },
      );
      assert((await network(p)).some((r) => r.name.startsWith("detail-")));
      await p.click("#angle");
      await p.waitForTimeout(300);
      await shot(p, name + "-detail");
      // The south side of the library extends beyond its map icon's box.
      // Pick the actual model with labels off, after the detail tile arrives.
      await p.click("#dismiss");
      await p.click("#layers");
      await p.click("#labels");
      await p.click("#layers");
      await p.click("#search");
      await p.fill('input[type="search"]', "library");
      await p.keyboard.press("Enter");
      await p.waitForSelector("#card:not([hidden])");
      // Wait for the camera to arrive before checking the network. Otherwise
      // an already idle page can report success before the new tiles start.
      await p.waitForTimeout(900);
      await wait(p);
      await p.click("#dismiss");
      const { width, height } = p.viewportSize();
      assert(
        await p.evaluate(
          () => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id === "markers",
        ),
      );
      await p.mouse.click(width / 2, height / 2);
      await p.waitForSelector("#card:not([hidden])");
      assert.equal(await p.innerText("#cardName"), "西区图书馆");
      console.log(name, "picked library directly on the model");
      assert.equal(await save(p), null);
    }
    await p.context().close();
  }
  const p = await open();
  await p.goto("/?view=first&prefetch=0");
  await scene(p, "game");
  await wait(p);
  assert(!(await network(p)).some((r) => r.name.endsWith(".glb")));
  // A shared query sets only the opening camera. Choose a persistent view
  // through the controls before checking restoration across full navigations.
  await p.click("#view");
  await p.locator('body[data-actor="egret"]').waitFor();
  await p.click("#view");
  await p.locator('body[data-camera="first"]').waitFor();
  await keys(p, "w", 450);
  const saved = await save(p);
  assert(saved && saved.z < 571);
  const chart = await p.context().newPage();
  await chart.goto("/sky_view?mode=sandbox&prefetch=0");
  await scene(chart, "sandbox");
  await drag(chart);
  await chart.waitForTimeout(300);
  const original = await info(chart);
  for (const [button, route] of [
    ["连续航线", "flight"],
    ["仁园至北大楼", "walk"],
  ]) {
    await chart.click("#tour");
    await chart.getByRole("button", { name: new RegExp(button) }).click();
    await chart.waitForSelector("#exitTour:visible");
    await chart.waitForTimeout(500);
    await chart.click("#tour");
    assert.equal(await chart.innerText("#tour"), "继续漫游");
    const paused = await chart.innerText("#status");
    await chart.click("#skipTour");
    await chart.waitForTimeout(300);
    assert.notEqual(await chart.innerText("#status"), paused);
    await shot(chart, "tour-" + route);
    await chart.click("#tour");
    await chart.waitForTimeout(350);
    await chart.click("#exitTour");
    await chart.waitForTimeout(300);
    assert.equal((await info(chart)).heading, original.heading);
    assert.equal((await info(chart)).scale, original.scale);
    assert.equal(
      (await network(chart)).filter((r) => r.name.startsWith("tour-" + route + "-")).length,
      1,
    );
    assert.deepEqual(await save(chart), saved);
  }
  await chart.close();
  assert.deepEqual(await save(p), saved);
  for (const [url, expected] of [
    ["/sky-view", "whitebox"],
    ["/campus?mode=sandbox", "sandbox"],
    ["/sky_view/?mode=sandsandbox", "sandbox"],
    ["/sky_view?mode=whitebox", "whitebox"],
  ]) {
    await p.goto(url);
    await scene(p, expected);
    assert.deepEqual(await save(p), saved);
  }
  await p.click("#back");
  await scene(p, "game");
  assert.equal((await info(p)).model, "none");
  await p.context().close();
  console.log("Original tours, save protection and alias routes passed");
}

await exercise(verifyRelease, { checkCache: true });
