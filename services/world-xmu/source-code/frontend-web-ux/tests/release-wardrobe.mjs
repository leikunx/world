// Use actual packaged chunks. Holding a response makes ordering assertions
// independent of the workstation's network speed or shader cache.
import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { modelParts } from "./release-parts.mjs";

const preview = /\/wardrobe-preview-[\w-]+\.js$/;
const panel = (page) => page.locator("#wardrobe");
const character = (page, id) => panel(page).locator(`button[data-character="${id}"]`);
const skin = (page, n) => panel(page).locator(`button[data-skin="${n}"]`);
const quality = (page, expected) => expect(panel(page)).toHaveAttribute("data-quality", expected);

export function wardrobeChecks(origin, playable, modelCount, suitRequests) {
  async function open(page, saveData = false, effectiveType = "3g") {
    await page.addInitScript(
      ({ saveData, effectiveType }) => {
        // Constrain prefetch independently of the selected model and its HD upgrade.
        const network = Object.assign(new EventTarget(), { effectiveType, saveData });
        Object.defineProperty(navigator, "connection", { value: network });
      },
      { saveData, effectiveType },
    );
    await page.goto(origin.href);
    await playable(page);
    await page.locator("#pause").tap();
    await page.locator("#wardrobeOpen").tap();
    await expect(panel(page)).toBeVisible();
  }

  async function limitedFitting(page, requests) {
    await open(page, false, "2g");
    await character(page, "qingxian").tap();
    await quality(page, "lite");
    await expect(panel(page).getByRole("button", { name: "加载高清" })).toBeVisible();
    assert.ok(!requests.some((path) => modelParts("qingxian").includes(path)));
    await page.evaluate(() => {
      navigator.connection.effectiveType = "4g";
      navigator.connection.dispatchEvent(new Event("change"));
    });
    await quality(page, "full");
    modelCount(requests, "qingxian-lite", 1);
    modelCount(requests, "qingxian", 1);
  }

  async function delayedStudio(page, requests) {
    const gate = Promise.withResolvers();
    await page.route(preview, async (route) => {
      await gate.promise;
      await route.continue();
    });
    try {
      await open(page);
      await expect(panel(page).locator("button[data-character]")).toHaveCount(13);
      await character(page, "qingxian").tap();
      await skin(page, 1).tap();
      await expect(panel(page).locator(".lookConfirm strong")).toHaveText("晴弦 · 青岚");
      await expect(panel(page).locator("#wardrobeUse")).toBeDisabled();
      await expect.poll(() => requests.filter((path) => preview.test(path)).length).toBe(1);
      await expect.poll(() => requests.includes(modelParts("qingxian-lite")[0])).toBe(true);
      await page.locator("#wardrobeClose").tap();
      await expect(page.locator("#menu")).toBeVisible();
    } finally {
      gate.resolve();
    }
    await page.locator("#wardrobeOpen").tap();
    await quality(page, "lite");
    await expect(character(page, "lanyu")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
    await page.locator("#wardrobeClose").tap();
    assert.ok(!requests.some((path) => modelParts("qingxian").includes(path)));
  }

  async function failedStudio(page) {
    await page.route(preview, (route) => route.fulfill({ status: 503 }), { times: 1 });
    await open(page);
    await expect(panel(page)).toHaveAttribute("data-state", "error");
    await skin(page, 2).tap();
    await expect(panel(page).locator(".lookConfirm strong")).toHaveText("蓝羽 · 落日红");
    await page.locator("#wardrobeRetry").tap();
    await quality(page, "lite");
    await expect(skin(page, 2)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#wardrobeUse")).toBeEnabled();
  }

  async function latestFitting(page, requests) {
    const discarded = Promise.withResolvers();
    const hd = Promise.withResolvers();
    const old = modelParts("qingxian-lite");
    const full = modelParts("linling");
    for (const [files, gate] of [
      [old, discarded],
      [full, hd],
    ])
      await page.route(
        (url) => files.includes(url.pathname),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
      );
    const flying = page.locator("#wardrobeFly");
    try {
      await open(page);
      const cancelled = page.waitForEvent(
        "requestfailed",
        (r) => r.url().endsWith(old[0]) && /ABORTED/i.test(r.failure()?.errorText ?? ""),
      );
      await character(page, "qingxian").tap();
      await expect.poll(() => requests.includes(old[0])).toBe(true);
      await character(page, "linling").tap();
      await quality(page, "lite");
      discarded.resolve();
      await cancelled;
      await skin(page, 2).tap();
      await page.locator("#wardrobeSpin").tap();
      await flying.tap();
      await page.locator("#wardrobeFace").tap();
      await expect(panel(page).locator(".lookConfirm strong")).toHaveText("凛翎 · 丹鹤");
      await expect(page.locator("#wardrobeUse")).toBeDisabled();
      await expect.poll(() => requests.filter((path) => full.includes(path)).length).toBe(2);
      await quality(page, "lite");
      modelCount(requests, "linling-lite", 1);
      assert.ok(!requests.some((path) => modelParts("qingxian").includes(path)));
    } finally {
      discarded.resolve();
      hd.resolve();
    }
    await quality(page, "full");
    await expect(flying).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#wardrobeFace")).toHaveAttribute("aria-pressed", "true");
    await expect(skin(page, 2)).toHaveAttribute("aria-pressed", "true");
    await expect(character(page, "linling")).toHaveAttribute("aria-pressed", "true");
    await character(page, "lanyu").tap();
    await character(page, "linling").tap();
    await quality(page, "full");
    modelCount(requests, "linling", 1);
    modelCount(requests, "linling-lite", 1);
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Lanyu");
  }

  async function fittingRecovery(page, requests) {
    const full = modelParts("qingxian");
    const first = new URL(full[0], origin).href;
    await page.route(first, (route) => route.fulfill({ status: 503 }), { times: 3 });
    await open(page, true);
    await character(page, "qingxian").tap();
    await quality(page, "lite");
    const retry = panel(page).getByRole("button", { name: "加载高清" });
    await expect(retry).toBeVisible();
    assert.ok(!requests.some((path) => full.includes(path)));
    await retry.tap();
    await expect.poll(() => requests.filter((path) => path === full[0]).length).toBe(3);
    await expect(retry).toBeVisible();
    await quality(page, "lite");
    await skin(page, 2).tap();
    await expect(panel(page).locator(".lookConfirm strong")).toHaveText("晴弦 · 晚霞");
    await expect(page.locator("#wardrobeUse")).toBeEnabled();
    await retry.tap();
    await quality(page, "full");
    await expect(skin(page, 2)).toHaveAttribute("aria-pressed", "true");
    modelCount(requests, "qingxian-lite", 1);
    await page.locator("#wardrobeUse").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-outfit", "晚霞");
    assert.equal(requests.filter((path) => path === full[0]).length, 4);
  }

  async function closeUpgrade(page, requests) {
    const full = modelParts("qingxian");
    const hold = Promise.withResolvers();
    await page.route(
      (url) => full.includes(url.pathname),
      async (route) => {
        await hold.promise;
        await route.continue();
      },
    );
    await open(page);
    await character(page, "qingxian").tap();
    await quality(page, "lite");
    const cancelled = page.waitForEvent(
      "requestfailed",
      (r) => r.url().endsWith(full[0]) && /ABORTED/i.test(r.failure()?.errorText ?? ""),
    );
    try {
      await expect.poll(() => requests.filter((path) => full.includes(path)).length).toBe(2);
      await page.locator("#wardrobeClose").tap();
    } finally {
      hold.resolve();
    }
    await cancelled;
    await expect(page.locator("#menu")).toBeVisible();
    await page.locator("#wardrobeOpen").tap();
    await character(page, "qingxian").tap();
    await quality(page, "lite");
    await page.locator("#wardrobeClose").tap();
    assert.equal(requests.filter((path) => full.includes(path)).length, 2);
    suitRequests(
      requests.filter((path) => !full.includes(path)),
      "lanyu-lite",
      "qingxian-lite",
    );
  }
  async function pauseFitting(page, requests) {
    // Stop a transfer after it has started. A background tab or a
    // change to Data Saver must also stop the currently active readers.
    const full = modelParts("qingxian");
    const hold = Promise.withResolvers();
    await page.route(
      (url) => full.includes(url.pathname),
      async (route) => {
        await hold.promise;
        await route.continue();
      },
    );
    await open(page);
    await character(page, "qingxian").tap();
    await quality(page, "lite");
    const attempts = () => requests.filter((path) => full.includes(path)).length;
    const button = panel(page).getByRole("button", { name: "加载高清" });
    try {
      await expect.poll(attempts).toBe(2);
      await page.evaluate(() => {
        navigator.connection.saveData = true;
        navigator.connection.dispatchEvent(new Event("change"));
      });
      await expect(button).toBeVisible();
      await skin(page, 1).tap();
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
        navigator.connection.saveData = false;
        navigator.connection.dispatchEvent(new Event("change"));
      });
    } finally {
      hold.resolve();
    }
    // Exercise the real delay, not just the synchronous visibility handler.
    await page.waitForTimeout(700);
    assert.equal(attempts(), 2);
    await quality(page, "lite");
    await page.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await quality(page, "full");
    await expect(skin(page, 1)).toHaveAttribute("aria-pressed", "true");
    modelCount(requests, "qingxian-lite", 1);
  }

  async function missingPreview(page, requests) {
    const lite = modelParts("linling-lite");
    await page.route(new URL(lite[0], origin).href, (route) => route.fulfill({ status: 404 }));
    await open(page);
    await character(page, "linling").tap();
    await skin(page, 2).tap();
    await quality(page, "full");
    await expect(panel(page).locator(".lookConfirm strong")).toHaveText("凛翎 · 丹鹤");
    await expect(page.locator("#wardrobeUse")).toBeDisabled();
    assert.equal(requests.filter((path) => path === lite[0]).length, 1);
    modelCount(requests, "linling", 1);
  }

  async function offlineFitting(page) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { effectiveType: "3g" } });
    });
    await page.goto(origin.href);
    await playable(page);
    await page.context().setOffline(true);
    try {
      await page.locator("#pause").tap();
      await page.locator("#wardrobeOpen").tap();
      await character(page, "qingxian").tap();
      await skin(page, 2).tap();
      await expect(panel(page).locator(".lookConfirm strong")).toHaveText("晴弦 · 晚霞");
      await expect(panel(page)).toHaveAttribute("data-state", "error");
      await expect(page.locator("#wardrobeUse")).toBeDisabled();
    } finally {
      await page.context().setOffline(false);
    }
    await quality(page, "full");
    await expect(skin(page, 2)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Lanyu");
  }

  async function busyFitting(page, requests) {
    // A speculative campus must yield to a fitting. Complete one piece
    // before opening the dialog and verify that it is never redownloaded.
    const parts = modelParts("siming-detail");
    const hold = Promise.withResolvers();
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "connection", { value: { effectiveType: "4g" } });
    });
    await page.route(
      (url) => parts.slice(1).includes(url.pathname),
      async (route) => {
        await hold.promise;
        await route.continue();
      },
    );
    const interrupted = page.waitForEvent(
      "requestfailed",
      (request) =>
        parts.includes(new URL(request.url()).pathname) &&
        /ABORTED/i.test(request.failure()?.errorText ?? ""),
    );
    try {
      await page.goto(origin.href);
      await playable(page);
      await page.waitForFunction(
        (first) => performance.getEntriesByName(new URL(first, location.href).href).length > 0,
        parts[0],
      );
      await page.locator("#pause").tap();
      await page.locator("#wardrobeOpen").tap();
      await character(page, "tingxue").tap();
      await quality(page, "lite");
    } finally {
      hold.resolve();
    }
    await interrupted;
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "gate");
    await page.locator("#wardrobeClose").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 20000,
    });
    assert.equal(requests.filter((url) => url === parts[0]).length, 1);
    modelCount(requests, "tingxue-lite", 1);
  }
  async function interruptedWear(page, requests) {
    // Equipping during the HD transfer shares its bytes. If the transfer
    // fails, the draft and the light rig are still useful for trying on.
    const full = modelParts("qingxian");
    const hold = Promise.withResolvers();
    await page.route(
      new URL(full[0], origin).href,
      async (route) => {
        await hold.promise;
        await route.fulfill({ status: 503 });
      },
      { times: 3 },
    );
    const use = page.locator("#wardrobeUse");
    try {
      await open(page);
      await character(page, "qingxian").tap();
      await skin(page, 1).tap();
      await quality(page, "lite");
      await expect.poll(() => requests.includes(full[0])).toBe(true);
      await use.tap();
      await expect(panel(page)).toHaveAttribute("data-state", "saving");
    } finally {
      hold.resolve();
    }
    await expect(panel(page)).toHaveAttribute("data-state", "ready");
    await quality(page, "lite");
    await expect(panel(page).locator(".lookConfirm strong")).toContainText("已保留原搭配");
    await expect(panel(page).locator(".lookWait")).toBeHidden();
    await expect(page.locator("#world")).toHaveAttribute("data-hero", "Lanyu");
    await expect(skin(page, 1)).toHaveAttribute("aria-pressed", "true");
    await page.locator("#wardrobeSpin").tap();
    await skin(page, 2).tap();
    await use.tap();
    await expect(page.locator("#world")).toHaveAttribute("data-outfit", "晚霞");
    assert.equal(requests.filter((p) => p === full[0]).length, 4);
    modelCount(requests, "qingxian-lite", 1);
  }
  return [
    limitedFitting,
    failedStudio,
    delayedStudio,
    latestFitting,
    fittingRecovery,
    closeUpgrade,
    pauseFitting,
    missingPreview,
    busyFitting,
    offlineFitting,
    interruptedWear,
  ];
}
