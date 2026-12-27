import { expect, test, type Page } from "@playwright/test";
import { searchPlaces, walkStart } from "../src/pages/home/campus-index";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

async function choose(page: Page, query: string, key: string) {
  if (!(await page.locator("#bird").isVisible())) {
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
  }
  await page.locator("#birdSearch").fill(query);
  const result = page.locator("#birdList button").first();
  await expect(result).toHaveAttribute("data-key", key);
  await result.click();
}

test("review 03 café searches open archival cards and use outdoor walk points", async ({
  page,
}) => {
  test.setTimeout(60000);
  const library = searchPlaces("图书馆", "文化")[0]!;
  const game = new Game();
  game.player = walkStart(library);
  game.view = game.player.yaw;
  await seedSave(page, game.snapshot());
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");

  for (const [query, key, host, floor, source] of [
    ["三味咖啡屋", "b382397", "经济楼", "新楼五楼", /153361\.htm$/],
    ["王亚南书院咖啡屋", "b382397", "经济楼", "一楼图书馆外", /153361\.htm$/],
    ["凤凰花咖啡厅", "b382413", "图书馆", "二楼休息区外露台", /3241\.htm$/],
  ] as const) {
    await choose(page, query, key);
    if (key === "b382397") {
      await expect(page.locator("#birdName")).toHaveText(host + query);
      await expect(page.locator("#birdKind")).toContainText(host + "外参考点");
      await expect(page.locator("#birdScene")).toBeHidden();
    } else await expect(page.locator("#birdName")).toHaveText(host);
    await expect(page.locator("#birdAlias")).toContainText(floor);
    await expect(page.locator("#birdAlias")).toContainText("入口未核定");
    await expect(page.locator("#birdAlias")).toContainText("营业状态待核");
    await expect(page.locator("#birdSource")).toHaveAttribute("href", source);
    await expect(page.locator("#birdWalk")).toContainText("楼外");
    await expect(page.locator("#birdPoint")).toContainText("楼外");
  }

  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toContainText("楼外");
  await expect(page.locator("#notice")).toContainText("暂未还原");
  await expect.poll(() => page.evaluate(() => window.game.stampArrival)).toBeUndefined();
  const marks = await page.evaluate(
    () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
  );
  expect(marks).toEqual([]);

  await choose(page, "AED（图书馆2楼过道）", "p395589");
  await expect(page.locator("#birdAlias")).toContainText("急救设备位置请查看厦大校图和现场标识");
  await expect(page.locator("#birdSource")).toHaveAttribute("href", /\/395589$/);
  await expect(page.locator("#birdPoint")).toBeHidden();
});
