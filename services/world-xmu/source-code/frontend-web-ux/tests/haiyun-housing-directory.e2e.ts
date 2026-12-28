import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { northMeeting } from "../src/pages/home/north-meetings";
import { seedSave } from "./local-progress";

const aerial = "/?prefetch=0&place=" + encodeURIComponent("思明鸟瞰");
const phaseTwo = new Set([6, 10, 11, 12]);
const building = (number: number) => ({
  key: "north-" + (number - 1),
  name: (phaseTwo.has(number) ? "海韵教工住宅二期" : "海韵北区教工住宅") + " · 游戏楼号 " + number,
});
const homeEight = building(8);
const homeFour = building(4);
const housingGate = { x: 905.61, z: -244.71, yaw: -0.646 };
const streetBetweenFourAndFive = { x: 922.16, z: -314.87, yaw: -0.1851692 };
const rearOfEight = { x: 847.65, z: -293.24, yaw: -3.7458545 };

const search = (page: Page) => page.getByRole("searchbox", { name: "搜索校园地点" });
const result = (page: Page, key: string) => page.locator(`#birdList button[data-key="${key}"]`);
const markButton = (page: Page) => page.locator("#stampNow");

const marks = (page: Page) =>
  page.evaluate(() => {
    const book = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((book.marks ?? []) as { site: string }[]).map((mark) => mark.site).sort();
  });

async function offlinePassport(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
}

async function startWalk(page: Page, player: { x: number; z: number; yaw: number }) {
  await offlinePassport(page);
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw, pitch: -0.08 });
  await page.goto("/?prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 20000 });
  const initial = await page.evaluate(() => ({
    ...window.game.player,
    relocations: window.game.relocations,
  }));
  expect(Math.hypot(initial.x - player.x, initial.z - player.z)).toBeLessThan(0.3);
  return initial;
}

async function expectPorch(page: Page, number: number, info: TestInfo) {
  const { x, z, lookX, lookZ } = northMeeting(number - 1)!;
  const sample = () =>
    page.evaluate(
      ({ lookX, lookZ }) => {
        const { game, walkCamera } = window;
        const { x, z } = game.player;
        const eye = walkCamera.position;
        const direction = walkCamera.getWorldDirection(eye.clone());
        const dx = lookX - eye.x;
        const dz = lookZ - eye.z;
        return {
          x,
          z,
          walking: game.walkingOnGround,
          underground: game.underground,
          indoorFloor: game.footSupport?.floor ?? 0,
          blocked: game.solid(x, z, 0.34),
          relocations: game.relocations,
          alignment:
            (direction.x * dx + direction.z * dz) /
            (Math.hypot(direction.x, direction.z) * Math.hypot(dx, dz)),
        };
      },
      { lookX, lookZ },
    );
  await expect.poll(async () => (await sample()).alignment).toBeGreaterThan(0.88);
  const arrival = await sample();
  expect(Math.hypot(arrival.x - x, arrival.z - z)).toBeLessThan(1);
  expect(arrival).toMatchObject({
    walking: true,
    underground: false,
    indoorFloor: 0,
    blocked: false,
  });
  await info.attach("porch-" + number, {
    body: JSON.stringify(arrival),
    contentType: "application/json",
  });
  await page.screenshot({ path: info.outputPath("porch-" + number + ".png"), scale: "css" });
  return arrival;
}

