import { expect, test } from "@playwright/test";
import { saveKey } from "./browser-save";

for (const touch of [false, true]) {
  test(
    "switch the gallery floor, persist the level and leave it again with " +
      (touch ? "touch" : "keyboard"),
    async ({ browser, baseURL }) => {
      test.setTimeout(60000);
      const page = await browser.newPage({
        baseURL,
        viewport: touch ? { width: 375, height: 812 } : { width: 1360, height: 820 },
        hasTouch: touch,
        isMobile: touch,
      });
      try {
        const ready = () =>
          expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
        const pose = async () =>
          JSON.parse((await page.locator("#scene").getAttribute("data-pose")) ?? "[]").slice(0, 3);
        const control = page.locator('[data-action="gallery"]');
        const change = async () => {
          if (touch) await control.tap();
          else await page.keyboard.press("e");
        };
        await page.goto("/?place=arcade&inspect&prefetch=0&quality=" + (touch ? "mobile" : "high"));
        await ready();
        await expect(control).toHaveText("到二层连廊");
        await expect(control).toBeVisible();
        await expect.poll(pose).toEqual([33.91, 0, -9.01]);
        await change();
        await expect(control).toHaveText("回地面拱道");
        await expect(page.locator("#location")).toHaveText("二层连廊");
        const upper = await pose();
        expect(upper[1]).toBeCloseTo(4.096);
        expect(upper[0]).toBe(33.91);
        expect(upper[2]).toBe(-9.01);
        const saved = () =>
          page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").y, saveKey);
        await expect.poll(saved).toBe(upper[1]);
        await page.goto("/?inspect&prefetch=0");
        await ready();
        await expect.poll(pose).toEqual(upper);
        if (touch) await page.setViewportSize({ width: 812, height: 375 });
        await change();
        await expect.poll(pose).toEqual([33.91, 0, -9.01]);
        await expect.poll(saved).toBe(0);
      } finally {
        await page.close();
      }
    },
  );
}
