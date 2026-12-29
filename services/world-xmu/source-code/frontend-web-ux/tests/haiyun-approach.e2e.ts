import { expect, test, type Page } from "@playwright/test";
import { sportsAxis, sportsLocal, sportsPoint } from "../src/pages/home/sports-coordinates";
import { stored } from "./local-progress";
import { walkControls } from "./walk-controls";

// The apartment view looks straight down the lane. Project the player's
// actual steps into the frozen track frame, never set position or facing.
const [x, z] = sportsPoint(0, 0);
const frame = { x, z, yaw: sportsAxis - Math.PI / 2 };

async function observe(page: Page) {
  const state = await page.evaluate(() => {
    const g = window.game;
    return {
      x: g.player.x,
      z: g.player.z,
      y: g.height,
      relocations: g.relocations,
      outdoors: g.walkingOnGround && !g.underground && !g.onOverpass && !g.footSupport?.floor,
    };
  });
  const [u, v] = sportsLocal(state.x, state.z);
  return { ...state, u, v };
}

for (const touch of [false, true]) {
  test.describe(touch ? "touch" : "desktop", () => {
    test.use({
      isMobile: touch,
      hasTouch: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 720 },
    });
    test("海韵公寓下坡，过横路和宽阶，踏上红跑道再原路返回", async ({ page }, info) => {
      test.setTimeout(190000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const press = (selector: string) => (touch ? page.tap(selector) : page.click(selector));
      await page.goto("/?scene=haiyun-approach&angle=1&prefetch=0");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      await press("#visitSite");
      await expect(page.locator("#hud")).toBeVisible();
      const origin = await observe(page);
      expect(origin.u).toBeCloseTo(-66, 1);
      expect(origin.y).toBeGreaterThan(21);
      const move = await walkControls(page, frame, touch);
      const read = await page.evaluateHandle(() => {
        const trace: { x: number; z: number; y: number; t: number }[] = [];
        let playing = true;
        const capture = (t: number) => {
          const game = window.game;
          if (!playing) return;
          if (game.speed) trace.push({ x: game.player.x, z: game.player.z, y: game.height, t });
          requestAnimationFrame(capture);
        };
        requestAnimationFrame(capture);
        return () => {
          playing = false;
          return trace;
        };
      });
      const stops = [origin];
      const walk = async (to: number, returning = false) => {
        await move(returning ? "s" : "w", -to);
        const p = await observe(page);
        expect(p.relocations).toBe(origin.relocations);
        expect(p.outdoors).toBe(true);
        expect(Math.abs(p.u - to)).toBeLessThan(1);
        stops.push(p);
        return p;
      };
      const mid = await walk(-36);
      const drain = await walk(-8.15);
      const crossing = await walk(-2.69);
      expect(mid.y).toBeLessThan(origin.y - 2);
      expect(drain.y).toBeLessThan(mid.y - 2);
      expect(crossing.y).toBeCloseTo(13.55, 1);
      expect(Math.abs(crossing.v - 290.4)).toBeLessThan(2.5);
      const toe = await walk(3.12);
      expect(toe.y).toBeCloseTo(13.6, 1);
      const landing = await walk(6.86);
      expect(landing.y).toBeCloseTo(14.26, 1);
      const red = await walk(13.5);
      expect(red.y).toBeCloseTo(14.28, 1);
      expect(red.y - toe.y).toBeGreaterThan(0.6);
      await walk(2.85, true);
      await walk(-5, true);
      await walk(-34, true);
      const end = await walk(-65, true);
      expect(end.y).toBeCloseTo(origin.y, 0);
      const trace = await read.evaluate((f) => f());
      await read.dispose();
      const steps: number[] = [];
      for (const sample of trace) {
        const [u] = sportsLocal(sample.x, sample.z);
        if (u < 4.06 || u > 6.08) continue;
        const y = +sample.y.toFixed(2);
        if (steps.at(-1) !== y) steps.push(y);
      }
      await info.attach("haiyun-route.json", {
        body: Buffer.from(JSON.stringify({ touch, stops, steps, trace })),
        contentType: "application/json",
      });
      expect(steps).toEqual([13.82, 14.04, 14.26, 14.04, 13.82]);
      await press("#pause");
      await press("#save");
      const saved = (await stored(page))?.state?.player;
      expect(saved?.x).toBeCloseTo(end.x, 3);
      expect(saved?.z).toBeCloseTo(end.z, 3);
      await page.goto("/?prefetch=0");
      await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
        timeout: 45000,
      });
      await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
      await page.waitForFunction(() => !!window.game?.player);
      const back = await observe(page);
      expect(back.u).toBeCloseTo(end.u, 2);
      expect(back.y).toBeCloseTo(end.y, 2);
      expect(back.outdoors).toBe(true);
      expect(errors).toEqual([]);
    });
  });
}
