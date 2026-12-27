import { test, expect, type Page } from "@playwright/test";
import { searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

async function choose(page: Page, query: string, key: string) {
  const bird = page.locator("#bird");
  if (!(await bird.isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
  }
  await page.locator("#birdSearch").fill(query);
  const row = page.locator("#birdList button").first();
  await expect(row).toHaveAttribute("data-key", key);
  await row.click();
}

test.use({ viewport: { width: 1360, height: 800 } });
const shopName = "校园文创产品店（科学艺术中心）";
const shopKey = "p394531";
const approaches = [
  // Review 02 began partway up the west main staircase.
  ["科艺正阶", { x: -758.63, z: -164.61, yaw: 3.63 }],
  ["博学楼", walkStart(searchPlaces("博学楼", "")[0]!)],
] as const;
for (const [approach, start] of approaches) {
  test(
    approach + " · walking to the campus shop ends at an outdoor reference",
    async ({ page }) => {
      test.setTimeout(120000);
      const game = new Game();
      game.player = { ...start };
      game.view = start.yaw;
      await seedSave(page, game.snapshot());
      await page.goto("/?prefetch=0");
      await choose(page, shopName, shopKey);
      await expect(page.locator("#birdName")).toContainText(shopName);
      await expect(page.locator("#birdAlias")).toContainText("科艺中心附近，未还原店面");
      await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/394531$/);
      const navigate = page.locator("#birdPoint");
      await expect(navigate).toContainText("图签附近");
      await navigate.click();
      const target = page.locator("#target");
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
      await expect(target).toContainText("未还原店面");
      await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.down("Shift");
      await page.keyboard.down("w");
      try {
        await expect(page.locator("#notice")).toHaveText(/科艺中心附近.*图签.*未还原店面/, {
          timeout: 75000,
        });
      } finally {
        await page.keyboard.up("w");
        await page.keyboard.up("Shift");
      }
      await expect(page.locator("#location")).toContainText("图签");
      await expect(page.locator("#notice")).toBeHidden({ timeout: 7000 });
      await expect(target).toContainText("未还原店面");
      const player = await page.evaluate(() => window.game.player);
      expect(Math.hypot(player.x + 637.2, player.z + 132.8)).toBeLessThan(2);
    },
  );
}

test("the café search opens its host and the AED retains its reference-only card", async ({
  page,
}) => {
  await page.goto("/?prefetch=0");
  for (const query of ["科艺咖啡厅", "科学艺术中心咖啡厅", "科咖"]) {
    await choose(page, query, "b382415");
    await expect(page.locator("#birdName")).toContainText("科学艺术中心");
    await expect(page.locator("#birdAlias")).toHaveText(/科艺咖啡厅.*入口未核定.*暂未还原/);
    await expect(page.locator("#birdSource")).toHaveAttribute(
      "href",
      "https://iaec.xmu.edu.cn/info/1691/18981.htm",
    );
    await expect(page.locator("#birdPoint")).toBeVisible();
  }
  await choose(page, "AED（科艺中心2楼入口）", "p395602");
  await expect(page.locator("#birdAlias")).toContainText("急救设备位置请查看厦大校图和现场标识");
  await expect(page.locator("#birdPoint")).toBeHidden();
});

test("three unmodeled toilet pins stay references after going to their outdoor points", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  for (const [name, key] of [
    ["三角公厕", "p389970"],
    ["南强二移动公厕", "p389980"],
    ["群贤二公厕", "p389967"],
  ] as const) {
    await choose(page, name, key);
    await expect(page.locator("#birdAlias")).toContainText("未还原设施");
    await expect(page.locator("#birdAlias")).toContainText("校图和现场标识");
    await expect(page.locator("#birdWalk")).toContainText("图签附近");
    await page.locator("#birdWalk").click();
    await expect(page.locator("#location")).toHaveText(name + "图签附近");
    await expect(page.locator("#notice")).toHaveText(/图签附近.*未还原设施/);
    await expect.poll(() => page.evaluate(() => window.game.stampArrival)).toBeUndefined();
    const marks = await page.evaluate(
      () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    );
    expect(marks).toEqual([]);
  }
});
