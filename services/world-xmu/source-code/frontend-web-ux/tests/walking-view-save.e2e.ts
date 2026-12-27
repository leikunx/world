import { expect, test } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { along, schools } from "../src/pages/home/public-places";
import { seedSave, stored } from "./local-progress";

test("庄汉水楼 203 restores the first-person walking camera after reload", async ({ page }) => {
  test.setTimeout(65000);
  const school = schools.find((s) => s.key === "b382462")!;
  const aisle = 2 + (school.width / 2 - 2.22) / 4;
  const [x, z] = along(school, aisle, -6.3);
  const yaw = -school.yaw + 0.28;
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    walkLevel: 2,
    view: yaw,
    pitch: -0.1,
    visited: [0, 2, 11, 18],
  });

  await page.goto("/?quality=high");
  const room = page.locator("#english");
  const camera = page.locator("#perspective");
  await expect(room).toContainText("2 楼 · 203 教室", { timeout: 35000 });
  await expect(camera).toContainText("第一人称");
  await camera.click();
  await expect(camera).toContainText("第三人称");
  const before = await page.evaluate(() => window.game.snapshot());
  expect(before.roomView).toBe(true);

  await page.reload();
  await expect(room).toContainText("2 楼 · 203 教室", { timeout: 35000 });
  await expect(camera).toContainText("第三人称");
  await page.waitForFunction(() => window.game.closeCamera);
  expect((await stored(page))?.state).toEqual(before);
  expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
});
