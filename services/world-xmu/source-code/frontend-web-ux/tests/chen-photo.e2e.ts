import { expect, test, type Page } from "@playwright/test";
import type { PerspectiveCamera } from "three";
import { chenCenter, chenWalk } from "../src/pages/home/chen-plaza";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { seedSave } from "./local-progress";

declare global {
  interface Window {
    walkCamera: PerspectiveCamera;
  }
}

type Point = [number, number, number];
const ground = terrainHeight(chenCenter.x, chenCenter.z);

async function expectFramed(page: Page, points: Point[]) {
  await expect
    .poll(() =>
      page.evaluate(
        ({ center, ground, points }) => {
          const camera = window.walkCamera;
          if (!camera || camera.zoom !== 1) return false;
          const top = document.querySelector("#photoTools")!.getBoundingClientRect().bottom;
          const bottom = document.querySelector("#lenses")!.getBoundingClientRect().top;
          const up = camera.position.clone().set(0, 1, 0);
          return points.every(([x, y, z]) => {
            const point = camera.position.clone().set(x, y, z).applyAxisAngle(up, center.yaw);
            point.add(camera.position.clone().set(center.x, ground, center.z)).project(camera);
            const px = ((point.x + 1) * innerWidth) / 2;
            const py = ((1 - point.y) * innerHeight) / 2;
            return px > 8 && px < innerWidth - 8 && py > top + 8 && py < bottom - 8;
          });
        },
        { center: chenCenter, ground, points },
      ),
    )
    .toBe(true);
}

async function expectCounter(page: Page, name: string, count: string) {
  const caption = page.locator("#caption");
  await expect(caption).toContainText(count);
  const visible = await caption.evaluate((element) => {
    const range = document.createRange();
    range.selectNode(element.firstChild!);
    const counter = range.getBoundingClientRect();
    return {
      content: getComputedStyle(element, "::before").content,
      fits:
        counter.right <= element.getBoundingClientRect().right + 1 &&
        (window.innerWidth > 480 || element.scrollWidth <= element.clientWidth),
    };
  });
  expect(visible.content).toContain(name);
  expect(visible.fits).toBe(true);
}

for (const { name, mobile, viewport } of [
  { name: "desktop", mobile: false, viewport: { width: 1440, height: 900 } },
  { name: "phone", mobile: true, viewport: { width: 390, height: 777 } },
  { name: "narrow", mobile: true, viewport: { width: 320, height: 480 } },
]) {
  test.describe(name, () => {
    test.use({ viewport, isMobile: mobile, hasTouch: mobile });
    test("02-C · reads the plinth and frames the whole statue from the red flowerbed", async ({
      page,
    }, info) => {
      test.setTimeout(65000);
      const game = new Game();
      expect(game.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)).toBe(true);
      await seedSave(page, game.snapshot());
      await page.goto("/?quality=high");
      const world = page.locator("#world");
      const target = page.locator('#target[data-route="inscription"]');
      await expect(target).toBeVisible({ timeout: 45000 });
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 30000 });
      await expect(world).toHaveAttribute("data-quality", mobile ? "mobile" : "high");
      if (!mobile)
        await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 30000 });
      await expect(world).toHaveAttribute("data-chen-jiageng", "ready", { timeout: 30000 });
      const before = await page.evaluate(() => window.game.snapshot());

      if (mobile) await target.tap();
      else await page.keyboard.press("g");
      await expectCounter(page, "特写", "2 / 2");
      const zoom = page.locator("#photoZoom");
      await expect(zoom).toHaveValue("1");
      await expectFramed(page, [
        [-0.39, 2.464, 1.058],
        [0.39, 2.464, 1.058],
        [-0.32, 2.16, 1.058],
        [0.32, 2.16, 1.058],
        [-0.47, 1.73, 1.058],
        [0.48, 1.73, 1.058],
        [-0.47, 1.237, 1.058],
        [0.48, 1.237, 1.058],
      ]);
      await page.screenshot({ path: info.outputPath(name + "-inscription.png") });
      await zoom.press("End");
      await expect(zoom).toHaveValue("3");
      await page.locator("#resetPhoto").click();
      await expect(zoom).toHaveValue("1");

      await page.locator("#plinth").click();
      await expectCounter(page, "校园取景", "6 / 16");
      const bed: Point[] = Array.from({ length: 36 }, (_, index) => {
        const angle = (index * Math.PI) / 18;
        return [4.9 * Math.sin(angle), 0.12, 4.9 * Math.cos(angle)];
      });
      await expectFramed(page, [[0, 6.625, 0.61], ...bed]);
      await page.screenshot({ path: info.outputPath(name + "-full-statue.png") });
      await page.locator("#endView").click();
      await expect(target).toBeVisible();
      expect(await page.evaluate(() => window.game.snapshot())).toEqual(before);
    });
  });
}
