import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { furongHall } from "../src/pages/home/furong-court";
import {
  furongSupperStations as plan,
  furongSupperWorld,
} from "../src/pages/home/furong-supper-plan";
import { furongSupperChair } from "../src/pages/home/furong-supper-seat";
import { distance, Game } from "../src/pages/home/game";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

const aisleU = -6.94;
const exteriorV = 32;
const entrance = furongSupperWorld(aisleU, exteriorV);

function observe(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      player: { ...game.player },
      view: game.view,
      pitch: game.pitch,
      floor: game.footSupport?.floor,
      walking: game.walkingOnGround,
      seated: game.seated,
      relocations: game.relocations,
      savedPlayer: game.snapshot().player,
    };
  });
}

for (const touch of [false, true]) {
  test.describe(touch ? "竖屏触控" : "桌面键盘", () => {
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 800 },
      hasTouch: touch,
      isMobile: touch,
    });

    test("15-080 芙蓉餐厅一楼 · 模拟点餐、取餐、餐桌取景、用餐并步行离开", async ({
      page,
    }, info) => {
      test.setTimeout(150000);
      await seedSave(page, {
        ...new Game().snapshot(),
        player: { ...entrance, yaw: plan.orientation },
        view: plan.orientation,
        pitch: -0.065,
        daylight: 2,
      });
      await page.goto("/?prefetch=0&quality=balanced");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });

      const poses: Record<string, Awaited<ReturnType<typeof observe>>> = {};
      const note = async (name: string) => (poses[name] = await observe(page));
      const walk = await walkControls(page, furongHall, touch);
      const move = (key: Parameters<typeof walk>[0], to: number) =>
        test.step(`步行 ${key} 到 ${to}`, async () => {
          try {
            await walk(key, to);
          } catch (error) {
            await note("blocked-walk");
            throw error;
          }
        });
      const panel = page.locator("#furongSupper");
      const action = panel.locator("#furongSupperAction");
      const status = panel.locator("#furongSupperStatus");
      const photo = panel.getByRole("button", { name: "餐桌取景", exact: true });
      const interact = async (label: string) => {
        await expect(action).toHaveText(label);
        await expect(action).toBeVisible();
        if (touch) await action.tap();
        else await page.keyboard.press("e");
      };

      try {
        const start = await note("outside");
        expect(start).toMatchObject({ walking: true, floor: undefined });
        expect(distance(start.player, entrance)).toBeLessThan(0.3);
        await expect(panel).toBeHidden();

        await move("w", 12);
        await move("w", -6);
        await move("w", plan.order.v);
        await move("a", plan.order.u);
        expect((await note("order-window")).floor).toBe(1);
        await expect(status).toHaveText("一楼大众菜 · 游戏模拟夜宵");
        await interact("看菜单");

        const menu = page.getByRole("dialog", { name: "芙蓉餐厅 · 游戏模拟夜宵" });
        await expect(menu).toBeVisible();
        await expect(menu).toContainText("一份大众菜");
        await expect(menu).toContainText("无需付款。现实菜单和供餐时间待核。");
        const submit = menu.getByRole("button", { name: "点餐", exact: true });
        if (touch) await submit.tap();
        else await submit.press("Enter");
        await expect(menu).toBeHidden();
        await expect(status).toHaveText("到同一窗口右侧取餐");
        await expect(action).toBeHidden();

        await move("d", plan.collect.u);
        expect((await note("pickup-window")).floor).toBe(1);
        await interact("取餐");
        await expect(status).toHaveText("已取餐 · 到餐桌旁的绿圈");
        await move("d", aisleU);
        await move("s", plan.approach.v);
        await move("a", plan.approach.u);
        const aisle = await note("table-aisle");
        expect(aisle).toMatchObject({ walking: true, floor: 1, relocations: start.relocations });
        await interact("坐下");
        await expect(status).toHaveText("模拟夜宵 · 可用餐或取景");

        const seated = await note("seated");
        expect(seated).toMatchObject({ seated: true, relocations: aisle.relocations });
        expect(distance(seated.player, furongSupperChair)).toBeLessThan(0.03);
        expect(seated.savedPlayer).toEqual(aisle.player);
        await expect(photo).toBeVisible();
        const [download] = await Promise.all([
          page.waitForEvent("download", { timeout: 20000 }),
          touch ? photo.tap() : page.keyboard.press("p"),
        ]);
        expect(download.suggestedFilename()).toMatch(/^芙蓉餐厅.*\.png$/);
        const file = info.outputPath("furong-supper-table.png");
        await download.saveAs(file);
        const png = await readFile(file);
        expect(png.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        expect(png.readUInt32BE(16)).toBeGreaterThan(200);
        expect(png.readUInt32BE(20)).toBeGreaterThan(200);
        await info.attach("餐桌取景", { path: file, contentType: "image/png" });
        const photographed = await note("photographed");
        expect(photographed).toMatchObject({
          seated: true,
          player: seated.player,
          savedPlayer: aisle.player,
        });
        expect(photographed.pitch).toBeGreaterThan(seated.pitch);

        await interact("用餐");
        await expect(status).toHaveText("用餐中");
        await expect(status).toHaveText("用餐结束");
        await interact("起身");
        const standing = await note("standing");
        expect(standing).toMatchObject({
          seated: false,
          walking: true,
          floor: 1,
          relocations: seated.relocations + 1,
          player: aisle.player,
          view: aisle.view,
          pitch: aisle.pitch,
        });
        await expect(status).toHaveText("用餐结束 · 沿原路回一楼入口");

        await move("d", aisleU);
        await move("s", 7);
        await move("s", exteriorV);
        const outside = await note("outside-again");
        expect(outside).toMatchObject({
          walking: true,
          floor: undefined,
          relocations: standing.relocations,
        });
        expect(distance(outside.player, start.player)).toBeLessThan(1);
        await expect(panel).toBeHidden();
        await page.screenshot({ path: info.outputPath("furong-supper-exit.jpg"), quality: 88 });
      } finally {
        await info.attach("furong-supper-poses", {
          body: JSON.stringify(poses, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
