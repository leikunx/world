import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const trailhead = { x: -849, z: -925.5 };
const priorVisited = [0, 1, 2, 3, 9];
const priorMark = "stop-3";

async function startAt(page: Page, player: { x: number; z: number; yaw: number }, pitch: number) {
  await seedSave(page, {
    ...new Game().snapshot(),
    player,
    view: player.yaw,
    pitch,
    visited: priorVisited,
  });
  await page.addInitScript((site) => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    if (localStorage.getItem("siming.passport.v1") === null)
      localStorage.setItem(
        "siming.passport.v1",
        JSON.stringify({ marks: [{ site, at: 1798100000000, together: false }] }),
      );
  }, priorMark);
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 35000,
  });
  await expect(page.locator("#count")).toHaveText("5 / 20");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
}

async function existingProgress(page: Page) {
  await expect(page.locator("#count")).toHaveText("5 / 20");
  await expect(page.locator("#stampNow")).toBeHidden();
  const marks = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (saved.marks ?? []).map(({ site }: { site: string }) => site);
  });
  expect(marks).toEqual([priorMark]);
  await expect.poll(async () => (await stored(page))?.state?.visited).toEqual(priorVisited);
}

test.describe("desktop Wulao route", () => {
  test.use({ viewport: { width: 1360, height: 800 } });

  test("Wulao search leads to the trailhead and the completed climb gives a return direction", async ({
    page,
  }, info) => {
    test.setTimeout(115000);
    await startAt(page, { x: -849, z: -912, yaw: 0 }, 0);
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    const search = page.getByRole("searchbox", { name: "搜索校园地点" });
    const results = page.locator("#birdList button");
    await search.fill("五老峰后门");
    await expect(results.first()).toContainText("后门待核");
    await expect(results.filter({ hasText: "五老峰山道入口" })).toHaveCount(0);
    await search.fill("五老");
    await expect(results.first()).toHaveAttribute("data-key", "wulao-trailhead");
    await results.first().click();
    await expect(page.locator("#birdName")).toHaveText("五老峰山道入口");
    await expect(page.locator("#birdAlias")).toContainText("南侧石阶起点");
    await page.locator("#birdPoint").click();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
    await page.keyboard.press("g");
    await expect(target).toHaveAttribute("aria-pressed", "true");
    const face = page.getByRole("button", { name: "面向五老峰山道入口", exact: true });
    await page.keyboard.down("w");
    try {
      await expect(face).toBeVisible({ timeout: 18000 });
    } finally {
      await page.keyboard.up("w");
    }
    const approach = await page.evaluate(() => ({
      ...window.game.player,
      height: window.game.height,
    }));
    expect(Math.hypot(approach.x - trailhead.x, approach.z - trailhead.z)).toBeLessThan(2);
    const location = page.locator("#location");
    const hint = page.locator("#destination");
    await expect(location).toHaveText("五老峰山道入口");
    await expect(hint).toContainText("沿石阶上行");
    await face.click();
    await page.screenshot({ path: info.outputPath("wulao-trailhead-desktop.png"), scale: "css" });
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(() => window.game.player.z < -952, undefined, { timeout: 19000 });
      await expect(location).toHaveText("五老峰山道");
      await expect(hint).toContainText("沿石阶上行");
      await page.waitForFunction(() => window.game.player.z < -991, undefined, { timeout: 23000 });
    } finally {
      await page.keyboard.up("w");
    }
    await expect(location).toHaveText("五老峰 · 石阶尽头");
    await expect(hint).toContainText("当前石阶在此结束");
    await expect(hint).toContainText("沿原阶下行返回");
    await expect(page.locator("#english")).toContainText("南普陀寺");
    const height = await page.evaluate(() => window.game.height);
    expect(height - approach.height).toBeGreaterThan(18);
    await page.screenshot({ path: info.outputPath("wulao-stair-end-desktop.png"), scale: "css" });
    await existingProgress(page);
  });
});

