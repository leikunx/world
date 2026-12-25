import { expect, test, type Page } from "@playwright/test";

async function start(page: Page, route: string, edition = "") {
  await page.goto(`/?route=${route}&view=first&prefetch=0${edition}`);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-mode", "guided", { timeout: 20000 });
  return world;
}

for (const touch of [false, true])
  test.describe(touch ? "Touch on the original campus" : "Keyboard on the photo campus", () => {
    test.use(
      touch
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 960, height: 540 } },
    );
    test("S18 reads the wood panels and resumes the same walk through the west door", async ({
      page,
    }) => {
      test.setTimeout(65000);
      const world = await start(page, "R12", touch ? "&edition=plan" : "");
      const guide = page.locator("#guide");
      const target = page.locator("#target");
      const stop = "110.00,7.60,0.00";
      await expect(world).toHaveAttribute("data-position", stop, { timeout: 12000 });
      await expect(target).toContainText("乐诚堂南院");
      if (touch) {
        await guide.tap();
        await page.getByRole("button", { name: "读木刻" }).tap();
      } else await page.keyboard.press("j");
      const reader = page.getByRole("dialog", { name: "四箴堂木刻" });
      await expect(reader).toContainText("蔡元培");
      if (touch) {
        await reader.getByRole("button", { name: "四箴" }).tap();
        await expect(reader).toContainText("龙璋");
        await reader.getByRole("button", { name: "校训" }).tap();
        await expect(reader).toContainText("胡元倓");
        await reader.getByRole("button", { name: "返回展廊" }).tap();
      } else {
        await page.keyboard.press("ArrowRight");
        await expect(reader).toContainText("龙璋");
        await page.keyboard.press("ArrowRight");
        await expect(reader).toContainText("胡元倓");
        await page.keyboard.press("Escape");
      }
      await expect(reader).toHaveCount(0);
      await expect(guide).toHaveAccessibleName("继续漫游");
      await expect(world).toHaveAttribute("data-position", stop);
      await expect(world).toHaveAttribute("data-place", "trail-R12-1");
      if (touch) await guide.tap();
      else await page.keyboard.press("g");
      await expect(world).toHaveAttribute("data-mode", "guided");
      await expect(target).toContainText("乐诚堂南院");
      await expect(world).toHaveAttribute("data-position", "73.00,16.25,0.00", { timeout: 16000 });
      await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 18000 });
      await expect(world).toHaveAttribute("data-position", "37.00,-13.50,0.00");
      await expect(guide).toHaveAccessibleName("自动漫游");
    });
  });

test("S03 opens the board upstairs, then manual movement overrides the paused guide", async ({
  page,
}) => {
  test.setTimeout(50000);
  const world = await start(page, "R02");
  const guide = page.locator("#guide");
  const inside = page.getByRole("button", { name: "查看板书" });
  await inside.waitFor({ state: "visible", timeout: 25000 });
  await page.keyboard.press("g");
  await expect(guide).toHaveAccessibleName("继续漫游");
  await expect(world).toHaveAttribute("data-level", "2");
  const at = await world.getAttribute("data-position");
  await inside.click();
  const reader = page.getByRole("dialog");
  await expect(reader.getByRole("button", { name: "整板" })).toBeVisible();
  await page.keyboard.press("j");
  await expect(reader).toHaveCount(0);
  await expect(guide).toHaveAccessibleName("继续漫游");
  await expect(world).toHaveAttribute("data-position", at!);
  await page.keyboard.press("w");
  await expect(guide).toHaveAccessibleName("自动漫游");
});

test("S14 stops to shoot outdoors and resumes into the gym with a separate score", async ({
  page,
}) => {
  test.setTimeout(95000);
  const world = await start(page, "R09");
  const guide = page.locator("#guide");
  const shot = page.getByRole("button", { name: "投篮", exact: true });
  async function basket() {
    await expect(shot).toHaveText("投篮 0 / 0");
    await page.keyboard.press("j");
    await expect(shot).toHaveText("投篮 0 / 1", { timeout: 9000 });
    await expect(shot).toHaveText("投篮 1 / 1", { timeout: 9000 });
  }
  await page.locator('#world[data-position="-18.15,-46.15,0.00"]').waitFor({ timeout: 32000 });
  await basket();
  await expect(guide).toHaveAccessibleName("继续漫游");
  await expect(world).toHaveAttribute("data-position", "-18.15,-46.15,0.00");
  await guide.click();
  await expect(world).toHaveAttribute("data-mode", "guided");
  await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 32000 });
  await expect(world).toHaveAttribute("data-position", "-48.90,42.80,0.00");
  await basket();
  await expect(guide).toHaveAccessibleName("自动漫游");
});
