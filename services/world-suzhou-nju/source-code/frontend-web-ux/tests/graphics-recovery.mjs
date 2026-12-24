import assert from "node:assert/strict";
import { drag, keys, save, scene } from "./browser.mjs";

// Trigger real WebGL events in a disposable local browser. The driver's
// renderer resets its counters on restore. A visible HUD alone cannot prove
// that the campus has come back without a click or a reload.
async function context(page, lost) {
  await page.evaluate((lost) => {
    const { renderer } = window.njuReview;
    const event = lost ? "webglcontextlost" : "webglcontextrestored";
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error("No " + event)), 6000);
      renderer.domElement.addEventListener(
        event,
        () => {
          clearTimeout(timeout);
          resolve();
        },
        { once: true },
      );
      if (lost) renderer.forceContextLoss();
      else renderer.forceContextRestore();
    });
  }, lost);
}
function view(page) {
  return page.evaluate(() => {
    const { camera, renderer, frames } = window.njuReview;
    return {
      eye: camera.position.toArray(),
      drawn: renderer.info.render.frame,
      triangles: renderer.info.render.triangles,
      running: frames.animating || frames.moving,
      requests: performance.getEntriesByType("resource").length,
      width: renderer.domElement.width,
    };
  });
}
export async function graphicsRecovery({ open, base }) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  for (const [name, url, touch] of [
    ["game", "/?audit=1", false],
    ["whitebox", "/sky_view?audit=1", false],
    ["sandbox", "/sky_view?mode=sandbox&audit=1", true],
  ]) {
    const page = await open(touch);
    await page.goto(url + "&prefetch=0");
    await scene(page, name);
    await page.waitForLoadState("networkidle");
    const idle = await view(page);
    assert(idle.drawn && idle.triangles > 1000);
    if (name === "game") {
      await page.keyboard.down("w");
      await page.waitForFunction((z) => window.njuReview.camera.position.z < z - 1, idle.eye[2]);
    }
    await context(page, true);
    assert(await page.isVisible("#recovery"));
    const lost = await view(page);
    const saved = await save(page);
    await page.waitForTimeout(500);
    assert.deepEqual((await view(page)).eye, lost.eye, "No movement without graphics");
    assert.equal(lost.running, false);
    // Restore graphics while the page is still suspended. Only pageshow
    // should wake the map in this case.
    if (name === "whitebox")
      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })),
      );
    await context(page, false);
    assert(await page.isHidden("#recovery"));
    if (name === "whitebox") {
      await page.waitForTimeout(300);
      assert.equal((await view(page)).drawn, 0);
      await page.evaluate(() =>
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
      );
    }
    await page.waitForFunction(() => window.njuReview.renderer.info.render.triangles > 1000);
    await page.waitForTimeout(900);
    const back = await view(page);
    assert.equal(back.running, false);
    assert.equal(back.width, idle.width);
    assert.deepEqual(back.eye, lost.eye);
    assert.equal(back.requests, idle.requests);
    assert.deepEqual(await save(page), saved);
    await page.waitForTimeout(450);
    assert.deepEqual(await view(page), back);
    if (name === "game") {
      await page.keyboard.up("w");
      await keys(page, "w", 500);
      assert((await view(page)).eye[2] < back.eye[2] - 1);
    } else {
      await drag(page, touch ? 161 : 550, 398);
      assert.deepEqual(await save(page), null);
    }
    if (name === "sandbox") await delayedTour(page);
    console.log(name, "resumed at rest without reloading campus assets");
    await page.context().close();
  }
}

// The network response can arrive after the last visibility event. Do not
// let the tour clock count time spent away or advance without a render.
async function delayedTour(page) {
  const request = page.waitForRequest(/tour-flight-.*\.bin/);
  let release;
  const blocked = new Promise((resolve) => {
    release = resolve;
  });
  await page.route(/tour-flight-.*\.bin/, async (route) => {
    await blocked;
    await route.continue();
  });
  try {
    await page.click("#tour");
    await page.getByRole("button", { name: /连续航线/ }).click();
    await request;
    await context(page, true);
  } finally {
    release();
  }
  await page.waitForFunction(() => document.getElementById("tour").textContent === "继续漫游");
  const paused = await view(page);
  assert(!paused.running);
  await context(page, false);
  await page.waitForFunction(() => window.njuReview.renderer.info.render.triangles > 1000);
  await page.waitForTimeout(500);
  assert.deepEqual((await view(page)).eye, paused.eye);
  await page.click("#tour");
  await page.waitForFunction(
    (eye) => window.njuReview.camera.position.toArray().some((v, i) => Math.abs(v - eye[i]) > 0.1),
    paused.eye,
  );
  await page.click("#exitTour");
  assert.equal(await save(page), null);
}
