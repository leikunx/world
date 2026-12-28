import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { distance, Game } from "../src/pages/home/game";
import { haiyunChair, haiyunCounter, haiyunTrayPath } from "../src/pages/home/haiyun-table";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

// The archived foot position at the right arch (19-rightentry-leg.json).
const entry = { x: 1083.8, z: -336.59, yaw: 0 };
const doorX = 1084.25;
const frontAisleZ = -344.15;
const counterBend = haiyunTrayPath[1]!;
const windowBend = haiyunTrayPath[2]!;

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      player: { ...game.player },
      roomView: game.roomView,
      height: game.height,
      walking: game.walkingOnGround,
      seated: game.seated,
      biking: game.biking,
      flying: game.flying,
      relocations: game.relocations,
      passport: localStorage.getItem("siming.passport.v1"),
      status: document.getElementById("haiyunDiningStatus")?.textContent ?? "",
      save: game.snapshot(),
    };
  });
}

async function shot(page: Page, info: TestInfo, name: string) {
  const path = info.outputPath(name + ".jpg");
  await page.screenshot({ path, quality: 90, scale: "css" });
  await info.attach(name, { path, contentType: "image/jpeg" });
}

async function checkCarrying(page: Page) {
  const notice = page.locator("#notice");
  const before = await observe(page);
  await expect(page.locator("#bike")).toBeHidden();
  await expect(page.locator("#flight")).toBeHidden();
  for (const key of ["b", "f"]) {
    await expect(notice).toBeHidden({ timeout: 8500 });
    await page.keyboard.press(key);
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("室内");
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
    const after = await observe(page);
    expect(after).toMatchObject({
      walking: true,
      biking: false,
      flying: false,
      seated: false,
      relocations: before.relocations,
      status: before.status,
    });
    expect(distance(after.player, before.player)).toBeLessThan(0.03);
  }
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏触控" : "桌面键鼠", () => {
    test.use({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 800 },
    });

    test("19 · 一期食堂右门进一楼，从窗口取餐到靠窗落座并起身收盘", async ({ page }, info) => {
      test.setTimeout(150000);
      await seedSave(page, { ...new Game().snapshot(), player: entry, view: entry.yaw });
      await page.addInitScript(() =>
        localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
      );
      await page.goto("/?prefetch=0&quality=" + (touch ? "low" : "high"));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 50000,
      });
      await expect(page.locator("#onlineOpen")).toHaveText("单人");
      const action = page.locator("#haiyunDiningAction");
      const status = page.locator("#haiyunDiningStatus");
      const stand = page.locator("#haiyunDiningStand");
      const cancel = page.locator("#haiyunDiningCancel");
      const activate = (control: Locator) => (touch ? control.tap() : control.click());
      const interact = async (label: string) => {
        await expect(action).toHaveText(label, { timeout: 12000 });
        await expect(action).toBeVisible();
        if (touch) await action.tap();
        else await page.keyboard.press("e");
      };
      const poses: Record<string, Awaited<ReturnType<typeof observe>>> = {};
      const note = async (name: string) => (poses[name] = await observe(page));
      const walk = await walkControls(page, { x: 0, z: 0, yaw: 0 }, touch);
      const move = (key: Parameters<typeof walk>[0], target: number) => {
        const lateral = key === "a" || key === "d";
        const sign = key === "d" || key === "s" ? 1 : -1;
        // The thumbstick's half tilt brakes sooner than a held movement key.
        const pad = touch && lateral ? 0.15 : -0.15;
        return test.step(`步行 ${key.toUpperCase()} 至 ${target}`, async () => {
          await walk(key, target + sign * pad);
          await note(`${key}-${target}`);
        });
      };
      const start = await note("right-door");
      expect(distance(start.player, entry)).toBeLessThan(0.3);
      expect(start.walking).toBe(true);
      await expect(action).toBeHidden();
      try {
        await shot(page, info, "01-reviewed-right-door");
        await move("d", doorX);
        await move("w", frontAisleZ);
        await note("first-hall");
        await move("a", counterBend.x);
        await move("w", counterBend.z);
        await move("d", haiyunCounter.x);
        await move("w", haiyunCounter.z);
        const atCounter = await note("order-window");
        expect(distance(atCounter.player, haiyunCounter)).toBeLessThan(0.5);
        await interact("游戏点餐");

        const menu = page.getByRole("dialog", { name: "海韵一期餐厅 · 游戏点餐" });
        await expect(menu).toBeVisible();
        await expect(menu).toContainText(/一楼窗口.*模拟餐单.*无需付款/);
        const dish = touch ? "面食套餐" : "米饭套餐";
        const choice = menu.getByRole("radio", { name: dish, exact: true });
        if (touch) await menu.getByText(dish, { exact: true }).tap();
        else await choice.check();
        await expect(choice).toBeChecked();
        await shot(page, info, "02-simulated-menu");
        await activate(menu.getByRole("button", { name: "选好，取餐", exact: true }));
        await expect(menu).toBeHidden();
        await expect(cancel).toBeVisible();
        await expect(status).toContainText(/取餐|端盘|托盘/);
        await note("carrying");
        await checkCarrying(page);
        await shot(page, info, "03-carrying-tray");

        await move("s", counterBend.z);
        await move("a", windowBend.x);
        await move("s", windowBend.z);
        await move("d", haiyunChair.approach.x);
        const aisle = await note("window-aisle");
        expect(distance(aisle.player, haiyunChair.approach)).toBeLessThan(0.42);
        await interact("靠窗坐下");
        await expect(action).toHaveText("用餐");
        await expect(page.locator("#bike")).toBeHidden();
        await expect(page.locator("#flight")).toBeHidden();
        const seated = await note("seated");
        expect(seated).toMatchObject({ seated: true, roomView: true });
        expect(distance(seated.player, haiyunChair)).toBeLessThan(0.02);
        expect(seated.height).toBeCloseTo(haiyunChair.y, 2);
        expect(seated.save.player).toEqual(aisle.player);
        await expect.poll(async () => (await stored(page))?.state?.player).toEqual(aisle.player);
        await shot(page, info, "04-window-seat");

        await interact("用餐");
        await expect(status).toContainText("用餐完毕");
        await expect(stand).toHaveText("起身收盘");
        expect((await note("eaten")).player).toEqual(seated.player);
        await shot(page, info, "05-finished-meal");
        await activate(stand);
        await expect(stand).toBeHidden();
        await expect(cancel).toBeHidden();
        const standing = await note("standing");
        expect(standing).toMatchObject({ seated: false, walking: true });
        expect(standing.player).toEqual(aisle.player);
        expect(standing.save.player).toEqual(aisle.player);
        await expect
          .poll(async () => (await stored(page))?.state)
          .toMatchObject({
            player: aisle.player,
            visited: start.save.visited,
          });
        await shot(page, info, "06-standing-aisle");
        for (const [name, sample] of Object.entries(poses)) {
          // Standing restores the saved safe aisle and invalidates the camera's old position.
          expect(sample.relocations).toBe(start.relocations + (name === "standing" ? 1 : 0));
          expect(sample.save.visited).toEqual(start.save.visited);
          expect(sample.passport).toBe(start.passport);
        }
      } finally {
        await info.attach("haiyun-meal-poses-and-saves", {
          body: JSON.stringify({ poses, persisted: await stored(page) }, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
