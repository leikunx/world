import { expect, test } from "@playwright/test";
import { beachPromenade, strandWay } from "../src/pages/home/hulishan-line";
import { seafrontTour } from "../src/pages/home/seafront-tour";

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use(
      touch
        ? {
            isMobile: true,
            hasTouch: true,
            viewport: { width: 390, height: 844 },
            deviceScaleFactor: 2,
          }
        : {},
    );
    test("从白城东端上栈道，绕过礁岸，桥上读档后原路折返", async ({ page }, info) => {
      test.setTimeout(110000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") errors.push("save traffic");
      });
      await page.goto("/?scene=baicheng-shore");
      const canvas = page.locator("#world");
      const hit = async (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      await expect(canvas).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
      await expect(page.locator("#placeStudy")).toHaveValue("scene-baicheng-shore");
      const shots = seafrontTour.chapters!;
      for (const [i, chapter] of shots.entries()) {
        await expect(page.locator("#caption")).toContainText(i + 1 + " / " + shots.length);
        await expect(page.locator("#sceneName")).toHaveText(chapter.name);
        await hit("#nextView");
      }
      await hit("#visitSite");
      await expect(page.locator("#hud")).toBeVisible();
      await expect(canvas).toHaveAttribute("data-travel", "walk");
      const [x1, , z1] = seafrontTour.views[0]!;
      const position = await page.evaluate(() => window.game.player);
      expect(Math.hypot(x1 - position.x, z1 - position.z)).toBeLessThan(0.4);
      const path = [[x1, z1], ...beachPromenade, [135.6, 709.4]] as [number, number][];
      const walk = async (start: number, end: number) => {
        const r = await page.evaluate(
          ({ start, end, path, way }) => {
            const g = window.game;
            const direction = Math.sign(end - start);
            let rise = 0;
            for (let i = start + direction; i !== end + direction; i += direction) {
              const [x, z] = path[i]!;
              const gap = () => Math.hypot(x - g.player.x, z - g.player.z);
              const limit = Math.ceil(23 * gap()) + 120;
              for (let j = 0; j < limit && gap() > 0.09; j++) {
                const y = g.height;
                g.view = Math.atan2(x - g.player.x, g.player.z - z);
                g.tick(1 / 60, 0, 1, true, false);
                rise = Math.max(rise, Math.abs(g.height - y));
                if (g.boating || g.flying || g.onRoof) throw Error("Lost walking surface " + i);
              }
              if (gap() > 0.09) throw Error("Blocked at " + i + " " + JSON.stringify(g.player));
              if (i > 1 && i < path.length - 2 && g.snapshot().bridgeId !== way)
                throw Error("Below deck at " + i);
            }
            g.speed = 0;
            return { rise, bridge: g.onBridge, y: g.height };
          },
          { start, end, path, way: strandWay },
        );
        expect(r.rise).toBeLessThan(0.18);
        return r;
      };
      const mid = await walk(0, 7);
      expect(mid.bridge).toBe(true);
      await expect(canvas).toHaveAttribute("data-surface", "bridge");
      await expect(page.locator("#location")).toHaveText("白城 · 胡里山栈道");
      await page.screenshot({ path: info.outputPath("between-rails.jpg") });
      await hit("#pause");
      await hit("#save");
      await expect(page.locator("#saveStatus")).toContainText("已保存");
      await page.goto("/");
      await expect(canvas).toHaveAttribute("data-surface", "bridge", { timeout: 45000 });
      expect(await page.evaluate(() => window.game.height)).toBeCloseTo(mid.y, 3);
      expect((await walk(7, path.length - 1)).bridge).toBe(false);
      await expect(canvas).toHaveAttribute("data-surface", "ground");
      expect((await walk(path.length - 1, 0)).bridge).toBe(false);
      await expect(canvas).toHaveAttribute("data-surface", "ground");
      expect(errors).toEqual([]);
    });
  });
}
