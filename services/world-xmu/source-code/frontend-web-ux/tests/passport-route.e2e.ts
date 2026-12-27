import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.locator("#campusPanel");
const target = (page: Page) => page.locator("#target");
const ticket = (page: Page, name: string) =>
  panel(page).locator(".cp-ticket").filter({ hasText: name });
const openTrails = async (page: Page) => {
  await page.locator("#passportOpen").click();
  await button(page, "路线").click();
};
const stampSites = (page: Page) =>
  page.evaluate(() => {
    const marks: { site: string }[] =
      JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [];
    return marks.map((mark) => mark.site);
  });

const start = async (page: Page) => {
  await page.goto("/?prefetch=0");
  await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
  await expect(page.locator("#stampNow")).toContainText("大南校门");
};

test("the passport loads walking on demand and discards requests after back or close", async ({
  page,
}) => {
  test.setTimeout(65000);
  const module = "/src/pages/home/campus-index.ts";
  const requested: string[] = [];
  page.on("request", (request) => {
    if (/\/(campus-index|walking-route)\.ts(?:\?|$)/.test(request.url()))
      requested.push(new URL(request.url()).pathname);
  });
  await start(page);
  let unblock!: () => void;
  const pending = new Promise<void>((done) => (unblock = done));
  await page.route("**" + module, async (route) => {
    await pending;
    await route.continue();
  });
  const songen = ticket(page, "颂恩楼（嘉庚三）");
  const walk = button(page, "步行导航");
  const teleport = button(page, "传送并打卡");
  const before = await page.evaluate(() => window.game.snapshot());
  try {
    await page.locator("#passportOpen").click();
    await page.getByLabel("搜索打卡点").fill("颂恩楼（嘉庚三）");
    await songen.click();
    await expect(walk).toHaveCount(0);
    await expect(teleport).toHaveClass("primary");
    await button(page, "路线").click();
    await songen.click();
    await expect(walk).toHaveClass("primary");
    await expect(teleport).toBeVisible();
    await expect(teleport).not.toHaveClass("primary");
    expect(requested).toEqual([]);

    await Promise.all([page.waitForRequest("**" + module), walk.click()]);
    await expect(walk).toBeDisabled();
    await expect(teleport).toBeDisabled();
    await button(page, "‹ 返回").click();
    await expect(panel(page)).toHaveAttribute("data-section", "trails");
    await songen.click();
    await walk.click();
    await expect(walk).toBeDisabled();
    await button(page, "关闭厦园同行").click();
    await expect(panel(page)).toBeHidden();
  } finally {
    unblock();
  }
  await page.evaluate(async (module) => {
    await import(module);
  }, module);
  expect(requested).toEqual([module]);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  await expect(target(page)).not.toContainText("颂恩楼");

  await openTrails(page);
  await songen.click();
  await walk.click();
  await expect(panel(page)).toBeHidden();
  await expect(target(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target(page)).toContainText("颂恩楼");
  expect(requested).toContain("/src/pages/home/walking-route.ts");
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
  expect(await stampSites(page)).toEqual([]);
});

test("walking from the passport leaves the next stop at 建南大会堂 after 颂恩楼", async ({
  page,
}) => {
  test.setTimeout(150000);
  await start(page);
  await openTrails(page);
  await ticket(page, "颂恩楼（嘉庚三）").click();
  await button(page, "步行导航").click();
  await expect(target(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target(page)).toContainText("颂恩楼");
  const car = await page.evaluate(() => window.game.snapshot().car);
  await page.keyboard.press("g");
  await expect(target(page)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(target(page)).toContainText("下一站 · 建南大会堂", { timeout: 105000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await expect.poll(() => page.evaluate(() => window.game.speed)).toBe(0);
  const arrival = await page.evaluate(() => window.game.snapshot());
  expect(Math.hypot(arrival.player.x + 711, arrival.player.z + 316)).toBeLessThan(4);
  expect(arrival.car).toEqual(car);
  expect(await stampSites(page)).toEqual([]);
  await page.locator("#center").click();
  await expect
    .poll(() => page.evaluate(() => Math.cos(window.game.view + 1.14)))
    .toBeGreaterThan(0.99);
  await expect(target(page)).toContainText("下一站 · 建南大会堂");
  await target(page).click();
  await expect(target(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target(page)).toContainText("建南大会堂");
  expect(await page.evaluate(() => window.game.snapshot().player)).toMatchObject({
    x: arrival.player.x,
    z: arrival.player.z,
  });
});

test.describe("touch passport", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });

  test("route actions preserve manual stamping, teleport and destinations outside the campus index", async ({
    page,
  }) => {
    test.setTimeout(70000);
    await start(page);
    await openTrails(page);
    await ticket(page, "群贤楼群").tap();
    await button(page, "步行导航").tap();
    await expect(target(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });
    await expect(target(page)).toContainText("群贤楼群");
    await page.locator("#pause").tap();
    await button(page, "取消导航").tap();
    await expect(target(page)).toHaveAttribute("data-route", "");

    await openTrails(page);
    await ticket(page, "大南校门").tap();
    await button(page, "点击打卡").tap();
    await expect.poll(() => stampSites(page)).toEqual(["b392865"]);
    await expect(button(page, "步行导航")).toBeVisible();
    await button(page, "‹ 返回").tap();
    await ticket(page, "建南大会堂").tap();
    await button(page, "传送并打卡").tap();
    await expect(panel(page)).toBeHidden({ timeout: 20000 });
    await expect.poll(() => stampSites(page)).toEqual(["b392865", "b382408"]);
  });
});

test("reconnecting during a passport walk keeps the pending action on the same stop", async ({
  page,
  context,
}) => {
  test.setTimeout(65000);
  await start(page);
  await openTrails(page);
  await ticket(page, "颂恩楼（嘉庚三）").click();
  const module = "**/src/pages/home/campus-index.ts";
  let resume!: () => void;
  const blocked = new Promise<void>((r) => (resume = r));
  await page.route(module, async (route) => {
    await blocked;
    await route.continue();
  });
  const pending = page.waitForRequest(module);
  const walk = button(page, "步行导航");
  await walk.click();
  await pending;
  try {
    await context.setOffline(true);
    await expect(page.locator("#onlineOpen.connected")).toHaveCount(0);
    await context.setOffline(false);
    await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 18000 });
    await expect(walk).toBeDisabled();
    await expect(button(page, "传送并打卡")).toBeDisabled();
  } finally {
    await context.setOffline(false);
    resume();
  }
  await expect(panel(page)).toBeHidden();
  await expect(target(page)).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target(page)).toContainText("颂恩楼");
  expect(await stampSites(page)).toEqual([]);
});
