import { expect, test } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const lawn = { x: -841, z: -602, yaw: Math.atan2(-14, 34) };
const westTower = { x: -869.02, z: -683.8, yaw: -1.48 };
const forecourt = { x: -855.28, z: -683.12 };
const plaque = { x: -856.468, z: -694.059 };

test("Nanputuo search leads to the gate and the approach grants only the temple stamp", async ({
  page,
}) => {
  test.setTimeout(90000);
  const game = new Game();
  await seedSave(page, { ...game.snapshot(), player: lawn, view: lawn.yaw });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 30000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  const location = page.locator("#location");
  const stamp = page.locator("#stampNow");
  const count = page.locator("#count");

  await page.keyboard.down("w");
  try {
    // Several metres of normal walking inside the old discovery radius.
    await page.waitForFunction(() => window.game.player.z < -606);
    await expect(count).toHaveText("0 / 20");
    await expect(location).toHaveText("南普陀寺 · 池畔", { timeout: 20000 });
  } finally {
    await page.keyboard.up("w");
  }
  await expect(count).toHaveText("1 / 20");
  await expect(stamp).toHaveAccessibleName("打卡 · 南普陀寺 · 池畔");

  // Replay the reviewed west-side pose without requiring a complete pond loop.
  const offset = await page.evaluate(({ x, z, yaw }) => {
    const game = window.game;
    if (!game.walkTo({ x, z }, yaw)) return Infinity;
    return Math.hypot(game.player.x - x, game.player.z - z);
  }, westTower);
  expect(offset).toBeLessThan(1);
  await expect(location).toHaveText("南普陀寺 · 西侧塔前");
  await expect(stamp).toHaveAccessibleName("打卡 · 南普陀寺 · 西侧塔前");

  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill("南普陀寺");
  const first = page.locator("#birdList button").first();
  await expect(first).toHaveAttribute("data-key", "stop-3");
  await first.click();
  await expect(page.locator("#birdName")).toHaveText("南普陀寺");
  await expect(page.locator("#birdKind")).toContainText("外观参观");
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toHaveText("已抵达 · 南普陀寺", { timeout: 25000 });
  } finally {
    await page.keyboard.up("w");
  }
  const position = await page.evaluate(() => window.game.player);
  expect(Math.hypot(position.x - forecourt.x, position.z - forecourt.z)).toBeLessThan(2);
  await expect(location).toHaveText("南普陀寺 · 山门台阶");
  const face = page.getByRole("button", { name: "面向南普陀寺", exact: true });
  await face.click();
  const alignment = await page.evaluate(({ x, z }) => {
    const { player, view } = window.game;
    return Math.cos(Math.atan2(x - player.x, player.z - z) - view);
  }, plaque);
  expect(alignment).toBeGreaterThan(0.99);

  await expect(stamp).toHaveAccessibleName("打卡 · 南普陀寺 · 山门台阶");
  await stamp.click();
  await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡南普陀寺 · 仅本机");
  await expect(stamp).toHaveAccessibleName("已打卡 · 南普陀寺 · 山门台阶");
  const marks = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return (saved.marks ?? []).map(({ site }: { site: string }) => site);
  });
  expect(marks).toEqual(["stop-3"]);
  await expect.poll(async () => (await stored(page))?.state?.visited).toEqual([3]);
});
