// Exercise demand and speculation with real production chunks. Interception
// disables the HTTP cache so duplicated transfers cannot hide as cache hits.
import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { detailFile, modelParts } from "./release-parts.mjs";

export function priorityChecks(origin, playable, modelCount) {
  const vehicle = /\/moto-[\w-]+\.js$/;
  const sculptures = /\/(monuments|luxun|chen-jiageng)-/;

  async function savedPhoto(page, requests) {
    await page.goto(origin.href);
    await playable(page);
    await page.keyboard.press("b");
    await page.locator('#world[data-pose="Bike"][data-buildings="ready"]').waitFor();
    await page.locator("#pause").tap();
    await page.locator("#save").tap();
    requests.length = 0;
    const gate = Promise.withResolvers();
    await page.route(vehicle, async (route) => {
      await gate.promise;
      await route.continue();
    });
    try {
      await page.goto(new URL("/?place=思明校区图书馆总馆&angle=1", origin).href, {
        waitUntil: "commit",
      });
      await playable(page);
      await expect(page.locator("#caption")).toContainText("思明校区图书馆总馆");
      await page.waitForTimeout(450);
      assert.ok(!requests.some((url) => vehicle.test(url) || sculptures.test(url)));
      // Changing the framing makes the sculpture necessary. The rider is
      // still invisible until we return to the loaded save.
      await page.locator("#placeStudy").selectOption("陈嘉庚铜像");
      await page.locator('#world[data-monuments="ready"]').waitFor();
      modelCount(requests, "chen-jiageng", 1);
      assert.ok(!requests.some((url) => vehicle.test(url)));
      await Promise.all([page.waitForRequest(vehicle), page.keyboard.press("Escape")]);
    } finally {
      gate.resolve();
    }
    await page.locator('#world[data-pose="Bike"]').waitFor();
    assert.equal(requests.filter((file) => vehicle.test(file)).length, 1);
    assert.ok(!requests.includes("/api/save"));
  }

  async function dismountedFailure(page) {
    const gate = Promise.withResolvers();
    await page.route(vehicle, async (route) => {
      await gate.promise;
      await route.fulfill({ status: 404, body: "" });
    });
    await page.goto(origin.href);
    await playable(page);
    const world = page.locator("#world");
    try {
      await Promise.all([page.waitForRequest(vehicle), page.keyboard.press("b")]);
      await expect(world).toHaveAttribute("data-travel", "bike");
      await page.keyboard.press("b");
      await expect(world).toHaveAttribute("data-travel", "walk");
    } finally {
      gate.resolve();
    }
    await page.waitForTimeout(400);
    await expect(page.locator("#status")).toBeHidden();
    await expect(world).toHaveAttribute("data-pose", "Idle");
  }

  async function meteredTour(page, requests) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { saveData: true } });
    });
    const gate = Promise.withResolvers();
    await page.route(detailFile, async (route) => {
      await gate.promise;
      await route.continue();
    });
    const bird = /\/bird-view-[\w-]+\.js$/;
    try {
      await page.goto(origin.href);
      await playable(page);
      await page.locator("#pause").tap();
      assert.ok(!requests.some((file) => bird.test(file)));
      await page.locator("#birdOpen").tap();
      await expect.poll(() => requests.filter((file) => bird.test(file)).length).toBe(1);
      await expect.poll(() => requests.some((file) => detailFile.test(file))).toBe(true);
      assert.ok(requests.some((file) => /\/bird-view-[\w-]+\.css$/.test(file)));
      assert.ok(!requests.some((file) => /\/slope-map-/.test(file)));
      assert.equal(await page.locator("#bird").count(), 0);
    } finally {
      gate.resolve();
    }
    await page.locator("#bird").waitFor();
    assert.equal(requests.filter((file) => bird.test(file)).length, 1);
  }

  async function pausedApproach(page, requests) {
    await page.addInitScript(() => {
      const state = {
        version: 1,
        player: { x: -752, z: 210, yaw: 0 },
        car: { x: -759.92, z: -514.71, yaw: 1.972 },
        driving: false,
        view: 0,
        pitch: -0.069,
        visited: [0],
      };
      localStorage.setItem("world-xmu:save:v1", JSON.stringify({ revision: 4, state }));
      let hidden = false;
      Object.defineProperty(document, "hidden", { get: () => hidden });
      window.hideView = (value) => {
        hidden = value;
        document.dispatchEvent(new Event("visibilitychange"));
      };
      const request = window.fetch;
      window.sculptureReads = [];
      window.fetch = (url, options) => {
        if (String(url).includes("/luxun-"))
          window.sculptureReads.push([
            performance.getEntriesByName("xmu-playable").length,
            options?.priority,
          ]);
        return request(url, options);
      };
    });
    const gate = Promise.withResolvers();
    const first = modelParts("luxun").slice(0, 2);
    const started = () => requests.filter((url) => url.includes("/luxun-")).length;
    await page.route(/\/luxun-[a-f0-9]{16}\.bin$/, async (route) => {
      if (first.includes(new URL(route.request().url()).pathname)) await gate.promise;
      await route.continue();
    });
    try {
      await page.goto(origin.href);
      await playable(page);
      await expect.poll(started).toBe(2);
      await page.evaluate(() => window.hideView(true));
    } finally {
      gate.resolve();
    }
    await page.waitForFunction(
      () =>
        performance.getEntriesByType("resource").filter((e) => e.name.includes("/luxun-"))
          .length === 2,
    );
    await page.waitForTimeout(350);
    assert.equal(started(), 2);
    await page.evaluate(() => window.hideView(false));
    await expect.poll(started).toBe(modelParts("luxun").length);
    await page.locator("#pause").tap();
    await page.getByRole("button", { name: "传送到建南大会堂", exact: true }).tap();
    await page.locator('#world[data-monuments="ready"]').waitFor();
    modelCount(requests, "luxun", 1);
    assert.deepEqual(
      await page.evaluate(() => window.sculptureReads),
      modelParts("luxun").map(() => [1, "low"]),
    );
  }
  return [savedPhoto, dismountedFailure, meteredTour, pausedApproach];
}
