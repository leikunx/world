import { expect, test, type Page } from "@playwright/test";

const aerial = "/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰");
const numbers = [
  ["22783", 156122783, { x: -818.74, z: -248.18 }],
  ["22794", 156122794, { x: -861.96, z: -277.52 }],
  ["36218", 1345636218, { x: -904.5, z: -362.3 }],
] as const;
const passport = (page: Page) =>
  page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((saved.marks ?? []) as { site: string }[]).map((mark) => mark.site).sort();
  });

test("numbered buildings have one pending-name result and walk to their own passport site", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto(aerial);
  const keys: string[] = [];
  for (const [index, [number, way, point]] of numbers.entries()) {
    const key = "osm-" + way;
    const name = "思明建筑 · " + number;
    if (index) {
      await page.keyboard.press("Escape");
      await page.locator("#birdOpen").click();
    }
    await expect(page.locator("#bird")).toBeVisible();
    const search = page.getByRole("searchbox", { name: "搜索校园地点" });
    await search.fill(index === 1 ? name : number);
    const results = page.locator("#birdList button");
    await expect(results).toHaveCount(1);
    await expect(results.first()).toHaveAttribute("data-key", key);
    await expect(results.first()).toContainText("待核名称");
    await search.press("Enter");
    await expect(page.locator("#birdName")).toHaveText(name);
    await expect(page.locator("#birdKind")).toContainText("待核名称");
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://www.openstreetmap.org/way/" + way,
    );
    await page.locator("#birdWalk").click();
    await expect(page.locator("#bird")).toBeHidden({ timeout: 20000 });
    await expect(page.locator("#location")).toHaveText(name);
    const player = await page.evaluate(() => window.game.player);
    expect(Math.hypot(player.x - point.x, player.z - point.z)).toBeLessThan(0.3);
    keys.push(key);
    await expect.poll(() => passport(page), { timeout: 20000 }).toEqual([...keys].sort());
  }
});

test.describe("touch directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("Qunxian Complex opens its own map card and walking destination", async ({ page }) => {
    test.setTimeout(65000);
    await page.goto(aerial);
    const search = page.getByRole("searchbox", { name: "搜索校园地点" });
    await search.fill("群贤楼群");
    const results = page.locator("#birdList button");
    await expect(results).toHaveCount(2);
    await expect(results.first()).toHaveAttribute("data-key", "stop-9");
    await expect(results.nth(1)).toHaveAttribute("data-key", "b382373");
    await expect(results.nth(1)).toContainText("百年校史馆 · 群贤一");
    await results.first().tap();
    await expect(page.locator("#birdName")).toHaveText("群贤楼群");
    await expect(page.locator('#birdLabels [data-key="stop-9"].selected')).toBeVisible();
    const player = await page.evaluate(() => window.game.player);
    await page.locator("#birdPoint").tap();
    await expect(page.locator("#target")).toHaveAttribute("data-route", "ready", {
      timeout: 30000,
    });
    await expect(page.locator("#target")).toContainText("群贤楼群");
    expect(await page.evaluate(() => window.game.player)).toEqual(player);
    expect(await passport(page)).toEqual([]);
  });
});
