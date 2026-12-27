import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";

const westRoad = { x: -935.71, z: -222.62, yaw: Math.PI / 2 + 0.437 };
const eastRoad = { x: -916.68, z: -213.73, yaw: -Math.PI / 2 + 0.437 };
const facingRoad = { x: -927.81, z: -218.93 };

async function standAt(page: Page, x: number, z: number, yaw = 0.437) {
  const offset = await page.evaluate(
    ({ x, z, yaw }) => {
      const game = window.game;
      if (!game.walkTo({ x, z }, yaw)) return Infinity;
      return Math.hypot(game.player.x - x, game.player.z - z);
    },
    { x, z, yaw },
  );
  expect(offset).toBeLessThan(1);
}

async function walkToPlaque(page: Page) {
  await page.keyboard.down("w");
  try {
    await expect
      .poll(() =>
        page.evaluate(({ x, z }) => {
          const p = window.game.player;
          return Math.hypot(p.x - x, p.z - z);
        }, facingRoad),
      )
      .toBeLessThan(3);
  } finally {
    await page.keyboard.up("w");
  }
}

async function storedSites(page: Page) {
  return page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (data.marks ?? []).map(({ site }: { site: string }) => site).sort();
  });
}

test("the two doorway approaches recommend and store the respective building stamps during free walking", async ({
  page,
}) => {
  test.setTimeout(65000);
  const game = new Game();
  game.player = westRoad;
  game.view = westRoad.yaw;
  await seedSave(page, game.snapshot());
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready");

  const button = page.locator("#stampNow");
  const label = button.locator("b");
  await expect(label).toHaveText("打卡 · 群贤一");
  await walkToPlaque(page);
  await expect(label).toHaveText("打卡 · 集美一");
  await standAt(page, eastRoad.x, eastRoad.z, eastRoad.yaw);
  await walkToPlaque(page);
  await expect(label).toHaveText("打卡 · 集美一");

  for (const [x, z] of [
    [-925.69, -226.09],
    [-922.71, -224.61],
    [-924.4, -225.47],
  ] as const) {
    await standAt(page, x, z);
    await expect(label).toHaveText("打卡 · 集美一");
  }
  expect(await storedSites(page)).toEqual([]);
  await button.click();
  await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡集美一");
  await expect(label).toHaveText("已打卡 · 集美一");
  expect(await storedSites(page)).toEqual(["b382375"]);

  await standAt(page, -928.43, -225.19);
  await expect(label).toHaveText("打卡 · 群贤一");
  await standAt(page, -924.4, -225.47);
  await expect(label).toHaveText("已打卡 · 集美一");
  await standAt(page, -978.39, -242.28);
  await expect(label).toHaveText("打卡 · 群贤一");
  await button.click();
  await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡群贤一");
  await expect(label).toHaveText("已打卡 · 群贤一");
  expect(await storedSites(page)).toEqual(["b382373", "b382375"]);
});

test("both museum aliases keep the building name and face its central plaque after navigation", async ({
  page,
}, info) => {
  test.setTimeout(80000);
  const game = new Game();
  game.player = { x: -894.1, z: -203.68, yaw: -1.07 };
  game.view = game.player.yaw;
  await seedSave(page, game.snapshot());
  await page.goto("/?prefetch=0");
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  const title = "鲁迅纪念馆 · 集美一";
  for (const name of ["鲁迅纪念馆", "中国近现代文学展览馆", title]) {
    await page.locator("#birdSearch").fill(name);
    const result = page.locator("#birdList button").first();
    await expect(result).toContainText(title);
    await result.click();
    await expect(page.locator("#birdName")).toHaveText(title);
    await expect(page.locator("#birdAlias")).toContainText("未开放展厅");
  }
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await expect(target).toContainText(title);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText(title, { timeout: 42000 });
    await expect(target).toHaveAttribute("data-route", "museum", { timeout: 5000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await expect(page.locator("#location")).toHaveText(title);
  await expect(page.locator("#stampNow")).toContainText("集美一");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { player, view } = window.game;
        return Math.cos(Math.atan2(-924.704 - player.x, player.z + 225.572) - view);
      }),
    )
    .toBeGreaterThan(0.99);
  const toast = await page.locator("#notice").boundingBox();
  const online = await page.locator("#onlineDock").boundingBox();
  expect(toast!.x + toast!.width).toBeLessThan(online!.x);
  await page.screenshot({ path: info.outputPath("museum-arrival.png") });
});
