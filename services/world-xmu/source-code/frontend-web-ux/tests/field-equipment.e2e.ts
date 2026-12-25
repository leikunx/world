import { expect, test } from "@playwright/test";
import { barsPoint, shangxian, yanwu } from "../src/pages/home/track-plan";
import { sportsPoint } from "../src/pages/home/haiyun-sports-grade";
import { walkControls } from "./walk-controls";
import { fieldTours } from "../src/pages/home/field-tours";

for (const touch of [false, true])
  test.describe(touch ? "sports on touch" : "sports on keyboard", () => {
    test.use(
      touch
        ? {
            hasTouch: true,
            isMobile: true,
            viewport: { width: 390, height: 844 },
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
          }
        : { viewport: { width: 1440, height: 900 } },
    );
    // The target is a point on a real obstacle in three cases. Use the same
    // inputs as a player and also check the open space on the near side.
    for (const [slug, idx, step] of [
      ["shangxian-bars", 2, "肋木"],
      ["shangxian-bars", 9, "看台前的训练门"],
      ["yanwu-track", 3, "看台台阶"],
      ["yanwu-track", 7, "树梢上的双子塔"],
      ["yanwu-track", 8, "沿弯道望颂恩楼"],
      ["haiyun-goals", 1, "西北端球门"],
    ] as const)
      test(step + " · walk from the photo and return", async ({ page }, info) => {
        test.setTimeout(115000);
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("request", (r) => {
          if (new URL(r.url()).pathname === "/api/save") errors.push("save");
        });
        page.on("response", (r) => {
          if (r.status() >= 400) errors.push(r.status() + " " + r.url());
        });
        const click = (selector: string) =>
          touch ? page.locator(selector).tap() : page.locator(selector).click();
        await page.goto("/?scene=" + slug + "&angle=" + idx);
        await expect(page.locator("#sceneName")).toHaveText(step, { timeout: 50000 });
        await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
          timeout: 45000,
        });
        await page.screenshot({ path: info.outputPath("lens.jpg"), quality: 91 });
        const [x, , z, u, , v] = fieldTours.find((t) => t.id === slug)!.views[idx - 1]!;
        const frame = { x, z, yaw: Math.atan2(x - u, z - v) };
        const range = Math.hypot(u - x, v - z);
        const at = (d: number) => ({
          x: x - Math.sin(frame.yaw) * d,
          z: z - Math.cos(frame.yaw) * d,
        });
        await click("#visitSite");
        await expect(page.locator("#hud")).toBeVisible();
        const state = () =>
          page.evaluate(() => {
            const g = window.game;
            return { x: g.player.x, z: g.player.z, y: g.height, visits: g.relocations };
          });
        const start = await state();
        expect(Math.hypot(x - start.x, z - start.z)).toBeLessThan(0.12);
        const move = await walkControls(page, frame, touch);
        const bend = slug === "yanwu-track" && idx >= 7,
          stair = step === "看台台阶",
          bars = step === "肋木";
        const deep = bend ? 6 : stair ? 12.5 : bars ? range - 1.6 : range + 0.65;
        const near = bars
          ? barsPoint(3.16, -0.59)
          : slug === "haiyun-goals"
            ? { x: sportsPoint(42.23, 206.96)[0], z: sportsPoint(42.23, 206.96)[1] }
            : stair || bend
              ? yanwu.point(0, 52.45)
              : shangxian.point(-26, -32.93);
        const check = await page.evaluate(
          ({ near, target }) => [
            window.game.solid(near.x, near.z, 0.2),
            window.game.solid(target.x, target.z, 0.34),
          ],
          { near, target: at(deep) },
        );
        expect(check).toEqual([true, false]);
        await move("w", -deep);
        const arrived = await state();
        if (stair) expect(arrived.y).toBeCloseTo(7.24, 2);
        else if (bend) {
          expect(Math.hypot(x - arrived.x, z - arrived.z)).toBeGreaterThan(5.5);
          expect(yanwu.ground(arrived.x, arrived.z)).toBe("track");
        } else if (!bars)
          expect(Math.hypot(x - arrived.x, z - arrived.z)).toBeGreaterThan(range + 0.08);
        await page.screenshot({ path: info.outputPath("arrived.jpg"), quality: 91 });
        await move("s", 0);
        const end = await state();
        expect(Math.hypot(end.x - x, end.z - z)).toBeLessThan(0.96);
        expect(Math.abs(start.y - end.y)).toBeLessThan(0.06);
        expect(end.visits).toEqual(start.visits);
        expect(errors).toEqual([]);
        console.log({ step, touch, start, arrived, end });
      });
  });
