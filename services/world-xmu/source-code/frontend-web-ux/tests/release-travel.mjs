import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { detailFile, modelParts } from "./release-parts.mjs";

export function arrivalChecks(origin, playable, modelCount, suitRequests) {
  const dock = modelParts("watersports");
  const key = "world-xmu:save:v1";
  const spot = "水上运动中心";
  const gate = "大南校门";
  const jump = (page, place) =>
    page.getByRole("button", { name: "传送到" + place, exact: true }).tap();
  const save = (page) => page.evaluate((key) => localStorage.getItem(key), key);

  async function start(page) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", {
        value: { saveData: true, effectiveType: "4g" },
      });
    });
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
  }

  async function localJumps(page, requests) {
    await start(page);
    await jump(page, gate);
    await expect(page.locator("#menu")).toBeHidden();
    await page.locator("#pause").tap();
    await page.locator("#parked").tap();
    await expect(page.locator("#enter")).toBeVisible();
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
    assert.ok(
      !requests.some((path) =>
        /\/(siming-detail|scenery|ground|terrain[0-9]+|watersports)-/.test(path),
      ),
    );
  }

  async function dockArrival(page, requests) {
    // Prove overlap and the landing barrier independently. A save must
    // never record a move to a pontoon which has not loaded.
    const detail = Promise.withResolvers();
    const deck = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await detail.promise;
      await route.continue();
    });
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    await start(page);
    const previous = await save(page);
    try {
      await jump(page, spot);
      await expect.poll(() => requests.some((path) => detailFile.test(path))).toBe(true);
      await expect
        .poll(() => requests.filter((path) => dock.includes(path)).length)
        .toBe(dock.length);
      detail.resolve();
      await page.locator('#world[data-buildings="ready"]').waitFor();
      await expect(page.locator("#menu")).toBeVisible();
      await expect(page.locator("#location")).toHaveText(gate);
      assert.equal(await save(page), previous);
    } finally {
      detail.resolve();
      deck.resolve();
    }
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
    await expect.poll(() => save(page)).not.toBe(previous);
    modelCount(requests, "watersports", 1);
    modelCount(requests, "siming-detail", 1);

    const restore = Promise.withResolvers();
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await restore.promise;
        await route.continue();
      },
    );
    try {
      await page.reload({ waitUntil: "commit" });
      await page.locator('#world[data-buildings="ready"]').waitFor();
      await expect(page.locator("#world")).toHaveAttribute("data-watersports", "loading");
      assert.equal(
        await page.evaluate(() => performance.getEntriesByName("xmu-playable").length),
        0,
      );
    } finally {
      restore.resolve();
    }
    await playable(page);
    await expect(page.locator("#location")).toHaveText(spot);
    await expect(page.locator("#world")).toHaveAttribute("data-watersports", "ready");
    assert.ok(!requests.includes("/api/save"));
  }

  async function canceledDock(page, requests) {
    const deck = Promise.withResolvers();
    await page.route(
      (u) => dock.includes(u.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    await start(page);
    try {
      await jump(page, spot);
      await page.locator('#world[data-buildings="ready"][data-watersports="loading"]').waitFor();
      await page.keyboard.press("Escape");
      await expect(page.locator("#menu")).toBeHidden();
    } finally {
      deck.resolve();
    }
    await page.locator('#world[data-watersports="ready"]').waitFor();
    await expect(page.locator("#location")).toHaveText(gate);
    await page.locator("#pause").tap();
    await jump(page, spot);
    await expect(page.locator("#location")).toHaveText(spot);
    modelCount(requests, "watersports", 1);
  }

  // A stationary pedestrian saved by the Water Sports jump. The full
  // district is ready before the separate pontoon model arrives.
  async function savedDockTour(page, requests, photo) {
    const previous = JSON.stringify({
      revision: 4,
      state: {
        version: 1,
        player: { x: 83.69332458508606, z: -339.6231397139995, yaw: -1.6580627893946132 },
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving: false,
        outfit: photo ? 1 : 2,
        view: -1.6580627893946132,
        pitch: 0.35,
        visited: [19],
      },
    });
    await page.addInitScript(
      ({ key, previous }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, previous);
      },
      { key, previous },
    );
    const deck = Promise.withResolvers();
    await page.route(
      (url) => dock.includes(url.pathname),
      async (route) => {
        await deck.promise;
        await route.continue();
      },
    );
    const world = page.locator("#world");
    const nextFrames = () =>
      page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
    try {
      const path = photo ? "/?gate=danan" : "/?place=unknown-pontoon-view";
      await page.goto(new URL(path, origin).href, { waitUntil: "commit" });
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      if (photo) {
        await playable(page);
        await expect(page.locator("#viewfinder")).toBeVisible();
        await expect(page.locator("#caption")).toContainText(gate);
        await nextFrames();
        assert.ok(!requests.some((file) => dock.includes(file)));
        assert.equal(await save(page), previous);
        await page.keyboard.press("Escape");
      }
      await expect(world).toHaveAttribute("data-watersports", "loading");
      await expect
        .poll(() => requests.filter((file) => dock.includes(file)).length)
        .toBe(dock.length);
      await nextFrames();
      // An unrelated photo is playable. A missing photo instead restores
      // the walker directly, so its first playable frame must wait too.
      assert.equal(
        await page.evaluate(() => performance.getEntriesByName("xmu-playable").length),
        photo ? 1 : 0,
      );
      assert.equal(await world.getAttribute("data-pose"), null, "walker shown without the deck");
      assert.equal(await save(page), previous);
    } finally {
      deck.resolve();
    }
    await playable(page);
    await expect(world).toHaveAttribute("data-watersports", "ready");
    await expect(world).toHaveAttribute("data-pose", "Idle");
    await expect(world).toHaveAttribute("data-travel", "walk");
    await expect(world).toHaveAttribute("data-outfit", photo ? "极光蓝" : "落日红");
    suitRequests(requests, "hero");
    await expect(page.locator("#viewfinder")).toBeHidden();
    await expect(page.locator("#status")).toBeHidden();
    await expect(page.locator("#location")).toHaveText(spot);
    assert.equal(await save(page), previous);
    modelCount(requests, "watersports", 1);
    assert.ok(!requests.includes("/api/save"));
  }

  async function savedDockPhoto(page, requests) {
    await savedDockTour(page, requests, true);
  }

  async function savedDockFallback(page, requests) {
    await savedDockTour(page, requests, false);
  }
  return [localJumps, dockArrival, canceledDock, savedDockPhoto, savedDockFallback];
}
