import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 870 } });

async function checkNoticeBounds(page: Page) {
  const layout = await page.evaluate(() => {
    const notice = document.getElementById("notice")!.getBoundingClientRect();
    const controls = ["stampDock", "onlineDock", "stick", "actions", "target"];
    return {
      top: notice.top,
      inside:
        notice.width > 0 &&
        notice.height > 0 &&
        notice.left >= 0 &&
        notice.right <= innerWidth &&
        notice.top >= 0 &&
        notice.bottom <= innerHeight,
      overlaps: controls.filter((id) => {
        const control = document.getElementById(id)!.getBoundingClientRect();
        return (
          control.width > 0 &&
          control.height > 0 &&
          notice.left < control.right &&
          notice.right > control.left &&
          notice.top < control.bottom &&
          notice.bottom > control.top
        );
      }),
    };
  });
  expect(layout.inside).toBe(true);
  expect(layout.overlaps).toEqual([]);
  return layout.top;
}

test("the Lingfeng 09 arrival stays clear of the passport dock and touch controls", async ({
  page,
}, info) => {
  test.setTimeout(65_000);
  // Reuse the recorded touch approach from the lane opposite the entrance.
  const player = { x: -468.67, z: -683.13, yaw: -1.1412 };
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 30_000 });
  await page.locator("#pause").tap();
  await page.locator("#birdOpen").tap();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill("凌峰09");
  await page.locator('#birdList button[data-key="b511349"]').tap();
  await page.locator("#birdPoint").tap();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
  await target.tap();
  await expect(target).toHaveAttribute("aria-pressed", "true");
  const cdp = await page.context().newCDPSession(page);
  const stick = (await page.locator("#stick").boundingBox())!;
  const point = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
  const notice = page.locator("#notice");
  try {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ ...point, y: point.y - stick.width * 0.42 }],
    });
    await expect(notice).toHaveText("已抵达 · 凌峰09", { timeout: 15_000 });
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
  }
  await expect(notice).toBeVisible();
  await expect(page.locator("#stampNow")).toHaveAccessibleName("打卡 · 凌峰09");
  await expect(page.locator("#destination")).toContainText("仅外观");
  expect(await checkNoticeBounds(page)).toBeGreaterThan(870 / 2);
  await page.screenshot({ path: info.outputPath("touch-09-arrival.png") });

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 667, height: 312 },
    { width: 320, height: 330 },
  ]) {
    await page.setViewportSize(viewport);
    await checkNoticeBounds(page);
  }
});
