import { expect, test, type Locator, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";
import type { Experience } from "../../backend-service/characters";

const experiences: Experience[] = ["lake", "field"];
const tapOrClick = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click());

async function start(page: Page) {
  const models: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/^\/assets\/(lanyu|egret|changfeng)\.glb$/.test(path)) models.push(path);
  });
  await page.goto("/");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 15000 });
  return { world: page.locator("#world"), models };
}

async function openWardrobe(page: Page, touch = false) {
  await tapOrClick(page.locator("#pause"), touch);
  await tapOrClick(page.locator("#wardrobeOpen"), touch);
  const wardrobe = page.locator("#wardrobe");
  await expect(wardrobe).toBeVisible();
  return wardrobe;
}

async function wear(page: Page, touch = false) {
  const wardrobe = page.locator("#wardrobe");
  await expect(wardrobe).toHaveAttribute("data-state", "ready");
  await tapOrClick(wardrobe.locator("#wardrobeUse"), touch);
  await expect(wardrobe).toBeHidden();
  await expect(page.locator("#menu")).toBeHidden();
}

test.describe("角色和皮肤", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("触控试穿和使用后，换角和刷新保留各自的搭配", async ({ page }) => {
    test.setTimeout(60000);
    await seedSave(page, { ...new Game().snapshot(), experiences });
    const { models, world } = await start(page);
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await expect(world).toHaveAttribute("data-outfit", "海盐橙");
    expect(models).toEqual(["/assets/lanyu.glb"]);

    const wardrobe = page.locator("#wardrobe");
    const selectCharacter = (name: string) =>
      wardrobe.locator(`button[data-character="${name}"]`).tap();
    const selectSkin = (skin: number) => wardrobe.locator(`button[data-skin="${skin}"]`).tap();
    await openWardrobe(page, true);
    await selectCharacter("changfeng");
    await expect(wardrobe).toHaveAttribute("data-state", "ready");
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    expect((await stored(page))?.state?.character).toBeUndefined();
    await wear(page, true);
    await expect(world).toHaveAttribute("data-hero", "Changfeng");
    await expect(world).toHaveAttribute("data-outfit", "霜刃");

    for (const [index, label] of [
      [1, "曜金"],
      [2, "潮汐"],
      [0, "霜刃"],
      [1, "曜金"],
    ] as const) {
      await openWardrobe(page, true);
      await selectSkin(index);
      await wear(page, true);
      await expect(world).toHaveAttribute("data-outfit", label);
      await expect(world).toHaveAttribute("data-hero", "Changfeng");
    }

    await openWardrobe(page, true);
    await selectCharacter("lanyu");
    await selectSkin(1);
    await expect(world).toHaveAttribute("data-outfit", "曜金");
    await wear(page, true);
    await expect(world).toHaveAttribute("data-outfit", "极光蓝");
    await openWardrobe(page, true);
    await selectCharacter("changfeng");
    await wear(page, true);
    await expect(world).toHaveAttribute("data-outfit", "曜金");
    await expect
      .poll(async () => (await stored(page))?.state)
      .toMatchObject({ outfit: 1, character: "changfeng", mechSkin: 1, experiences });
    expect(models).toEqual(["/assets/lanyu.glb", "/assets/changfeng.glb"]);

    models.length = 0;
    await page.reload();
    await expect(world).toHaveAttribute("data-hero", "Changfeng");
    await expect(world).toHaveAttribute("data-outfit", "曜金");
    expect(models).toEqual(["/assets/changfeng.glb"]);
    await openWardrobe(page, true);
    await selectCharacter("lanyu");
    await wear(page, true);
    await expect(world).toHaveAttribute("data-outfit", "极光蓝");
    expect(models).toEqual(["/assets/changfeng.glb", "/assets/lanyu.glb"]);
    expect(await page.pageErrors()).toEqual([]);
  });
});

test("closing a pending mech fitting aborts it without affecting the player or a new fitting", async ({
  page,
}) => {
  await seedSave(page, { ...new Game().snapshot(), outfit: undefined, experiences });
  const gate = Promise.withResolvers<void>();
  await page.route("**/assets/changfeng.glb", async (route) => {
    await gate.promise;
    await route.continue();
  });
  const { models, world } = await start(page);
  expect(models).toEqual(["/assets/egret.glb"]);
  const wardrobe = await openWardrobe(page);
  const select = wardrobe.locator("button[data-character=changfeng]");
  const cancelled = page.waitForEvent(
    "requestfailed",
    (request) =>
      request.url().endsWith("/assets/changfeng.glb") &&
      /ABORTED/i.test(request.failure()?.errorText ?? ""),
  );
  try {
    const request = page.waitForRequest("**/assets/changfeng.glb");
    await select.click();
    await request;
    await expect(wardrobe).toHaveAttribute("data-state", "loading");
    await expect(wardrobe.locator("#wardrobeUse")).toBeDisabled();
    await wardrobe.locator("#wardrobeClose").click();
    await expect(wardrobe).toBeHidden();
    await expect(page.locator("#menu")).toBeVisible();
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
    await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
    expect((await stored(page))?.state?.character).toBeUndefined();
    await page.locator("#wardrobeOpen").click();
    const fresh = page.waitForRequest("**/assets/changfeng.glb");
    await select.click();
    await fresh;
    await expect(wardrobe).toHaveAttribute("data-state", "loading");
  } finally {
    gate.resolve();
  }
  await cancelled;
  await expect(wardrobe).toHaveAttribute("data-state", "ready");
  await wardrobe.locator("button[data-skin='2']").click();
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  await wear(page);
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  await expect(world).toHaveAttribute("data-outfit", "潮汐");
  expect(models).toEqual(["/assets/egret.glb", "/assets/changfeng.glb", "/assets/changfeng.glb"]);
  expect(await page.pageErrors()).toEqual([]);
});

test("a failed mech fitting preserves the selected player and can be retried", async ({ page }) => {
  await seedSave(page, { ...new Game().snapshot(), outfit: undefined, experiences });
  let failed = 0;
  await page.route("**/assets/changfeng.glb", async (route) => {
    failed++;
    await route.fulfill({ status: 503, body: "unavailable" });
  });
  const { world } = await start(page);
  const wardrobe = await openWardrobe(page);
  await wardrobe.locator("button[data-character=changfeng]").click();
  await expect(wardrobe).toHaveAttribute("data-state", "error", { timeout: 12000 });
  await expect(wardrobe.locator("#wardrobeUse")).toBeDisabled();
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  expect((await stored(page))?.state?.character).toBeUndefined();
  expect(failed).toBe(3);
  await page.unroute("**/assets/changfeng.glb");
  await wardrobe.locator("#wardrobeRetry").click();
  await expect(wardrobe).toHaveAttribute("data-state", "ready");
  await expect(world).toHaveAttribute("data-hero", "Lanyu");
  await wear(page);
  await expect(world).toHaveAttribute("data-hero", "Changfeng");
  expect(await page.pageErrors()).toEqual([]);
});

test("长风机甲可以跑、骑车、进入驾驶视角、起飞、切换涂装、读档和无伞着陆", async ({ page }) => {
  await seedSave(page, { ...new Game().snapshot(), character: "changfeng", experiences });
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
  const wardrobe = await openWardrobe(page);
  await wardrobe.locator("button[data-skin='1']").click();
  await wear(page);
  await expect(world).toHaveAttribute("data-outfit", "曜金");
  await pose("Hover");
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
