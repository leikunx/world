import { expect, test, type Locator, type Page } from "@playwright/test";
import { stops } from "../../backend-service/landmarks";
import { sites } from "../../backend-service/social-sites";
import { passportCollection } from "../src/pages/home/numbered-building-presentation";
import { stored } from "./local-progress";

const mainTotal = passportCollection(sites, new Set()).main.length;

async function walkGate(page: Page, touch: boolean, enter: boolean) {
  const arrived = () =>
    page.waitForFunction(
      (enter) =>
        enter ? window.game.landmarkDistance(0) < 10 : window.game.landmarkDistance(0) > 14,
      enter,
    );
  if (!touch) {
    const key = enter ? "w" : "s";
    await page.keyboard.down(key);
    try {
      await arrived();
    } finally {
      await page.keyboard.up(key);
    }
    return;
  }
  const cdp = await page.context().newCDPSession(page);
  const stick = (await page.locator("#stick").boundingBox())!;
  const point = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, y: point.y + (enter ? -50 : 50) }],
    });
    await arrived();
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }
}

for (const touch of [false, true]) {
  test.describe(touch ? "touchscreen" : "keyboard", () => {
    test.use(
      touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {},
    );
    for (const stampFirst of [true, false]) {
      test(
        stampFirst ? "stamp outside before exploring" : "explore before collecting a stamp",
        async ({ page }) => {
          test.setTimeout(50_000);
          await page.addInitScript(() => {
            localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
          });
          const activate = (locator: Locator) => (touch ? locator.tap() : locator.click());
          const count = page.locator("#count");
          const notice = page.locator("#notice");
          const stamp = page.locator("#stampNow");
          const success = page.locator("#stampSuccess");
          const passport = async (collected: number) => {
            await activate(page.getByRole("button", { name: "打卡护照", exact: true }));
            const progress = page.getByRole("progressbar", { name: "收集进度" });
            await expect(progress).toHaveJSProperty("max", mainTotal);
            await expect(progress).toHaveJSProperty("value", collected);
            await activate(page.getByRole("button", { name: "关闭厦园同行", exact: true }));
          };
          const collect = async () => {
            await expect(stamp).toHaveAccessibleName("打卡 · 大南校门");
            await activate(stamp);
            await expect(success).toBeVisible();
            await expect(success).toBeInViewport({ ratio: 1 });
            await expect(success).toContainText("你已成功打卡大南校门 · 仅本机");
            await expect(success).toContainText(`护照收集 1/${mainTotal}`);
          };

          await page.goto("/?prefetch=0&quality=balanced");
          await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 20_000 });
          await expect(page.locator("#english")).toBeVisible();
          await expect(page.locator("#english")).toContainText(/高度 \d+ m/);
          await expect(count).toHaveText(`0 / ${stops.length}`);
          if (stampFirst) {
            await collect();
            await expect(success).toContainText("走进门洞可点亮探索地标");
            await expect(count).toHaveText(`0 / ${stops.length}`);
          }

          await walkGate(page, touch, true);
          await expect(notice).toBeVisible();
          await expect(notice).toBeInViewport({ ratio: 1 });
          await expect(notice).toHaveText(
            `探索 1/${stops.length} · 已点亮大南校门 · 附近可另行打卡收集护照印章`,
          );
          if (touch) {
            const dock = (await page.locator("#stampDock").boundingBox())!;
            const callout = (await notice.boundingBox())!;
            expect(callout.y).toBeGreaterThan(dock.y + dock.height);
          }
          await expect(count).toHaveText(`1 / ${stops.length}`);
          if (!stampFirst) {
            await passport(0);
            await collect();
            await expect(success).not.toContainText("可点亮");
          }
          await expect(stamp).toHaveText(/已打卡 · 大南校门/);
          await passport(1);

          await expect(notice).toBeHidden({ timeout: 7_000 });
          await expect(success).toBeHidden({ timeout: 7_000 });
          await walkGate(page, touch, false);
          await walkGate(page, touch, true);
          await expect(count).toHaveText(`1 / ${stops.length}`);
          await expect(notice).toBeHidden();
          await expect(success).toBeHidden();
          await expect.poll(async () => (await stored(page))?.state?.visited).toEqual([0]);

          await page.reload();
          await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 20_000 });
          await expect(count).toHaveText(`1 / ${stops.length}`);
          await expect(stamp).toHaveText(/已打卡 · 大南校门/);
          await expect(notice).toBeHidden();
          await expect(success).toBeHidden();
          await passport(1);
        },
      );
    }
  });
}
