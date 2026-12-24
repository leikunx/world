import { expect, test } from "@playwright/test";
import { gatePoint, gates } from "../src/pages/home/gates";

for (const touch of [false, true]) {
  test(
    "导览逐门看字，穿白城两侧方亭再返回" + (touch ? " · 触屏" : " · 桌面"),
    async ({ browser }, info) => {
      test.setTimeout(180000);
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        hasTouch: touch,
        isMobile: touch,
        extraHTTPHeaders: { DNT: "1" },
      });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const press = (key: string) => (touch ? page.locator(key).tap() : page.locator(key).click());
      try {
        await page.goto("/?scene=danan-plaque" + (touch ? "" : "&quality=high"));
        const entry = page.locator("#placeStudy"),
          world = page.locator("#world");
        for (const id of ["danan", "qunxian", "south", "luxun", "baicheng"]) {
          if (id !== "danan") await entry.selectOption("scene-" + id + "-plaque");
          await expect(entry).toHaveValue("scene-" + id + "-plaque");
          await expect(world).toHaveAttribute("data-" + id + "-plaque", "ready", {
            timeout: 45000,
          });
          await press("#nextView");
          await expect(page.locator("#sceneGuide")).toHaveAttribute("data-angle", "1");
          await page.screenshot({ path: info.outputPath(id + ".jpg") });
        }
        const gate = gates.find((g) => g.id === "baicheng")!;
        for (const [i, side] of [-1, 1].entries()) {
          if (i) {
            await press("#pause");
            await press("#sceneTour");
            await entry.selectOption("scene-baicheng-plaque");
          }
          for (let j = i ? 0 : 1; j < 5 + i; j++) await press("#nextView");
          await expect(page.locator("#sceneName")).toContainText(i ? "右侧通道" : "左侧通道");
          await press("#visitSite");
          await expect(page.locator("#hud")).toBeVisible();
          const path = [9, 0, -5, 0, 9].map((v) => gatePoint(gate, side * 8.65, v));
          const samples = await page.evaluate((points) => {
            const g = window.game;
            g.view = 0;
            const trace = [];
            for (const p of points) {
              for (let i = 0; i < 750; i++) {
                const dx = p.x - g.player.x,
                  dz = p.z - g.player.z;
                if (Math.hypot(dx, dz) < 0.12) break;
                g.tick(1 / 60, dx, -dz, false, false);
              }
              trace.push({
                x: g.player.x,
                z: g.player.z,
                gap: Math.hypot(g.player.x - p.x, g.player.z - p.z),
              });
            }
            return trace;
          }, path);
          for (const sample of samples)
            expect(sample.gap, JSON.stringify(samples)).toBeLessThan(0.13);
          await page.screenshot({ path: info.outputPath((i ? "right" : "left") + "-return.jpg") });
        }
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    },
  );
}
