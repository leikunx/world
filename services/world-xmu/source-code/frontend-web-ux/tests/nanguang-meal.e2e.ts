import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { canteen } from "../src/pages/home/nanguang-plan";
import { nanguangChairs } from "../src/pages/home/nanguang-seat";
import { walkControls } from "./walk-controls";

const entry = -3;
const crossAisle = -16.1;
const counterV = -39.35;
// Leave enough room for the 0.34 m walking radius past the table ends
// when the joystick is released just before the lateral target.
const windowAisle = -8.02;
const windowSeatV = -25.72;
const deltaAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

function observe(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    const m = walkCamera.matrixWorld.elements;
    const saved = game.snapshot();
    return {
      ...game.player,
      height: game.height,
      floor: game.footSupport?.floor ?? (game.seated ? (saved.walkLevel ?? 1) : undefined),
      seated: game.seated,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      view: game.view,
      pitch: game.pitch,
      savedPlayer: saved.player,
      camera: {
        x: walkCamera.position.x,
        y: walkCamera.position.y,
        z: walkCamera.position.z,
        yaw: Math.atan2(-m[8]!, m[10]!),
        pitch: Math.atan2(m[9]!, Math.hypot(m[8]!, m[10]!)),
      },
    };
  });
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 88 });
}

async function lookAt(page: Page, touch: boolean, yaw: number, pitch: number) {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width * 0.5);
  const y = Math.round(height * 0.43);
  const start = await observe(page);
  const dx = Math.round(deltaAngle(yaw - start.view) / 0.0075) * (touch ? 1 : -1);
  const dy = Math.round((pitch - start.pitch) / 0.005);
  const passes = Math.max(
    1,
    Math.ceil(Math.abs(dx) / (width * 0.22)),
    Math.ceil(Math.abs(dy) / (height * 0.21)),
  );
  const session = touch ? await page.context().newCDPSession(page) : undefined;
  try {
    for (let i = 0; i < passes; i++) {
      const endX = x + Math.round(((i + 1) * dx) / passes) - Math.round((i * dx) / passes);
      const endY = y + Math.round(((i + 1) * dy) / passes) - Math.round((i * dy) / passes);
      if (session) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y }],
        });
        try {
          await session.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: endX, y: endY }],
          });
        } finally {
          await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        }
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        try {
          await page.mouse.move(endX, endY);
        } finally {
          await page.mouse.up();
        }
      }
    }
  } finally {
    await session?.detach();
  }

  await expect
    .poll(async () => {
      const { camera } = await observe(page);
      return Math.hypot(deltaAngle(camera.yaw - yaw), camera.pitch - pitch);
    })
    .toBeLessThan(0.035);
}

