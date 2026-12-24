import { expect, test, type Page, type Route } from "@playwright/test";
import { seedLanyu, seedSave, stored } from "./local-progress";
import { spawn } from "../src/pages/home/geography";

const electric = /\/(?:vehicle\.ts|electric-coupe-[\w-]+\.js)(?:\?.*)?$/;
const gt3 = /\/gt3(?:\.ts|-[\w-]+\.js)(?:\?.*)?$/;

async function openGate(page: Page) {
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3", { timeout: 15000 });
  await expect(page.locator("#changeCar")).toBeVisible();
  await expect(page.locator("#carName")).toHaveText("保时捷 911 GT3");
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("the gate defaults to the 911, remembers an explicit switch and restores the same parking spot", async ({
  page,
}) => {
  const models: string[] = [];
  page.on("request", (r) => {
    if (gt3.test(r.url())) models.push("gt3");
    if (electric.test(r.url())) models.push("electric");
  });
  await openGate(page);
  const world = page.locator("#world");
  const choice = page.locator("#changeCar");
  expect(models).toEqual(["gt3"]);
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await expect(choice).toBeHidden();
  await page.keyboard.press("x");
  await page.keyboard.press("e");
  await expect(choice).toBeVisible();
  expect(models).toEqual(["gt3"]);
  await page.keyboard.down("x");
  await expect(world).toHaveAttribute("data-car-model", "electric");
  await page.keyboard.down("x");
  await page.keyboard.up("x");
  await expect(page.locator("#carName")).toHaveText("红色电动跑车");
  await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("electric");
  expect((await stored(page))?.state?.car).toEqual(spawn.car);
  expect(models).toEqual(["gt3", "electric"]);
  models.length = 0;
  await page.reload();
  await expect(world).toHaveAttribute("data-car-model", "electric");
  expect(models).not.toContain("gt3");
  await choice.click();
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("gt3");
  await page.reload();
  await expect(world).toHaveAttribute("data-car-model", "gt3");
  expect((await stored(page))?.state?.car).toEqual(spawn.car);
});

test("both cars resume in the driver's seat with the same character and camera", async ({
  page,
}) => {
  await seedLanyu(page, 0);
  await openGate(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  for (const model of ["electric", "gt3"]) {
    await page.locator("#changeCar").click();
    await expect(world).toHaveAttribute("data-car-model", model);
    await page.keyboard.press("e");
    await expect(world).toHaveAttribute("data-travel", "car");
    await page.keyboard.press("v");
    await expect(page.locator("#perspective")).toContainText("跟车视角");
    await page.locator("#pause").click();
    await page.locator("#save").click();
    expect((await stored(page))?.state).toMatchObject({
      carModel: model,
      car: spawn.car,
      driving: true,
      hoodView: true,
    });
    await page.reload();
    await expect(world).toHaveAttribute("data-travel", "car", { timeout: 15000 });
    await expect(world).toHaveAttribute("data-car-model", model);
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await expect(world).toHaveAttribute("data-outfit", "海盐橙");
    expect(await page.evaluate(() => window.game.snapshot())).toMatchObject({
      carModel: model,
      car: spawn.car,
      hoodView: true,
    });
    await page.keyboard.press("e");
    await expect(page.locator("#changeCar")).toBeVisible();
  }
});

test("a late response cannot change the car under the driver", async ({ page }) => {
  let hold!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (hold = resolve));
  await page.route(electric, (route) => hold(route));
  await openGate(page);
  const button = page.locator("#changeCar");
  await button.click();
  await expect(button).toBeDisabled();
  const route = await pending;
  await page.keyboard.press("e");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  await route.continue();
  await expect(button).toBeEnabled();
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3");
  await page.keyboard.press("e");
  await button.click();
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
});

test("an interrupted model download leaves the original car drivable", async ({ page }) => {
  await page.route(electric, (r) => r.abort());
  await openGate(page);
  await page.locator("#changeCar").click();
  await expect(page.locator("#notice")).toContainText("已保留原车");
  await page.keyboard.press("e");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3");
});

test.describe("touchscreen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  test("legacy save and both cars work with taps at the gate", async ({ page }) => {
    await seedSave(page, {
      version: 1,
      ...spawn,
      driving: false,
      view: spawn.player.yaw,
      pitch: 0.025,
      visited: [0, 2],
    });
    await openGate(page);
    await page.locator("#changeCar").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
    await page.locator("#enter").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
    await page.locator("#enter").tap();
    await page.locator("#changeCar").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "gt3");
    expect(await page.evaluate(() => window.game.snapshot().visited)).toEqual([0, 2]);
  });
});

test("a distant save defers the car until the player returns to it", async ({ page }) => {
  await seedSave(page, {
    version: 1,
    car: spawn.car,
    carModel: "electric",
    player: { x: -277, z: 290, yaw: Math.PI },
    driving: false,
    view: Math.PI,
    pitch: 0.13,
    visited: [0],
  });
  let release!: (route: Route) => void;
  const pending = new Promise<Route>((resolve) => (release = resolve));
  await page.route(electric, (route) => release(route));
  const loads: string[] = [];
  page.on("request", (r) => {
    if (gt3.test(r.url()) || electric.test(r.url())) loads.push(r.url());
  });
  await page.goto("/");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
  await expect(page.locator("#changeCar")).toBeHidden();
  await page.keyboard.press("x");
  await page.keyboard.press("Escape");
  await expect(page.locator("#reset")).toBeVisible();
  expect(loads).toHaveLength(0);
  await page.locator("#reset").click();
  const route = await pending;
  await page.keyboard.press("e");
  await expect(page.locator("#notice")).toContainText("加载中");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await route.continue();
  await expect(world).toHaveAttribute("data-car-model", "electric");
  await page.keyboard.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  expect(loads).toHaveLength(1);
});
