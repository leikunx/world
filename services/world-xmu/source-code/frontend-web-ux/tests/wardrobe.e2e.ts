import { test, expect, type Locator, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedLanyu, seedSave, stored } from "./local-progress";

const tapOrClick = (locator: Locator, touch: boolean) => (touch ? locator.tap() : locator.click());

async function wardrobeFor(page: Page, touch = false) {
  await tapOrClick(page.locator("#pause"), touch);
  await tapOrClick(page.locator("#wardrobeOpen"), touch);
  const wardrobe = page.locator("#wardrobe");
  await expect(wardrobe).toHaveAttribute("data-state", "ready");
  return wardrobe;
}

for (const mobile of [false, true]) {
  test.describe(mobile ? "touch" : "mouse", () => {
    test.use(
      mobile ? { hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } } : {},
    );
    test("旧存档默认启用白鹭装甲，四套装扮可试穿，读档只取当前的角色模型", async ({ page }) => {
      test.setTimeout(60000);
      await seedLanyu(page);
      const requests: string[] = [];
      page.on("request", (r) => {
        const path = new URL(r.url()).pathname;
        if (/^\/assets\/(egret|lanyu|changfeng)\.glb$|\/api\/save/.test(path)) requests.push(path);
      });
      await page.goto("/");
      const world = page.locator("#world");
      const change = async (index: number, current: string) => {
        const wardrobe = await wardrobeFor(page, mobile);
        await tapOrClick(wardrobe.locator(`button[data-skin="${index}"]`), mobile);
        await expect(wardrobe).toHaveAttribute("data-state", "ready");
        await expect(world).toHaveAttribute("data-outfit", current);
        await tapOrClick(wardrobe.locator("#wardrobeUse"), mobile);
        await expect(wardrobe).toBeHidden();
        await expect(page.locator("#menu")).toBeHidden();
      };
      await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
      await expect(page.locator("#hud")).toBeVisible();
      expect(requests).toEqual(["/assets/egret.glb"]);
      await change(0, "白鹭机甲");
      await expect(world).toHaveAttribute("data-outfit", "海盐橙");
      expect(requests).toEqual(["/assets/egret.glb", "/assets/lanyu.glb"]);
      await page.locator("#pause").click();
      await page.locator("#save").click();
      await expect.poll(async () => (await stored(page))?.state?.outfit).toBe(0);
      requests.length = 0;
      await page.reload();
      await expect(world).toHaveAttribute("data-outfit", "海盐橙");
      await expect(page.locator("#hud")).toBeVisible();
      expect(requests).toEqual(["/assets/lanyu.glb"]);
      let current = "海盐橙";
      for (const [index, name] of [
        [1, "极光蓝"],
        [2, "落日红"],
        [3, "白鹭机甲"],
      ] as const) {
        await change(index, current);
        await expect(world).toHaveAttribute("data-outfit", name);
        current = name;
      }
      expect(requests).toEqual(["/assets/lanyu.glb", "/assets/egret.glb"]);
      await page.locator("#bike").click();
      await expect(world).toHaveAttribute("data-pose", "Bike");
      // Give the canopy room to open above the actual take-off surface.
      const ground = await page.evaluate(() => window.game.height);
      await page.locator("#flight").click();
      await expect(world).toHaveAttribute("data-travel", "wing");
      // Automatic lift levels off below 25 m. Hold the real climb control
      // until the suit has clearance, then release before starting descent.
      const touch = mobile && (await page.context().newCDPSession(page));
      if (touch) {
        const button = page.locator("#rise");
        await expect(button).toBeVisible();
        const { x, y, width, height } = (await button.boundingBox())!;
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ id: 1, x: x + width / 2, y: y + height / 2 }],
        });
      } else await page.keyboard.down("Space");
      try {
        await page.waitForFunction((y) => window.game.height > y + 25, ground, { timeout: 7000 });
      } finally {
        if (touch)
          await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        else await page.keyboard.up("Space");
      }
      await page.locator("#flight").click();
      await expect(world).toHaveAttribute("data-pose", "Drop");
      await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
      await expect(world).toHaveAttribute("data-canopy", "landing");
      await expect(page.locator("#bike")).toBeHidden();
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}

