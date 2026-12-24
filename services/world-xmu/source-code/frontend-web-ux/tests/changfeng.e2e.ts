import { expect, test, type Page } from "@playwright/test";
import { seedLanyu, stored } from "./local-progress";

async function start(page: Page) {
  const models: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/^\/assets\/(hero|egret|changfeng)\.glb$/.test(path)) models.push(path);
  });
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
  return { world: page.locator("#world"), models };
}

test.describe("角色和皮肤", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("两个独立触控按钮各自轮换，换角和刷新保留两套选择", async ({ page }) => {
    await seedLanyu(page, 0);
    const { models, world } = await start(page);
    const pause = page.getByRole("button", { name: "暂停", exact: true });
    const character = page.getByRole("button", { name: /切换角色/ });
    const skin = page.getByRole("button", { name: /切换皮肤/ });
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await expect(world).toHaveAttribute("data-outfit", "海盐橙");
    expect(models).toEqual(["/assets/hero.glb"]);
    await pause.tap();
    await expect(character).toBeInViewport();
    await expect(skin).toBeInViewport();
    await expect(character).toContainText("蓝羽 → 长风机甲");
    await expect(skin).toContainText("海盐橙");
    await character.tap();
    await expect(world).toHaveAttribute("data-hero", "Changfeng");
    await expect(world).toHaveAttribute("data-outfit", "霜刃");
    for (const label of ["曜金", "潮汐", "霜刃", "曜金"]) {
      await pause.tap();
      await skin.tap();
      await expect(world).toHaveAttribute("data-outfit", label);
      await expect(world).toHaveAttribute("data-hero", "Changfeng");
    }
    await pause.tap();
    await character.tap();
    await expect(world).toHaveAttribute("data-outfit", "海盐橙");
    await pause.tap();
    await skin.tap();
    await expect(world).toHaveAttribute("data-outfit", "极光蓝");
    await pause.tap();
    await character.tap();
    await expect(world).toHaveAttribute("data-outfit", "曜金");
    await expect
      .poll(async () => (await stored(page))?.state)
      .toMatchObject({ outfit: 1, character: "changfeng", mechSkin: 1 });
    expect(models).toEqual(["/assets/hero.glb", "/assets/changfeng.glb"]);
    models.length = 0;
    await page.reload();
    await expect(world).toHaveAttribute("data-hero", "Changfeng");
    await expect(world).toHaveAttribute("data-outfit", "曜金");
    expect(models).toEqual(["/assets/changfeng.glb"]);
    await pause.tap();
    await character.tap();
    await expect(world).toHaveAttribute("data-outfit", "极光蓝");
    expect(models).toEqual(["/assets/changfeng.glb", "/assets/hero.glb"]);
    expect(await page.pageErrors()).toEqual([]);
  });
});

test("a cancelled switch shares one transfer and queued skin changes target the final pilot", async ({
  page,
}) => {
  await seedLanyu(page);
  const gate = Promise.withResolvers<void>();
  await page.route("**/assets/changfeng.glb", async (route) => {
    await gate.promise;
    await route.continue();
  });
  const { models, world } = await start(page);
  expect(models).toEqual(["/assets/egret.glb"]);
  const k = page.keyboard;
  const request = page.waitForRequest("**/assets/changfeng.glb");
  try {
    await k.press("Escape");
    await k.press("h");
    await request;
    await k.press("t");
    await page.locator("#pause").click();
    await expect(page.locator("#character")).toContainText("取消加载长风机甲");
    await expect(page.locator("#appearance")).toContainText("曜金");
    await page.locator("#character").click();
    await expect(page.locator("#notice")).toContainText("已取消");
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await k.down("h");
    await k.down("h");
    await k.up("h");
    await k.press("t");
    await k.press("t");
    await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
    expect((await stored(page))?.state?.character).toBeUndefined();
  } finally {
    gate.resolve();
  }
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  await expect(world).toHaveAttribute("data-outfit", "潮汐");
  await k.press("Escape");
  await k.press("t");
  await expect(world).toHaveAttribute("data-outfit", "霜刃");
  await k.press("h");
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  expect(models).toEqual(["/assets/egret.glb", "/assets/changfeng.glb"]);
  expect(await page.pageErrors()).toEqual([]);
});

test("a failed mech request preserves the selected player and can be retried", async ({ page }) => {
  await seedLanyu(page);
  let failed = 0;
  await page.route("**/assets/changfeng.glb", async (route) => {
    failed++;
    await route.fulfill({ status: 503, body: "unavailable" });
  });
  const { world } = await start(page);
  await page.keyboard.press("h");
  await expect(page.locator("#notice")).toContainText("角色加载失败", { timeout: 12000 });
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  expect((await stored(page))?.state?.character).toBeUndefined();
  expect(failed).toBe(3);
  await page.unroute("**/assets/changfeng.glb");
  await page.keyboard.press("h");
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  expect(await page.pageErrors()).toEqual([]);
});

test("长风机甲可以跑、骑车、进入驾驶视角、起飞、切换涂装、读档和无伞着陆", async ({ page }) => {
  const { world, models } = await start(page);
  const k = page.keyboard;
  const pose = (name: string) => expect(world).toHaveAttribute("data-pose", name);
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  await expect(world).toHaveAttribute("data-outfit", "霜刃");
  expect(models).toEqual(["/assets/changfeng.glb"]);
  await k.press("e");
  await expect(world).toHaveAttribute("data-travel", "car");
  await k.press("e");
  await expect(world).toHaveAttribute("data-travel", "walk");
  await k.down("w");
  await pose("Run");
  await k.up("w");
  await pose("Idle");
  await k.press("b");
  await pose("Bike");
  await k.press("v");
  await expect(page.locator("#perspective")).toContainText("第三人称");
  await k.press("v");
  await k.press("b");
  await k.press("f");
  await pose("Hover");
  await page.waitForFunction(() => window.game.height > 24);
  await k.down("Shift");
  await k.down("w");
  await pose("Glide");
  await k.up("w");
  await k.up("Shift");
  await pose("Hover");
  await k.press("t");
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  await expect.poll(async () => (await stored(page))?.state?.mechSkin).toBe(1);
  models.length = 0;
  await page.reload();
  await pose("Hover");
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  expect(models).toEqual(["/assets/changfeng.glb"]);
  await k.press("f");
  await pose("Drop");
  await expect(world).toHaveAttribute("data-parachute", "off");
  await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 15000 });
  await pose("Idle");
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  expect(await page.pageErrors()).toEqual([]);
});
