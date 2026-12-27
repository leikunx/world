import { expect, test, type Locator, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const viewports = [
  { width: 320, height: 568 },
  { width: 360, height: 611 },
  { width: 375, height: 667 },
  { width: 390, height: 728 },
  { width: 412, height: 870 },
  { width: 430, height: 850 },
  { width: 768, height: 920 },
];
const narrow = viewports[0]!;
const safeArea = { top: 38, right: 24, bottom: 30, left: 18 };
const mapControls = ["#busOpen", "#slopeOpen", "#lingyun", "#law"];
const reviewPose = {
  player: { x: -465.58, z: -568.44, yaw: -148.71 },
  view: 6.799990661143988,
  pitch: -0.02,
};

test.use({
  viewport: { width: 390, height: 728 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
});

function playPose(page: Page) {
  return page.evaluate(() => {
    const { player, view, pitch } = window.game;
    return { player: { x: player.x, z: player.z, yaw: player.yaw }, view, pitch };
  });
}

async function ready(page: Page, tier: "mobile" | "high") {
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("#world")).toHaveAttribute("data-quality", tier);
}

async function openPause(page: Page) {
  await page.locator("#pause").tap();
  await expect(page.locator("#menu")).toBeVisible();
}

async function setTextScale(page: Page, scale: number) {
  await page.evaluate((factor) => {
    const root = document.documentElement;
    root.style.removeProperty("font-size");
    if (factor === 1) return;
    const size = parseFloat(getComputedStyle(root).fontSize);
    root.style.fontSize = `${size * factor}px`;
  }, scale);
}

async function checkLayout(page: Page) {
  const hint = page.locator("#qualityStatus");
  await expect(hint).toHaveText("切换时保存位置并刷新");
  const layout = await page.locator("#menu").evaluate((menu) => {
    const rect = (selector: string) => menu.querySelector(selector)!.getBoundingClientRect();
    const { left, top } = menu.getBoundingClientRect();
    const { clientWidth, clientHeight } = menu;
    const low = rect("#qualityLow");
    const high = rect("#qualityHigh");
    const status = rect("#qualityStatus");
    const bar = rect(".menuBar");
    const close = rect("#close");
    const title = rect("#menuTitle");
    const range = document.createRange();
    range.selectNodeContents(menu.querySelector("#qualityStatus")!);
    const lines = Array.from(range.getClientRects())
      .filter((line) => line.width > 0)
      .map((line) => line.top);
    return {
      scrollTop: menu.scrollTop,
      documentOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      menuOverflow: menu.scrollWidth - clientWidth,
      hintLines: new Set(lines).size,
      buttonsShareRow: Math.abs(low.top - high.top) <= 1 && low.right <= high.left,
      hintHasFullRow:
        status.top >= Math.max(low.bottom, high.bottom) &&
        Math.abs(status.left - low.left) <= 1 &&
        Math.abs(status.right - high.right) <= 1,
      closeAtRight:
        close.left >= title.right &&
        close.top >= bar.top &&
        close.bottom <= bar.bottom &&
        Math.abs(close.right - bar.right) <= 1,
      clippedActions: ["#resume", "#birdOpen", "#wardrobeOpen"].filter((selector) => {
        const action = rect(selector);
        return (
          action.width === 0 ||
          action.left < left ||
          action.right > left + clientWidth + 1 ||
          action.top < bar.bottom ||
          action.bottom > Math.min(innerHeight, top + clientHeight)
        );
      }),
    };
  });
  expect(layout).toMatchObject({
    scrollTop: 0,
    buttonsShareRow: true,
    hintHasFullRow: true,
    closeAtRight: true,
    clippedActions: [],
  });
  expect(layout.documentOverflow, "document horizontal overflow").toBeLessThanOrEqual(1);
  expect(layout.menuOverflow, "pause menu horizontal overflow").toBeLessThanOrEqual(1);
  expect(layout.hintLines).toBeGreaterThanOrEqual(1);
  expect(layout.hintLines).toBeLessThanOrEqual(2);
}

function touchTarget(locator: Locator) {
  return locator.evaluate((element) => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const hit = element.contains(document.elementFromPoint(x, y));
    return { left, top, right, bottom, width, height, x, y, hit };
  });
}

