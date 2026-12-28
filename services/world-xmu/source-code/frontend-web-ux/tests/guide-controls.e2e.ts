import { expect, test, type Page } from "@playwright/test";

function shot(page: Page) {
  return page.evaluate(() => {
    const place = document.querySelector<HTMLSelectElement>("#placeStudy")!;
    const light = document.querySelector<HTMLSelectElement>("#lightStudy")!;
    const zoom = document.querySelector<HTMLInputElement>("#photoZoom")!;
    const panel = document.getElementById("sceneGuide")!;
    const rectangle = (id: string) => document.getElementById(id)!.getBoundingClientRect().toJSON();
    return {
      place: place.value,
      angle: panel.dataset.angle,
      light: light.selectedIndex,
      zoom: zoom.value,
      panel: rectangle("sceneGuide"),
      tools: rectangle("photoTools"),
      lenses: rectangle("lenses"),
      bar: rectangle("viewfinder"),
    };
  });
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "desktop", () => {
    test.use({
      isMobile: mobile,
      hasTouch: mobile,
      viewport: mobile ? { width: 390, height: 777 } : { width: 1120, height: 662 },
    });

    test("院系导览收起界面并恢复原机位与控件", async ({ page }) => {
      test.setTimeout(65_000);
      await page.goto("/?college=sports2&angle=1&prefetch=0");
      const bar = page.locator("#viewfinder");
      const panel = page.locator("#sceneGuide");
      const hide = page.getByRole("button", { name: "隐藏界面", exact: true });
      const show = page.getByRole("button", { name: "显示界面", exact: true });
      const shutter = page.getByRole("button", { name: "保存照片", exact: true });
      const walk = page.getByRole("button", { name: "在此步行", exact: true });
      await expect(hide).toBeVisible({ timeout: 45_000 });
      await expect(hide).toHaveAttribute("aria-keyshortcuts", "H");
      await expect(panel).toHaveAttribute("data-angle", "0");
      await expect(walk).toBeVisible();
      if (!mobile) {
        await page.locator("#photoZoom").press("End");
        await expect(page.locator("#photoZoom")).toHaveValue("3");
        await hide.focus();
      }
      const before = await shot(page);

      if (mobile) await hide.tap();
      else await page.keyboard.press("h");
      await expect(bar).toHaveAttribute("data-controls-hidden", "");
      await expect(show).toBeVisible();
      await expect(show).toHaveAttribute("aria-expanded", "false");
      await expect(panel).toBeHidden();
      await expect(shutter).toBeHidden();
      await expect(walk).toBeHidden();
      expect(await shot(page)).toEqual(before);
      expect(
        await bar.evaluate((element) => {
          const { x, y, width, height } = element.getBoundingClientRect();
          return document.elementFromPoint(x + width / 2, y + height / 2)?.id;
        }),
      ).toBe("world");

      if (mobile) {
        const control = await show.boundingBox();
        expect(control?.height).toBeGreaterThanOrEqual(44);
        await show.tap();
      } else {
        await expect(show).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(hide).toBeFocused();
      }
      await expect(hide).toHaveAttribute("aria-expanded", "true");
      await expect(panel).toBeVisible();
      await expect(shutter).toBeVisible();
      await expect(walk).toBeVisible();
      expect(await shot(page)).toEqual(before);

      const next = page.getByRole("button", { name: "下一个视角", exact: true });
      if (mobile) await next.tap();
      else await page.keyboard.press("ArrowRight");
      await expect(panel).toHaveAttribute("data-angle", "1");
      const otherScene = page.getByRole("button", { name: "下一处场景", exact: true });
      if (mobile) await otherScene.tap();
      else await otherScene.click();
      await expect(page.locator("#placeStudy")).toHaveValue("college-dewang");
      await expect(panel).toHaveAttribute("data-angle", "0");

      if (mobile) {
        await page.getByRole("button", { name: "返回游戏", exact: true }).tap();
      } else {
        await hide.click();
        await expect(show).toBeVisible();
        await page.keyboard.press("Escape");
      }
      await expect(bar).toBeHidden();
      await expect(bar).not.toHaveAttribute("data-controls-hidden", "");
      await expect(page.locator("#hud")).toBeVisible();
    });
  });
}
