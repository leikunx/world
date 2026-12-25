import { expect, test } from "@playwright/test";
import { furongTour } from "../src/pages/home/furong-tour";
import { walkFromScene } from "../src/pages/home/scene-guide";
import { furongHouses } from "../src/pages/home/furong-plan";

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
    test("四楼八廊 · each stop has a safe walking start and the side gate stays closed", async ({
      page,
    }) => {
      test.setTimeout(67000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/?scene=furong-arcades");
      const hit = async (id: string) => (touch ? page.locator(id).tap() : page.locator(id).click());
      const world = page.locator("#world");
      await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 42000 });
      await expect(page.locator("#placeStudy")).toHaveValue("scene-furong-arcades");
      const starts = furongTour.views.map((_, i) => walkFromScene(furongTour, i));
      for (let i = 0; i < 13; i++) {
        if (i) await hit("#nextView");
        await expect(page.locator("#caption")).toContainText(i + 1 + " / 13");
        await expect(page.locator("#sceneName")).toHaveText(furongTour.chapters![i]!.name);
      }
      await hit("#nextView");
      await expect(page.locator("#caption")).toContainText("1 / 13");
      await hit("#nextView");
      await hit("#visitSite");
      await expect(page.locator("#hud")).toBeVisible();
      await expect(world).toHaveAttribute("data-travel", "walk");
      const [x, z, yaw, width] = furongHouses[1];
      const result = await page.evaluate(
        ({ x, z, yaw, width, starts }) => {
          const g = window.game;
          const first = starts[0]![0];
          const initial = Math.hypot(first.x - g.player.x, first.z - g.player.z);
          const issues = [];
          for (const [i, [p, a, b]] of starts.entries()) {
            if (!g.teleport(p, a, b) || Math.hypot(p.x - g.player.x, p.z - g.player.z) > 1.3)
              issues.push(i + 1);
          }
          const cos = Math.cos(yaw),
            sin = Math.sin(yaw);
          const u = -width / 2 - 3;
          const at = { x: x + u * cos, z: z - u * sin };
          if (!g.teleport(at, Math.PI / 2 - yaw, 0)) throw Error("No safe path to the side gate");
          const levels = new Set<number>();
          let jump = 0;
          for (let i = 0; i < 125; i++) {
            const before = g.height;
            g.tick(1 / 60, 0, 1, false, false);
            jump = Math.max(jump, Math.abs(g.height - before));
            if (g.footSupport) levels.add(Math.round(g.height * 100));
          }
          const distance = (x - g.player.x) * cos - (z - g.player.z) * sin - width / 2;
          return { initial, issues, distance, jump, risers: levels.size };
        },
        { x, z, yaw, width, starts },
      );
      expect(result.issues).toEqual([]);
      expect(result.initial).toBeLessThan(1.3);
      expect(result.distance).toBeGreaterThan(0.5);
      expect(result.distance).toBeLessThan(1.3);
      expect(result.risers).toBeGreaterThanOrEqual(2);
      expect(result.jump).toBeLessThan(0.24);
      expect(errors).toEqual([]);
    });
  });
}
