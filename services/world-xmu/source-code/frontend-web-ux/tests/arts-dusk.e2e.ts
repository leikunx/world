import { expect, test } from "@playwright/test";

test("画室外向东南看余晖，从照片回到大平台还能继续切换时段", async ({ page }, info) => {
  test.setTimeout(65_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.text().includes("THREE.WebGLProgram: Shader Error")) errors.push(m.text());
  });
  await page.goto("/?college=art&angle=36&quality=high");
  const sky = page.locator("#lightStudy");
  await expect(sky).toHaveValue("余晖", { timeout: 30000 });
  await expect(page.locator("#world")).toHaveAttribute("data-materials", "ready", {
    timeout: 30000,
  });
  await page.screenshot({ path: info.outputPath("east.jpg") });
  await page.locator("#artsPicker").selectOption("21");
  await expect(sky).toHaveValue("日落");
  await sky.selectOption("余晖");
  await page.screenshot({ path: info.outputPath("upper.jpg") });
  await page.locator("#artsPicker").selectOption("35");
  await expect(sky).toHaveValue("余晖");
  await page.locator("#visitSite").click();
  await page.locator("#mapButton").click();
  await expect(page.locator("#hour")).toContainText("余晖");
  expect(await page.evaluate(() => window.game.snapshot())).toMatchObject({
    daylight: 1,
    afterglow: true,
    walkLevel: 7,
  });
  await page.locator("#hour").click();
  await expect(page.locator("#hour")).toContainText("晴天");
  expect(await page.evaluate(() => window.game.snapshot().afterglow)).toBeUndefined();
  expect(errors).toEqual([]);
});