test("an abandoned preview is cancelled and selecting it again starts just one fresh download", async ({
  page,
}) => {
  await seedLanyu(page);
  const pending = Promise.withResolvers<void>();
  const aborted = page.waitForEvent(
    "requestfailed",
    (r) =>
      r.url().endsWith("/assets/lanyu-lite.glb") && /ABORTED/i.test(r.failure()?.errorText ?? ""),
  );
  let requests = 0;
  await page.route("**/assets/lanyu-lite.glb", async (route) => {
    requests++;
    await pending.promise;
    await route.continue();
  });
  await page.goto("/");
  const world = page.locator("#world");
  await expect(page.locator("#hud")).toBeVisible();
  const wardrobe = await wardrobeFor(page);
  const skin = (index: number) => wardrobe.locator(`button[data-skin="${index}"]`);
  try {
    const request = page.waitForRequest("**/assets/lanyu-lite.glb");
    await skin(0).click();
    await request;
    await expect(wardrobe).toHaveAttribute("data-state", "loading");
    await expect(wardrobe.locator("#wardrobeUse")).toBeDisabled();
    await skin(3).click();
    await expect(wardrobe).toHaveAttribute("data-state", "ready");
    await expect(world).toHaveAttribute("data-outfit", "白鹭机甲");
  } finally {
    pending.resolve();
  }
  await aborted;
  await wardrobe.locator("#wardrobeClose").click();
  await expect(page.locator("#menu")).toBeVisible();
  expect((await stored(page))?.state?.outfit).toBeUndefined();
  await page.locator("#wardrobeOpen").click();
  await skin(0).click();
  await expect(wardrobe).toHaveAttribute("data-quality", "lite");
  await wardrobe.locator("#wardrobeUse").click();
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  expect(requests).toBe(2);
  expect(await page.pageErrors()).toEqual([]);
});

test("the retired H and T shortcuts leave an unlocked player's look unchanged", async ({
  page,
}) => {
  await seedSave(page, { ...new Game().snapshot(), experiences: ["lake", "field"] });
  await page.goto("/");
  const world = page.locator("#world");
  const menu = page.locator("#menu");
  const wardrobe = page.locator("#wardrobe");
  await expect(world).toHaveAttribute("data-outfit", "海盐橙");
  await expect(page.locator("#help kbd").filter({ hasText: /^(H|T)$/ })).toHaveCount(0);
  for (const paused of [false, true]) {
    if (paused) await page.locator("#pause").click();
    await page.keyboard.press("h");
    await page.keyboard.press("t");
    if (paused) await expect(menu).toBeVisible();
    else await expect(menu).toBeHidden();
    await expect(wardrobe).toBeHidden();
    expect(
      await page.evaluate(() => ({ character: window.game.character, outfit: window.game.outfit })),
    ).toEqual({ character: "lanyu", outfit: 0 });
    await expect(world).toHaveAttribute("data-hero", "Lanyu");
  }
  expect((await stored(page))?.state).toMatchObject({ outfit: 0, experiences: ["lake", "field"] });
  expect((await stored(page))?.state?.character).toBeUndefined();
});

test("an older Changfeng save still needs the two flights to equip the mech", async ({ page }) => {
  await seedSave(page, {
    ...new Game().snapshot(),
    character: "changfeng",
    outfit: undefined,
    mechSkin: 2,
  });
  await page.goto("/");
  await expect(page.locator("#world")).toHaveAttribute("data-hero", "Lanyu");
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "白鹭机甲");
  expect(await page.evaluate(() => window.game.experiences)).toEqual([]);
});
