import { expect, test, type Page } from "@playwright/test";

const stops = [
  {
    key: "b382375",
    name: "鲁迅纪念馆",
    building: "集美一",
    angle: 11,
    entrance: { x: -927.56, z: -219.45 },
    outside: { x: -928.43, z: -225.19 },
  },
  {
    key: "b382373",
    name: "百年校史馆",
    building: "群贤一",
    angle: 9,
    entrance: { x: -978.39, z: -242.28 },
    outside: { x: -988.52, z: -225.97 },
  },
];

function pose(page: Page) {
  return page.evaluate(() => {
    const { player, view, pitch, daylight, relocations } = window.game;
    return { player, view, pitch, daylight, relocations };
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? "touch museum entrances" : "desktop museum entrances", () => {
    test.use({
      extraHTTPHeaders: { DNT: "1" },
      viewport: touch ? { width: 375, height: 812 } : { width: 1360, height: 800 },
      isMobile: touch,
      hasTouch: touch,
    });

    test("open each exterior guide from the door and resume in place", async ({ page }) => {
      test.setTimeout(90000);
      await page.goto("/");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      const hud = page.locator("#hud");
      const target = page.locator("#target");
      const viewfinder = page.locator("#viewfinder");
      const menu = page.locator("#menu");
      await expect(hud).toBeVisible();
      const walkUrl = page.url();
      for (const { key, name, building, angle, entrance, outside } of stops) {
        const landed = await page.evaluate((point) => {
          const game = window.game;
          game.daylight = 3;
          return game.walkTo(point, -0.32, -0.09);
        }, entrance);
        expect(landed).toBe(true);
        await expect(target).toHaveAttribute("data-route", "museum");
        await expect(target).toHaveAttribute("data-site", key);
        await expect(target).toBeEnabled();
        await expect(target).toContainText(/外观|室外/);
        await expect(target).not.toHaveAttribute("aria-pressed");
        const before = await pose(page);
        expect(before.player.x).toBeCloseTo(entrance.x, 2);
        expect(before.player.z).toBeCloseTo(entrance.z, 2);

        if (touch) await target.tap();
        else await page.keyboard.press("g");
        await expect(viewfinder).toBeVisible();
        await expect(menu).toBeHidden();
        await expect(hud).toBeHidden();
        await expect(page.locator("#placeStudy")).toHaveValue("scene-museums");
        await expect(page.locator("#sceneName")).toHaveText(name);
        await expect(page.locator("#sceneBuilding")).toContainText(building);
        await expect(page.locator("#sceneIndex")).toContainText("室外导览");
        await expect(page.locator("#caption")).toContainText(angle + " / 12");
        await expect(page.locator("#lightStudy")).toHaveJSProperty(
          "selectedIndex",
          before.daylight,
        );

        if (touch) await page.locator("#endView").tap();
        else await page.keyboard.press("Escape");
        await expect(viewfinder).toBeHidden();
        await expect(menu).toBeHidden();
        await expect(hud).toBeVisible();
        await expect(target).toHaveAttribute("data-site", key);
        expect(page.url()).toBe(walkUrl);
        expect(await pose(page)).toEqual(before);

        // The button still carries the old approach until the next HUD frame.
        const outsidePlayer = await target.evaluate((button, point) => {
          const game = window.game;
          game.walkTo(point, 0);
          (button as HTMLButtonElement).click();
          return game.player;
        }, outside);
        expect(outsidePlayer.x).toBeCloseTo(outside.x, 2);
        expect(outsidePlayer.z).toBeCloseTo(outside.z, 2);
        await expect(target).not.toHaveAttribute("data-route", "museum");
        await expect(viewfinder).toBeHidden();
      }
    });
  });
}