test.describe("Haiyun map and passport", () => {
  test.use({ viewport: { width: 920, height: 544 } });

  test("finds each game building number and keeps gate and area aliases distinct", async ({
    page,
  }) => {
    test.setTimeout(65000);
    await offlinePassport(page);
    await page.goto(aerial);
    await expect(page.locator("#bird")).toBeVisible();
    for (let number = 1; number <= 13; number++) {
      const entry = building(number);
      await search(page).fill(entry.name);
      await expect(result(page, entry.key)).toHaveCount(1);
      await expect(result(page, entry.key)).toContainText(entry.name);
    }
    for (const { key, name, queries } of [
      { ...homeEight, queries: ["海韵北区 · 8", "海韵北区8"] },
      { ...building(6), queries: ["海韵北区 · 6", "海韵北区6"] },
      {
        key: "g-apartments-west",
        name: "海韵学生公寓西门",
        queries: ["海韵学生公寓西门", "学生公寓西门", "公寓西门"],
      },
      {
        key: "g-north",
        name: "海韵北区住宅门",
        queries: ["海韵北区住宅门", "海韵北区门", "教工住宿区门"],
      },
      { key: "门线-P253", name: "海韵教工住宅二期西里车道门", queries: ["西里车道门", "P253"] },
      { key: "b392915", name: "海韵学生公寓大门", queries: ["学生公寓主入口"] },
      {
        key: "haiyun-housing-phase-2",
        name: "海韵教工住宅二期",
        queries: ["海韵教工住宅二期", "海韵二期"],
      },
    ]) {
      for (const query of queries) {
        await search(page).fill(query);
        await expect(result(page, key)).toContainText(name);
      }
      await result(page, key).click();
      await expect(page.locator("#birdName")).toHaveText(name);
    }
    await search(page).fill("海韵二期");
    await expect(result(page, "p389992")).toContainText("海韵二期餐厅");
    await search(page).fill("海韵公寓");
    await expect(page.locator("#birdList button").first()).toHaveAttribute("data-key", "stop-17");
    await expect(result(page, "stop-17")).toHaveText("海韵学生公寓生活区宿舍 · 生活区 · 主入口外");
    expect(await marks(page)).toEqual([]);
  });

  test("follows the shared number 8 from the north gate and stamps only its porch", async ({
    page,
  }, info) => {
    test.setTimeout(110000);
    const initial = await startWalk(page, housingGate);
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await search(page).fill("海韵北区 · 8");
    await result(page, homeEight.key).click();
    await expect(page.locator("#birdName")).toHaveText(homeEight.name);
    await page.locator("#birdPoint").click();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
    await expect(target).toContainText(homeEight.name);
    await page.keyboard.press("g");
    await expect(target).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      await expect(page.locator("#notice")).toContainText(homeEight.name, { timeout: 35000 });
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
    await expect(target).toHaveAttribute("data-route", "");
    const arrival = await expectPorch(page, 8, info);
    expect(arrival.relocations).toBe(initial.relocations);
    await expect(page.locator("#location")).not.toContainText("学生公寓");
    expect(await marks(page)).toEqual([]);
    await expect(markButton(page)).toHaveAccessibleName("打卡 · " + homeEight.name);
    await markButton(page).click();
    await expect.poll(() => marks(page)).toEqual([homeEight.key]);
  });

  test("the door of building 4 takes precedence over the windows of building 5", async ({
    page,
  }, info) => {
    test.setTimeout(65000);
    const initial = await startWalk(page, streetBetweenFourAndFive);
    const stamp = markButton(page);
    await expect(stamp).toHaveAccessibleName("打卡 · " + homeFour.name);
    async function turn(from: number, to: number) {
      await page.mouse.move(from, 300);
      await page.mouse.down();
      try {
        await page.mouse.move(to, 300, { steps: 9 });
      } finally {
        await page.mouse.up();
      }
    }
    // Match the report's position and turn the actual camera across the street.
    await turn(220, 639);
    await expect(stamp).not.toHaveAccessibleName(/(?:游戏楼号 |北区 · )[45]$/);
    expect(await marks(page)).toEqual([]);
    await turn(639, 220);
    await expect(stamp).toHaveAccessibleName("打卡 · " + homeFour.name);
    await stamp.click();
    await expect.poll(() => marks(page)).toEqual([homeFour.key]);
    await expectPorch(page, 4, info);
    const player = await page.evaluate(() => window.game.player);
    expect(Math.hypot(player.x - initial.x, player.z - initial.z)).toBeLessThan(0.05);
  });

  test("building 8's rear windows do not award a housing or student stamp", async ({ page }) => {
    test.setTimeout(65000);
    await startWalk(page, rearOfEight);
    await expect(page.locator("#location")).not.toContainText("学生公寓");
    await expect(markButton(page)).toBeHidden();
    expect(await marks(page)).toEqual([]);
  });
});

test.describe("touch Haiyun directory", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("opens the phase two building 10 porch and keeps its original passport key", async ({
    page,
  }, info) => {
    test.setTimeout(90000);
    await offlinePassport(page);
    await page.goto(aerial);
    const homeTen = building(10);
    await search(page).fill(homeTen.name);
    await result(page, homeTen.key).tap();
    await expect(page.locator("#birdName")).toHaveText(homeTen.name);
    await page.locator("#birdWalk").tap();
    await expect(page.locator("#bird")).toBeHidden({ timeout: 45000 });
    await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 20000 });
    await expectPorch(page, 10, info);
    await expect.poll(() => marks(page)).toEqual([homeTen.key]);
  });
});