test.describe("narrow Wulao touch route", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 870 } });

  test("a saved Wulao staircase pose restores and descends in first person by touch", async ({
    page,
  }, info) => {
    test.setTimeout(100000);
    const pose = { x: -849.05, z: -970.1, yaw: Math.PI };
    await startAt(page, pose, 0.27);
    const location = page.locator("#location");
    const hint = page.locator("#destination");
    const perspective = page.locator("#perspective");
    await expect(location).toHaveText("五老峰山道");
    await expect(hint).toContainText("沿石阶下行");
    await expect(perspective).toContainText("第一人称");
    await perspective.tap();
    await expect(perspective).toContainText("第三人称");
    await expect.poll(async () => (await stored(page))?.state?.roomView).toBe(true);
    await page.reload();
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 35000,
    });
    await expect(location).toHaveText("五老峰山道");
    await expect(perspective).toContainText("第三人称");
    const restored = await page.evaluate(() => ({
      ...window.game.player,
      height: window.game.height,
      view: window.game.view,
      pitch: window.game.pitch,
    }));
    expect(Math.hypot(restored.x - pose.x, restored.z - pose.z)).toBeLessThan(0.5);
    expect(Math.cos(restored.view - pose.yaw)).toBeGreaterThan(0.999);
    expect(restored.pitch).toBeCloseTo(0.27, 1);
    expect(restored.height).toBeGreaterThan(39);
    await page.screenshot({ path: info.outputPath("wulao-downhill-04-B-touch.png"), scale: "css" });
    await info.attach("wulao-downhill-pose", {
      body: JSON.stringify(restored),
      contentType: "application/json",
    });

    const stick = (await page.locator("#stick").boundingBox())!;
    const center = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
    const session = await page.context().newCDPSession(page);
    try {
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [center] });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: center.x, y: center.y - 52 }],
      });
      await page.waitForFunction(() => window.game.player.z > -947, undefined, { timeout: 22000 });
      expect(await page.evaluate(() => window.game.height)).toBeLessThan(restored.height - 6);
      await page.waitForFunction(() => window.game.player.z > -926, undefined, { timeout: 18000 });
    } finally {
      try {
        await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      } finally {
        await session.detach();
      }
    }
    await page.waitForFunction(() => window.game.speed === 0);
    await expect(location).toHaveText("五老峰山道入口");
    await expect(hint).toContainText("沿南侧来路下山");
    const bottom = await page.evaluate(() => ({
      ...window.game.player,
      height: window.game.height,
    }));
    expect(Math.abs(bottom.x - pose.x)).toBeLessThan(1);
    expect(bottom.height).toBeLessThan(restored.height - 12);
    await page.screenshot({ path: info.outputPath("wulao-return-touch.png"), scale: "css" });
    await existingProgress(page);
  });
});

test("wooded slope keeps the numbered exterior and the unconfirmed gate distinct", async ({
  page,
}) => {
  await startAt(page, { x: -797.3, z: -947.2, yaw: 1.34 }, 0.025);
  await expect(page.locator("#location")).toContainText("01206");
  await expect(page.locator("#destination")).toHaveText(/五老峰山道东侧.*01206.*仅外观/);
  await expect(page.locator("#stampNow")).toContainText("打卡 · 凌云建筑 · 01206");
  for (const [query, key] of [
    ["五老峰后门", "g-hill"],
    ["五老峰登山口", "wulao-trailhead"],
  ] as const) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await page.locator("#birdSearch").fill(query);
    const result = page.locator("#birdList button").first();
    await expect(result).toHaveAttribute("data-key", key);
    await result.click();
    await page.locator("#birdWalk").click();
    await expect(page.locator("#location")).toContainText(
      key === "g-hill" ? "山道闸门" : "五老峰山道入口",
    );
    await expect
      .poll(() =>
        page.evaluate(() =>
          JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks?.map(
            (m: { site: string }) => m.site,
          ),
        ),
      )
      .toEqual([priorMark]);
  }
});
