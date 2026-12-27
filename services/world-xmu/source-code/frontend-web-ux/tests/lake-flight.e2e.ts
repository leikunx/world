import { test, expect, type Page } from "@playwright/test";
import { seedLanyu, stored } from "./local-progress";

const url = "/?flight=furong";
const ready = async (page: Page, tier: string) => {
  await expect(page.locator("#world")).toHaveAttribute("data-quality", tier, { timeout: 30000 });
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "jet");
};
const state = (page: Page) =>
  page.evaluate(() => {
    const g = window.game;
    return {
      x: g.player.x,
      z: g.player.z,
      y: g.height,
      view: g.view,
      pitch: g.pitch,
      first: g.firstPerson,
      time: g.daylight,
    };
  });
async function change(page: Page, high: boolean, touch = false) {
  const tap = async (selector: string) =>
    touch ? page.locator(selector).tap() : page.locator(selector).click();
  await tap("#pause");
  const at = await state(page);
  await Promise.all([page.waitForEvent("load"), tap(high ? "#qualityHigh" : "#qualityLow")]);
  await ready(page, high ? "high" : "mobile");
  expect(await state(page)).toEqual(at);
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(3000);
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { effectiveType: "4g", saveData: false }),
    });
  });
});
test("284 · desktop flight, quality reload and isolated preview preserve the campus save", async ({
  page,
}, info) => {
  test.setTimeout(100000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await seedLanyu(page);
  await page.goto(url);
  await ready(page, "high");
  const regular = await stored(page);
  const first = await state(page);
  expect(first).toMatchObject({ x: -568, z: -232, first: true, time: 1 });
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 20000,
  });
  await page.waitForFunction(() =>
    performance.getEntriesByType("resource").some((r) => r.name.includes("/sunset-v1")),
  );
  await page.keyboard.down("w");
  await page.waitForFunction((x) => window.game.player.x < x - 5, first.x);
  await page.keyboard.up("w");
  await page.keyboard.down("Space");
  await page.waitForFunction((y) => window.game.height > y + 4, first.y);
  await page.keyboard.up("Space");
  const high = await state(page);
  await page.keyboard.down("q");
  await page.waitForFunction((y) => window.game.height < y - 2, high.y);
  await page.keyboard.up("q");
  await page.mouse.move(650, 340);
  await page.mouse.down();
  await page.mouse.move(616, 358, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(() => window.game.speed === 0);
  const turned = await state(page);
  expect(turned.view - high.view).toBeGreaterThan(0.15);
  await page.screenshot({ path: info.outputPath("flight.jpg") });
  await change(page, false);
  expect(await stored(page)).toEqual(regular);
  expect(
    await page.evaluate(() =>
      performance.getEntriesByType("resource").some((r) => r.name.includes("/materials/")),
    ),
  ).toBe(false);
  await page.keyboard.press("v");
  await expect.poll(async () => (await state(page)).first).toBe(false);
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.game.flying);
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-quality", "mobile", {
    timeout: 20000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  expect((await state(page)).x).toBeCloseTo(regular!.state!.player.x);
  await page.locator("#pause").click();
  await page.locator("#lakeFlight").click();
  await ready(page, "mobile");
  expect(await state(page)).toEqual(first);
  await change(page, true);
  expect((await stored(page))?.state?.flightY).toBeCloseTo(first.y);
  expect(errors).toEqual([]);
});

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
  });
  test("284 · portrait and landscape, manual high and low, touch lift, look, glide and reload", async ({
    page,
  }, info) => {
    test.setTimeout(110000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(url);
    await ready(page, "mobile");
    const before = await state(page);
    await change(page, true, true);
    await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
      timeout: 20000,
    });
    await page.waitForFunction(() =>
      performance
        .getEntriesByType("resource")
        .some(
          (r) =>
            r.name.includes("/sunset-v1") &&
            performance.now() - (r as PerformanceResourceTiming).responseEnd > 1200,
        ),
    );
    await page.screenshot({ path: info.outputPath("portrait.jpg"), quality: 95 });
    const cdp = await page.context().newCDPSession(page);
    const point = async (selector: string, id: number) => {
      const b = (await page.locator(selector).boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
    };
    const stick = await point("#stick", 1),
      rise = await point("#rise", 2);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (typeof stick)[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await send("touchStart", [stick, rise]);
    await send("touchMove", [{ ...stick, y: stick.y - 41 }, rise]);
    await page.waitForFunction(() => window.game.height > 31 && window.game.player.x < -573);
    await send("touchEnd", []);
    await page.waitForFunction(() => window.game.speed === 0);
    await send("touchStart", [{ x: 260, y: 322, id: 4 }]);
    // Mobile look follows the swipe direction by default.
    await send("touchMove", [{ x: 320, y: 337, id: 4 }]);
    await send("touchEnd", []);
    const moved = await state(page);
    expect(moved.view - before.view).toBeGreaterThan(0.2);
    await page.setViewportSize({ width: 844, height: 390 });
    await send("touchStart", [await point("#sink", 5)]);
    await page.waitForFunction((y) => window.game.height < y - 2, moved.y);
    await send("touchEnd", []);
    await page.waitForFunction(() => window.game.speed === 0);
    await page.screenshot({ path: info.outputPath("landscape.jpg"), quality: 93 });
    await change(page, false, true);
    await page.reload();
    await ready(page, "mobile");
    expect((await state(page)).view).toBeCloseTo(moved.view);
    expect(await stored(page)).toBeNull();
    expect(errors).toEqual([]);
  });
});

test("284 · the link still starts in the air with tab storage denied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await seedLanyu(page);
  await page.goto(url);
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  const before = await stored(page);
  expect(await state(page)).toMatchObject({ x: -568, z: -232, first: true, time: 1 });
  await expect(page.locator("#saveStatus")).toContainText("存储不可用");
  await expect(page.locator("#save")).toBeDisabled();
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.player.x < -574);
  await page.keyboard.up("w");
  await page.locator("#pause").click();
  await page.locator("#qualityLow").click();
  await expect(page.locator("#menu")).toBeVisible();
  await expect(page.locator("#qualityStatus")).toHaveText("进度未保存，暂未切换");
  expect(await stored(page)).toEqual(before);
});

test("284 · a new visit replaces an older outing even when refreshed before moving", async ({
  page,
}) => {
  test.setTimeout(70000);
  await page.goto(url);
  await ready(page, "high");
  const first = await state(page);
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.game.player.x < -610);
  await page.keyboard.up("w");
  await page.locator("#pause").click();
  await page.locator("#save").click();
  await page.goto(url + "&visit=2");
  await ready(page, "high");
  expect(await state(page)).toEqual(first);
  await page.reload();
  await ready(page, "high");
  expect(await state(page)).toEqual(first);
  expect(await stored(page)).toBeNull();
});
