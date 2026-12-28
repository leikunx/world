import { expect, test, type Page } from "@playwright/test";
import { collegeThresholdVisit } from "../src/pages/home/college-thresholds";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

async function turnThroughToast(page: Page, point: { x: number; y: number }) {
  const before = await page.evaluate(() => window.game.view);
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: point.x + 44, y: point.y }],
    });
  } finally {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  }
  await expect
    .poll(() => page.evaluate((yaw) => Math.abs(window.game.view - yaw), before))
    .toBeGreaterThan(0.2);
}

const news = collegeThresholdVisit("b382442")!;
const [newsX, newsZ] = news.walk;
const newsYaw = Math.atan2(news.look[0] - newsX, newsZ - news.look[1]);

for (const { place, x, z, yaw, pitch, width, height, touch } of [
  {
    place: "新闻楼",
    x: newsX,
    z: newsZ,
    yaw: newsYaw,
    pitch: news.pitch,
    width: 960,
    height: 568,
    touch: false,
  },
  {
    place: "芙蓉湖",
    x: -626.9,
    z: -270.4,
    yaw: 2.943543,
    pitch: 0.025,
    width: 390,
    height: 844,
    touch: true,
  },
]) {
  test.describe(place, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test("14 · 打卡成功提示留在护照下方，画面仍可环顾", async ({ page }, info) => {
      test.setTimeout(65_000);
      const game = new Game();
      game.player = { x, z, yaw };
      game.view = yaw;
      game.pitch = pitch;
      await seedSave(page, game.snapshot());
      await page.addInitScript(() => {
        localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
      });
      await page.goto("/?prefetch=0&quality=balanced");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45_000,
      });
      await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 20_000 });
      const stamp = page.locator("#stampNow");
      await expect(stamp).toHaveAccessibleName("打卡 · " + place);
      if (touch) await stamp.tap();
      else await stamp.click();

      const toast = page.locator("#stampSuccess");
      await expect(toast).toHaveRole("status");
      await expect(toast).toContainText("你已成功打卡" + place + " · 仅本机");
      await expect(toast).toContainText(/护照收集 1\/\d+/);
      await expect(toast).toBeInViewport({ ratio: 1 });
      await expect(toast).toHaveCSS("pointer-events", "none");
      const dock = (await page.locator("#stampDock").boundingBox())!;
      const bounds = (await toast.boundingBox())!;
      expect(bounds.x).toBeCloseTo(dock.x, 0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width * 0.4 + 1);
      expect(bounds.y).toBeGreaterThan(dock.y + dock.height);
      expect(await toast.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
      await expect(toast).toHaveCSS("opacity", "1");
      await page.screenshot({ path: info.outputPath("stamp-success.jpg"), quality: 88 });
      if (touch) {
        const stick = (await page.locator("#stick").boundingBox())!;
        expect(bounds.y + bounds.height).toBeLessThan(stick.y);
        await turnThroughToast(page, {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
        });
      }
      await expect(toast).toBeHidden({ timeout: 7_000 });
      await expect(stamp).toHaveAccessibleName("已打卡 · " + place);
    });
  });
}
