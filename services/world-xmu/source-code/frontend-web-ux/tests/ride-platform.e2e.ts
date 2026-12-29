import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { along, haiyun } from "../src/pages/home/public-places";
import { waitingPoint } from "../src/pages/home/transit-platform";
import { transitNetwork } from "../src/pages/home/transit-path";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

const stops = transitNetwork().stops;
const start = async (page: Page, x: number, z: number, yaw: number, upstairs = false) => {
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { x, z, yaw },
    view: yaw,
    ...(upstairs ? { walkLevel: 2 as const } : {}),
  });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-transit", "ready", { timeout: 32000 });
  await expect(page.locator("#hail")).toBeAttached();
};

const doorway = -(2 + haiyun.width / 2 - 0.22) / 2;
async function locationAt(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    const { x, z } = g.player;
    return { floor: g.footSupport?.floor, room: g.walks?.roomAt(x, z, g.height)?.code };
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? "触屏附近乘车" : "键鼠附近乘车", () => {
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    test("教学园 101 及一楼连廊不会越墙叫车，仍可主动使用线路图", async ({ page }) => {
      test.setTimeout(86000);
      const act = (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      const [x, z] = along(haiyun, doorway, -2.1);
      await start(page, x, z, -haiyun.yaw);
      const hail = page.locator("#hail");
      const move = await walkControls(page, haiyun, touch);
      await move("w", -4.3);
      expect(await locationAt(page)).toEqual({ floor: 1, room: "101" });
      await expect(hail).toBeHidden();
      await move("w", -10);
      await expect(hail).toBeHidden();
      await move("s", -4.25);
      expect(await locationAt(page)).toEqual({ floor: 1, room: "101" });
      await expect(hail).toBeHidden();
      await expect(page.locator("#rideTicket")).toHaveCount(0);
      await act("#pause");
      await act("#busOpen");
      await page.locator("#busPlatform").selectOption("teaching");
      await act("#busRide");
      await expect(page.locator("#rideTicket h2")).toHaveText("海韵教学园");
      await expect(page.locator("#rideMeters")).toContainText("1669");
      await act("#rideStart");
      await expect(page.locator("#rideName")).toHaveText("三家村", { timeout: 15000 });
      await act("#rideBoard");
      await act("#rideReturn");
      await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
      expect(await locationAt(page)).toEqual({ floor: 1, room: "101" });
      await expect(hail).toBeHidden();
      await move("s", -2.1);
      expect((await locationAt(page)).floor).toBe(1);
      await expect(hail).toBeHidden();
    });
  });
}
test("二楼同位置无附近乘车", async ({ page }) => {
  test.setTimeout(48000);
  const [x, z] = along(haiyun, doorway, -4.26);
  await start(page, x, z, -haiyun.yaw, true);
  expect(await locationAt(page)).toEqual({ floor: 2, room: "201" });
  await expect(page.locator("#hail")).toBeHidden();
});

for (const [id, next, distance] of [
  ["teaching", "三家村", 1669],
  ["teachingBack", "海韵学生公寓", 1026],
] as const) {
  test("教学园露天候车、关票和重新上车去" + next, async ({ page }) => {
    test.setTimeout(76000);
    const { point, yaw } = waitingPoint(stops.get(id)!);
    await start(page, point.x, point.z, yaw);
    const hail = page.locator("#hail");
    await expect(hail).toHaveText("海韵教学园 · 乘车 下一站 " + next);
    await expect(hail).toHaveAccessibleName("海韵教学园 · 乘车 下一站 " + next);
    const before = await page.evaluate(() => window.game.snapshot().player);
    await hail.click();
    await expect(page.locator("#rideTicket .rideLine b").last()).toHaveText(next);
    await expect(page.locator("#rideMeters")).toHaveText(distance + " m");
    await page.locator("#rideCancel").click();
    await expect(page.locator("#rideTicket")).toHaveCount(0);
    expect(await page.evaluate(() => window.game.snapshot().player)).toEqual(before);
    await hail.click();
    await page.locator("#rideStart").click();
    await expect(page.locator("#rideName")).toHaveText(next, { timeout: 16000 });
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "bus");
    await page.locator("#rideBell").click();
    await page.locator("#rideBoard").click();
    await page.locator("#rideSkip").click();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk", { timeout: 26000 });
    await expect(hail).toContainText(next);
  });
}

test.describe("同名站点的触屏方向", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("关票后步行换向，两个站名和下一站都能在开票前看到", async ({ page }) => {
    test.setTimeout(72000);
    const a = waitingPoint(stops.get("teaching")!).point;
    const b = waitingPoint(stops.get("teachingBack")!).point;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const yaw = Math.atan2(b.x - a.x, a.z - b.z);
    await start(page, a.x, a.z, yaw);
    const here = () =>
      page.evaluate(() => {
        const g = window.game;
        return { x: g.player.x, z: g.player.z, walking: g.walkingOnGround, moves: g.relocations };
      });
    // Restoring the isolated save calls reset once, before any input.
    const initial = await here();
    expect(initial.walking).toBe(true);
    expect(Math.hypot(initial.x - a.x, initial.z - a.z)).toBeLessThan(0.01);
    async function at(point: { x: number; z: number }) {
      const current = await here();
      expect(current.walking).toBe(true);
      expect(current.moves).toBe(initial.moves);
      expect(Math.hypot(current.x - point.x, current.z - point.z)).toBeLessThan(1);
    }
    const move = await walkControls(page, { ...a, yaw: -yaw }, true);
    const hail = page.locator("#hail");
    async function cancel(next: string) {
      await expect(hail).toHaveText("海韵教学园 · 乘车 下一站 " + next);
      for (const [width, height] of [
        [320, 480],
        [320, 330],
        [390, 360],
        [420, 280],
        [480, 255],
        [667, 275],
        [844, 390],
        [390, 844],
      ] as const) {
        await page.setViewportSize({ width, height });
        const problems = await hail.evaluate((el) => {
          const b = el.getBoundingClientRect();
          const bad: string[] = [];
          if (b.top < 0 || b.left < 0 || b.bottom > innerHeight || b.right > innerWidth)
            bad.push("off screen");
          if (b.height < 44 || el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight)
            bad.push("small or clipped");
          for (const id of [
            "#notice",
            "#stick",
            "#target",
            "#actions",
            "#place",
            "#mapButton",
            ".tools",
          ]) {
            const other = document.querySelector(id)!;
            const q = other.getBoundingClientRect();
            if (
              q.width &&
              q.height &&
              q.left < b.right &&
              q.top < b.bottom &&
              q.right > b.left &&
              q.bottom > b.top
            )
              bad.push(id);
          }
          return bad;
        });
        expect(problems, next + " " + width + " × " + height).toEqual([]);
      }
      await hail.tap();
      await expect(page.locator("#rideTicket .rideLine b").last()).toHaveText(next);
      await page.locator("#rideCancel").tap();
      await expect(page.locator("#rideTicket")).toHaveCount(0);
      await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
    }
    await cancel("三家村");
    await at(a);
    await move("w", -length);
    await at(b);
    await cancel("海韵学生公寓");
    await at(b);
    await move("s", 0);
    await expect(hail).toHaveText("海韵教学园 · 乘车 下一站 三家村");
    await at(a);
  });
});
