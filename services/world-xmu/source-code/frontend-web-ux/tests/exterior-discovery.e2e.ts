import { expect, test, type Page } from "@playwright/test";
import { distance, Game, type Point } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const site = "osm-1587334105";
const title = "棒垒球场外的红顶楼";
const field = { x: 1204.07, z: -729.26, yaw: -31.57 };
const landing = { x: 1274.7, z: -861.6 };
const windows = { x: 1280.5, z: -865.01 };

test.use({ viewport: { width: 1360, height: 800 } });

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      relocations: game.relocations,
      walking: game.walkingOnGround,
    };
  });
}

function passportSites(page: Page) {
  return page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((data.marks ?? []) as { site: string }[]).map(({ site }) => site);
  });
}

async function walkFrom(page: Page, origin: Point, meters: number) {
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z, meters }) => {
        const { player } = window.game;
        return Math.hypot(player.x - x, player.z - z) >= meters;
      },
      { x: origin.x, z: origin.z, meters },
      { timeout: 10_000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  return observe(page);
}

test("P407 records the exterior only after walking to the windows and confirming", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: field,
    view: 0.5315503090221111,
    pitch: -0.12,
  });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const start = await observe(page);
  expect(distance(start, field)).toBeLessThan(1);

  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill("34105");
  await page.locator(`#birdList button[data-key="${site}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(title);
  await page.getByRole("button", { name: "在此步行", exact: true }).click();
  await expect(page.locator("#bird")).toBeHidden({ timeout: 20_000 });
  await expect.poll(async () => distance(await observe(page), landing)).toBeLessThan(0.5);
  await expect(page.locator("#notice")).toBeHidden({ timeout: 8_000 });
  const arrived = await observe(page);
  expect(arrived.relocations).toBeGreaterThan(start.relocations);
  expect(arrived.walking).toBe(true);

  const stamp = page.locator("#stampNow");
  const success = page.locator("#stampSuccess");
  await expect(stamp).toBeHidden();
  await expect(success).toBeHidden();
  expect(await passportSites(page)).toEqual([]);

  const shortWalk = await walkFrom(page, arrived, 2);
  expect(distance(shortWalk, arrived)).toBeLessThan(4.5);
  await expect(stamp).toBeHidden();
  expect(await passportSites(page)).toEqual([]);

  const approach = await walkFrom(page, arrived, 5.5);
  expect(distance(approach, windows)).toBeLessThan(2);
  expect(approach).toMatchObject({ walking: true, relocations: arrived.relocations });
  await expect(stamp).toHaveAccessibleName("打卡 · " + title);
  await expect(success).toBeHidden();
  expect(await passportSites(page)).toEqual([]);

  await stamp.click();
  await expect(success).toContainText("楼外记录 1/74");
  await expect(stamp).toHaveAccessibleName("已打卡 · " + title);
  expect(await passportSites(page)).toEqual([site]);
});
