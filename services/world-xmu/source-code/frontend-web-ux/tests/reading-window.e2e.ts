import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seatedEye } from "../src/pages/home/follow-camera";
import { readingChair, readingTargets, type ReadingView } from "../src/pages/home/reading-seat";
import { seedSave, stored } from "./local-progress";
import { walkControls } from "./walk-controls";

const door = { x: 1084, z: -271.3 };
const aisle = readingChair.approach;
const yaw = Math.atan2(aisle.x - door.x, door.z - aisle.z);
const visited = [0, 2, 11, 18];
const buttons = { window: "readingWindow", bears: "readingBears", shelf: "readingShelf" };

function state(page: Page) {
  return page.evaluate(() => {
    const { game, walkCamera } = window;
    return {
      player: { ...game.player },
      view: game.view,
      pitch: game.pitch,
      roomView: game.roomView,
      seated: game.seated,
      walking: game.walkingOnGround,
      relocations: game.relocations,
      camera: walkCamera.position.toArray(),
    };
  });
}

type State = Awaited<ReturnType<typeof state>>;

async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 55000,
  });
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await page.waitForFunction(() => window.game.speed === 0);
}

async function action(page: Page, touch: boolean, id: string, key?: string) {
  const button = page.locator(`#${id}`);
  await expect(button).toBeVisible();
  if (touch) await button.tap();
  else if (key) await page.keyboard.press(key);
  else await button.click();
}

async function framed(page: Page, view: ReadingView) {
  const target = readingTargets[view];
  await page.waitForFunction(
    ({ eye, target }) => {
      const { game, walkCamera: camera } = window;
      if (!game.seated) return false;
      if (
        Math.hypot(
          camera.position.x - eye.x,
          camera.position.y - eye.y,
          camera.position.z - eye.z,
        ) > 0.06
      )
        return false;
      const screen = camera.position.clone().set(target.x, target.y, target.z).project(camera);
      return Math.hypot(screen.x, screen.y) < 0.04 && Math.abs(screen.z) < 1;
    },
    { eye: { x: readingChair.x, y: readingChair.y + seatedEye, z: readingChair.z }, target },
    { timeout: 8000 },
  );
}

function capture(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 92, scale: "css" });
}

for (const touch of [false, true]) {
  test.describe(touch ? "触屏" : "桌面", () => {
    test.use(
      touch
        ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }
        : { viewport: { width: 1124, height: 662 } },
    );

    test("19 · 步行到分馆窗边，落座看窗外、小熊和专架，起身及读档回到原位", async ({
      page,
    }, info) => {
      test.setTimeout(120000);
      const poses: Record<string, State> = {};
      const sit = page.locator("#readingSit");
      const stand = page.locator("#readingStand");
      try {
        await seedSave(page, {
          ...new Game().snapshot(),
          player: { ...door, yaw },
          view: yaw,
          pitch: -0.1,
          roomView: true,
          visited,
        });
        await page.addInitScript(() =>
          localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
        );
        await page.goto("/?prefetch=0&quality=balanced");
        await ready(page);
        await expect(sit).toBeHidden();
        await expect(stand).toBeHidden();
        poses.door = await state(page);
        expect(poses.door).toMatchObject({ player: door, roomView: true, seated: false });

        const move = await walkControls(page, { ...aisle, yaw: -yaw }, touch);
        await move("w", 0);
        await expect(sit).toBeVisible();
        await expect(sit).toContainText("坐到窗边");
        poses.aisle = await state(page);
        const { player, view, pitch, roomView, relocations } = poses.aisle;
        expect(Math.hypot(player.x - aisle.x, player.z - aisle.z)).toBeLessThan(0.42);
        expect(Math.hypot(player.x - door.x, player.z - door.z)).toBeGreaterThan(3.5);
        expect(relocations).toBe(poses.door.relocations);
        await capture(page, info, "01-window-seat-approach");
        const progress = await page.evaluate(() => [...window.game.visited]);
        expect(progress).toEqual(expect.arrayContaining(visited));
        expect(roomView).toBe(true);
        const walkingSnapshot = { player, view, pitch, roomView, visited: progress };
        const savedState = () =>
          expect.poll(async () => (await stored(page))?.state, { timeout: 8500 });
        await savedState().toMatchObject(walkingSnapshot);

        await action(page, touch, "readingSit", "e");
        await expect(stand).toBeVisible();
        await expect(page.locator("#bike")).toBeHidden();
        await expect(page.locator("#flight")).toBeHidden();
        await expect(sit).toBeHidden();
        await framed(page, "window");
        for (const view of ["bears", "shelf", "window"] as const) {
          await action(page, touch, buttons[view]);
          await framed(page, view);
          poses[view] = await state(page);
          expect(poses[view]).toMatchObject({
            player: { x: readingChair.x, z: readingChair.z },
            seated: true,
            walking: false,
          });
          await capture(page, info, `02-seated-${view}`);
        }
        expect(await page.evaluate(() => window.game.snapshot())).toMatchObject(walkingSnapshot);

        await action(page, touch, "readingStand", "e");
        await expect(stand).toBeHidden();
        await expect(sit).toBeVisible();
        poses.stood = await state(page);
        expect(poses.stood).toMatchObject({
          player,
          view,
          pitch,
          roomView,
          seated: false,
          walking: true,
        });
        await capture(page, info, "03-stood-at-original-position");

        await action(page, touch, "readingSit", "e");
        await action(page, touch, buttons.shelf);
        await framed(page, "shelf");
        await savedState().toMatchObject(walkingSnapshot);
        const saved = (await stored(page))!.state!;
        expect(saved.version).toBe(1);
        await page.reload();
        await ready(page);
        await expect(sit).toBeVisible();
        await expect(stand).toBeHidden();
        await expect(page.locator("#readingShelf")).toBeHidden();
        poses.reloaded = await state(page);
        expect(poses.reloaded).toMatchObject({
          player,
          view,
          pitch,
          roomView: saved.roomView === true,
          seated: false,
          walking: true,
        });
        expect(await page.evaluate(() => [...window.game.visited])).toEqual(progress);
        await capture(page, info, "04-reloaded-at-original-position");
      } finally {
        await info.attach("poses", {
          body: JSON.stringify(poses, null, 2),
          contentType: "application/json",
        });
      }
    });
  });
}
