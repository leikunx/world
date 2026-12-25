import { expect, test } from "@playwright/test";
import { saveKey } from "./browser-save";

for (const touch of [false, true])
  test(
    "night lighting loads on demand and persists until daylight returns with " +
      (touch ? "the touch controls" : "L"),
    async ({ browser, baseURL }) => {
      test.setTimeout(60000);
      const page = await browser.newPage({
        baseURL,
        hasTouch: touch,
        isMobile: touch,
        viewport: touch ? { width: 375, height: 812 } : { width: 1280, height: 780 },
      });
      const ready = () =>
        expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error" || /INVALID_OPERATION|shader error/i.test(m.text()))
          errors.push(m.text().slice(0, 300));
      });
      const resources = () =>
        page.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .map((e) => e as PerformanceResourceTiming)
            .filter((r) => /\/(night-lights|evening)-/.test(r.name))
            .map((r) => ({ url: r.name, bytes: r.transferSize })),
        );
      const saved = () =>
        page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), saveKey);
      const hour = page.locator("#hour");
      const action = async (night: boolean) => {
        if (!touch) return page.keyboard.press(night ? "l" : "t");
        await page.locator('[data-action="help"]').tap();
        await hour.selectOption(night ? "2" : "0");
        await page.locator('#help [data-action="dismiss"]').tap();
      };
      try {
        await page.goto("/?prefetch=0&inspect&place=south");
        await ready();
        expect(await resources()).toEqual([]);
        await action(true);
        await expect.poll(async () => (await saved()).night).toBe(true);
        const pose = await saved();
        await expect.poll(resources).toHaveLength(1);
        const initial = await resources();
        expect(initial[0]!.url).toContain("/night-lights-");
        expect(initial[0]!.bytes).toBeGreaterThan(0);
        await expect(hour).toHaveValue("2");
        // Keep the renderer active until the transition completes.
        await expect(page.locator("#scene")).toHaveAttribute("data-light", "2");
        await page.goto("/?prefetch=0&inspect");
        await ready();
        await expect(hour).toHaveValue("2");
        await expect(page.locator("#scene")).toHaveAttribute("data-light", "2");
        expect(await resources()).toEqual([{ url: initial[0]!.url, bytes: 0 }]);
        await action(false);
        await expect(hour).toHaveValue("0");
        await expect(page.locator("#scene")).toHaveAttribute("data-light", "0");
        const reset = await saved();
        expect(reset.dusk).toBe(false);
        expect(reset.night).toBeUndefined();
        expect([reset.x, reset.y, reset.z, reset.trail]).toEqual([
          pose.x,
          pose.y,
          pose.z,
          pose.trail,
        ]);
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    },
  );