async function checkShortViewport(page: Page) {
  const menu = page.locator("#menu");
  const close = page.locator("#close");
  const cdp = await page.context().newCDPSession(page);
  try {
    await page.setViewportSize(narrow);
    await setTextScale(page, 1.5);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: safeArea });
    await page.setViewportSize({ width: narrow.width, height: narrow.height - 100 });
    await checkLayout(page);
    const initial = await touchTarget(close);
    for (const selector of mapControls) {
      const control = menu.locator(selector);
      await control.evaluate((element) => element.scrollIntoView({ block: "center" }));
      expect((await touchTarget(control)).hit, selector).toBe(true);
    }
    await page.locator("#busOpen").tap();
    await expect(page.locator("#busMap")).toBeVisible({ timeout: 20_000 });
    await page.locator("#busClose").tap();
    await expect(page.locator("#busMap")).toBeHidden();
    await menu.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    expect(await menu.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect((await touchTarget(menu.locator("#save"))).hit).toBe(true);

    const target = await touchTarget(close);
    expect(target.hit).toBe(true);
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.top).toBeGreaterThanOrEqual(safeArea.top);
    expect(target.right).toBeLessThanOrEqual(narrow.width - safeArea.right);
    expect(target.left).toBeGreaterThanOrEqual(safeArea.left);
    expect(target.bottom).toBeLessThanOrEqual(narrow.height - 100 - safeArea.bottom);
    expect(
      Math.abs(initial.top - target.top),
      "close stays in place while scrolling",
    ).toBeLessThanOrEqual(1);
    await page.touchscreen.tap(target.x, target.y);
    await expect(menu).toBeHidden();
  } finally {
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: {} });
    await cdp.detach();
    await setTextScale(page, 1);
    await page.setViewportSize(narrow);
  }
}

async function walkWithStick(page: Page) {
  const stick = page.locator("#stick");
  await expect(stick).toBeVisible();
  const bounds = (await stick.boundingBox())!;
  const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, y: point.y - bounds.width * 0.42 }],
    });
    await page.waitForFunction(
      ({ x, z }) => {
        const p = window.game.player;
        return Math.hypot(p.x - x, p.z - z) > 0.5;
      },
      reviewPose.player,
      { timeout: 10_000 },
    );
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

test("the mobile pause menu reflows and preserves the walk through graphics reloads", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await seedSave(page, { ...new Game().snapshot(), ...reviewPose });
  await page.goto("/?prefetch=0");
  await ready(page, "mobile");
  expect(await playPose(page)).toEqual(reviewPose);

  await walkWithStick(page);
  await openPause(page);
  const settled = await playPose(page);
  const beforeSave = await stored(page);
  await page.locator("#save").tap();
  await expect(page.locator("#saveStatus")).toContainText("进度已保存到本机");
  const manual = await stored(page);
  expect(manual!.revision).toBeGreaterThan(beforeSave!.revision);
  expect(manual!.state).toMatchObject(settled);
  await page.locator("#resume").tap();

  for (const tier of ["mobile", "high"] as const) {
    await openPause(page);
    await expect(page.locator("#qualityLow")).toHaveAttribute(
      "aria-pressed",
      String(tier === "mobile"),
    );
    await expect(page.locator("#qualityHigh")).toHaveAttribute(
      "aria-pressed",
      String(tier === "high"),
    );
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      for (const scale of [1, 1.5]) {
        await setTextScale(page, scale);
        await test.step(`${tier}, ${viewport.width}×${viewport.height}, ${scale * 100}% text`, () =>
          checkLayout(page));
      }
    }
    await test.step(`${tier}, shortened viewport with safe-area insets`, () =>
      checkShortViewport(page));

    await openPause(page);
    const beforeReload = await stored(page);
    const next = tier === "mobile" ? "high" : "mobile";
    await Promise.all([
      page.waitForEvent("load"),
      page.locator(next === "high" ? "#qualityHigh" : "#qualityLow").tap(),
    ]);
    await ready(page, next);
    expect(await playPose(page)).toEqual(settled);
    const afterReload = await stored(page);
    expect(afterReload!.revision).toBeGreaterThan(beforeReload!.revision);
    expect(afterReload!.state).toMatchObject(settled);
  }
});
