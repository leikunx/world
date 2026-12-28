import { expect, test } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1",
});

test("the sticky pause shortcut exposes the map and routes in both phone orientations", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const sizes = [
    { width: 390, height: 844, text: 100 },
    { width: 360, height: 800, text: 100 },
    { width: 320, height: 568, text: 100 },
    { width: 320, height: 568, text: 150 },
    { width: 844, height: 390, text: 100 },
  ];
  await page.goto("/?prefetch=0");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 30_000 });
  const originalUrl = page.url();
  const menu = page.locator("#menu");
  const jump = menu.getByRole("button", { name: "地图与路线" });
  const heading = menu.getByRole("heading", { name: "地图与路线" });
  const close = menu.getByRole("button", { name: "关闭" });
  await page.locator("#pause").tap();
  await expect(menu).toBeVisible();
  await expect(close).toBeFocused();
  for (const { width, height, text } of sizes) {
    await test.step(`${width}×${height}, ${text}% text`, async () => {
      await page.setViewportSize({ width, height });
      await menu.evaluate((element, scale) => {
        document.documentElement.style.fontSize = scale === 100 ? "" : "22.5px";
        element.scrollTop = 0;
      }, text);
      await expect(jump).toBeInViewport({ ratio: 1 });
      await expect(menu.locator("#resume")).toBeInViewport({ ratio: 1 });
      const before = await menu.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element.querySelector("#followView")!);
        const lines = Array.from(range.getClientRects())
          .filter(({ width }) => width > 0)
          .map(({ top }) => Math.round(top));
        return {
          scrollTop: element.scrollTop,
          overflow: element.scrollWidth - element.clientWidth,
          lines: new Set(lines).size,
        };
      });
      expect(before).toMatchObject({ scrollTop: 0, lines: 1 });
      expect(before.overflow).toBeLessThanOrEqual(1);

      await jump.tap();
      await expect(menu).toBeVisible();
      await expect(heading).toBeFocused();
      const after = await menu.evaluate((element) => {
        const bar = element.querySelector(".menuBar")!.getBoundingClientRect();
        const title = element.querySelector("#menuRoutesTitle")!.getBoundingClientRect();
        const atlas = element.querySelector("#atlas")!.getBoundingClientRect();
        const visibleBottom = Math.min(innerHeight, element.getBoundingClientRect().bottom);
        return {
          headingGap: title.top - bar.bottom,
          atlasHeight: Math.min(atlas.bottom, visibleBottom) - atlas.top,
        };
      });
      expect(after.headingGap).toBeGreaterThanOrEqual(0);
      expect(after.headingGap).toBeLessThan(14);
      expect(after.atlasHeight).toBeGreaterThan(80);
      expect(page.url()).toBe(originalUrl);

      await menu.evaluate((element) => {
        element.scrollTop = element.scrollHeight;
      });
      await expect(jump).toBeInViewport({ ratio: 1 });
      await jump.press("Enter");
      await expect(heading).toBeFocused();
    });
  }
  await close.tap();
  await expect(menu).toBeHidden();
});