for (const [floor, dish, touch] of [
  [1, "大众菜", true],
  [2, "面食", false],
] as const) {
  test.describe(touch ? "竖屏触控" : "桌面键鼠", () => {
    test.use({
      viewport: touch ? { width: 390, height: 844 } : { width: 1360, height: 800 },
      hasTouch: touch,
      isMobile: touch,
    });

    test(`13-C 南光餐厅 ${floor} 楼 · 点餐、取餐、靠窗用餐并原路离开`, async ({ page }, info) => {
      test.setTimeout(210000);
      await page.goto("/?prefetch=0&quality=balanced&place=" + encodeURIComponent("南光餐厅"));
      const press = (selector: string) => (touch ? page.tap(selector) : page.click(selector));
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      await press("#visitSite");
      await expect(page.locator("#location")).toHaveText("南光餐厅");
      const walk = await walkControls(page, canteen, touch);
      const move = (key: Parameters<typeof walk>[0], to: number) =>
        test.step(`步行 ${key} 到 ${to}`, async () => {
          try {
            await walk(key, to);
          } catch (error) {
            await info.attach("blocked-walk", {
              body: JSON.stringify({ key, to, pose: await observe(page) }, null, 2),
              contentType: "application/json",
            });
            throw error;
          }
        });
      const action = page.locator("#nanguangMealAction");
      const status = page.locator("#nanguangMealStatus");
      const interact = async (label: string) => {
        await expect(action).toHaveText(label);
        await expect(action).toBeVisible();
        if (touch) await action.tap();
        else await page.keyboard.press("e");
      };
      const poses: Record<string, Awaited<ReturnType<typeof observe>>> = {};
      const note = async (name: string) => (poses[name] = await observe(page));
      const start = await note("street");
      expect(start).toMatchObject({ walking: true, floor: undefined });
      await expect(action).toBeHidden();

      await move("w", entry);
      if (floor === 2) {
        await move("w", -13.55);
        await note("stair-landing");
        await move("d", 3.6);
        await move("s", -4.3);
        await move("a", -3.1);
      } else await move("a", -3.36);
      await move("w", crossAisle);
      expect((await note("dining-entrance")).floor).toBe(floor);
      await move("d", 0);
      await move("w", counterV);
      await move("a", -1.13);
      expect((await note("order-window")).floor).toBe(floor);
      await expect(action).toHaveAttribute("aria-keyshortcuts", "E");
      await shot(page, info, "order-window");
      await interact("看菜单");

      const menu = page.getByRole("dialog", { name: "南光餐厅 · 游戏模拟菜单" });
      await expect(menu).toBeVisible();
      await expect(menu).toContainText(`${floor} 楼窗口`);
      await expect(menu).toContainText("无需付款");
      const submit = menu.getByRole("button", { name: "点餐" });
      await expect(submit).toBeDisabled();
      const choice = menu.getByRole("radio", { name: dish, exact: true });
      if (touch) await choice.tap();
      else await choice.check();
      await expect(choice).toBeChecked();
      await shot(page, info, "simulation-menu");
      if (touch) await submit.tap();
      else await submit.click();
      await expect(menu).toBeHidden();
      await expect(status).toHaveText(`到 ${floor} 楼「${dish}」右侧取餐`);
      await expect(action).toBeHidden();

      await move("d", 1.13);
      await note("pickup-window");
      await interact("取餐");
      await expect(status).toContainText("已取餐");
      await move("a", windowAisle);
      await move("s", windowSeatV);
      const aisle = await note("window-aisle");
      await shot(page, info, "window-aisle");
      await interact("靠窗坐下");

      const chair = nanguangChairs[floor - 1]!;
      await expect(action).toHaveText("用餐");
      await expect(status).toHaveText(`托盘 · ${dish}`);
      await expect
        .poll(async () => {
          const { camera } = await observe(page);
          return Math.hypot(
            deltaAngle(camera.yaw - chair.windowYaw),
            camera.pitch - chair.windowPitch,
          );
        })
        .toBeLessThan(0.035);
      const seated = await note("seated-window");
      expect(seated).toMatchObject({ seated: true, floor, relocations: start.relocations });
      expect(Math.hypot(seated.x - chair.x, seated.z - chair.z)).toBeLessThan(0.03);
      expect(seated.height).toBeCloseTo(chair.y, 2);
      expect(seated.camera.y).toBeCloseTo(chair.y + 1.22, 2);
      expect(seated.savedPlayer).toEqual(aisle.savedPlayer);
      await shot(page, info, "seated-window");

      const trayX = chair.table.x - seated.camera.x;
      const trayZ = chair.table.z - seated.camera.z;
      const trayYaw = Math.atan2(trayX, -trayZ);
      const trayPitch = Math.atan2(
        seated.camera.y - chair.table.y - 0.04,
        Math.hypot(trayX, trayZ),
      );
      await lookAt(page, touch, trayYaw, trayPitch);
      const looked = await note("seated-tray");
      expect(Math.abs(deltaAngle(looked.camera.yaw - seated.camera.yaw))).toBeGreaterThan(0.18);
      expect(looked).toMatchObject({ x: seated.x, z: seated.z, seated: true });
      expect(looked.savedPlayer).toEqual(aisle.savedPlayer);
      await shot(page, info, "seated-tray");

      await interact("用餐");
      await expect(status).toHaveText("用餐结束");
      await interact("起身");
      const standing = await note("standing");
      expect(standing).toMatchObject({
        seated: false,
        walking: true,
        floor,
        relocations: seated.relocations + 1,
      });
      expect(Math.hypot(standing.x - aisle.x, standing.z - aisle.z)).toBeLessThan(0.03);
      expect(Math.abs(deltaAngle(standing.view - aisle.view))).toBeLessThan(0.03);
      expect(standing.pitch).toBeCloseTo(aisle.pitch, 2);
      await expect(status).toHaveText(floor === 1 ? "沿出口标识步行离开" : "沿楼梯到一楼出口");

      // Continue to the front landing before crossing the room. The
      // partition at the head of the stairwell blocks a direct crossing.
      if (floor === 2) {
        await move("s", -4.3);
        await move("d", 3.6);
        await move("w", -13.55);
        await note("return-stair-landing");
        await move("a", 0);
      } else {
        await move("s", entry);
        await move("d", 0);
      }
      await move("s", 7);
      const street = await note("street-return");
      expect(street).toMatchObject({
        walking: true,
        floor: undefined,
        relocations: standing.relocations,
      });
      expect(Math.hypot(street.x - start.x, street.z - start.z)).toBeLessThan(4);
      await expect(action).toBeHidden();
      await expect(status).toBeHidden();
      await shot(page, info, "street-return");
      await info.attach("nanguang-meal-poses", {
        body: JSON.stringify(poses, null, 2),
        contentType: "application/json",
      });
    });
  });
}
