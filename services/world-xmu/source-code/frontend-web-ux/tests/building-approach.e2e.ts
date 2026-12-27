import { expect, test, type Page } from "@playwright/test";
import type { PerspectiveCamera } from "three";
import {
  zhongMingxuanEntrance,
  zuyingEntrance,
  zuyingFrame,
} from "../src/pages/home/building-approach";
import { Game } from "../src/pages/home/game";
import { along, type Front } from "../src/pages/home/public-places";
import { seedSave } from "./local-progress";
import { walkControls } from "./walk-controls";

declare global {
  interface Window {
    walkCamera: PerspectiveCamera;
  }
}

async function startWalk(page: Page, frame: Front, x: number, z: number) {
  const game = new Game();
  expect(game.walkTo({ x, z }, -frame.yaw)).toBe(true);
  await seedSave(page, game.snapshot());
  await page.goto("/?quality=balanced");
  await page.waitForFunction(() => performance.getEntriesByName("xmu-playable").length);
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  return walkControls(page, frame, false);
}

test("025 · the name follows both walks to the closed glass and the eyes stay back", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 1360, height: 800 });
  const [x, z, yaw] = zuyingFrame;
  const frame = { x, z, yaw };
  const [startX, startZ] = zuyingEntrance.walk;
  const move = await startWalk(page, frame, startX!, startZ!);
  const location = page.locator("#location");
  const name = "祖营楼（嘉庚四）";
  await expect(location).toHaveText(name);
  for (let pass = 0; pass < 2; pass++) {
    await move("w", 2.65);
    await expect(location).toHaveText(name);
    await expect(page.locator("#english")).toContainText("楼梯");
    if (pass === 0) await page.keyboard.press("v");
    await expect(page.locator("#perspective")).toContainText("第三人称");
    await page.keyboard.down("w");
    try {
      await page.waitForFunction(({ x, z, yaw }) => {
        const player = window.game.player;
        return (player.x - x) * Math.sin(yaw) + (player.z - z) * Math.cos(yaw) < 1.99;
      }, frame);
    } finally {
      await page.keyboard.up("w");
    }
    const eye = await page.evaluate(({ x, z, yaw }) => {
      const camera = window.walkCamera;
      return (camera.position.x - x) * Math.sin(yaw) + (camera.position.z - z) * Math.cos(yaw);
    }, frame);
    // The front of the modeled handles is at local +1.848 m.
    expect(eye - 1.848).toBeGreaterThanOrEqual(1.19);
    await expect(location).toHaveText(name);
    await move("s", 5.7);
    await expect(location).toHaveText(name);
  }
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill("祖营楼");
  await page.locator("#birdList button").first().click();
  await expect(page.locator("#birdKind")).toContainText("仅外观");
});

test("024 · the approach leads through the central entrance and upstairs to room 202", async ({
  page,
}) => {
  test.setTimeout(90000);
  const frame = zhongMingxuanEntrance;
  const [x, z] = along(frame, 0, frame.approach);
  const move = await startWalk(page, frame, x, z);
  await expect(page.locator("#location")).toHaveText("钟铭选楼（嘉庚五）");
  await move("w", 0.8);
  await expect(page.locator("#english")).toContainText("楼梯");
  await move("w", -1.72);
  await expect(page.locator("#location")).toHaveText("钟铭选楼");
  await expect(page.locator("#english")).toContainText("1 楼");
  await move("w", -11.13);
  await expect(page.locator("#english")).toContainText("2 楼");
  await move("a", -8.4);
  await expect(page.locator("#english")).toContainText("202 教室");
  await expect(page.locator("#target")).toContainText("经济学原理");
});
