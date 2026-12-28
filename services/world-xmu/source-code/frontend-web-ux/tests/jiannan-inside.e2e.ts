import { expect, test } from "@playwright/test";
import { hall } from "../src/pages/home/shangxian";
import { walkControls } from "./walk-controls";

for (const touch of [false, true])
  test.describe(touch ? "Jiannan / phone" : "Jiannan / desktop", () => {
    test.use(
      touch
        ? {
            hasTouch: true,
            isMobile: true,
            viewport: { width: 390, height: 844 },
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
          }
        : { viewport: { width: 1280, height: 800 } },
    );
    test("from the portico into the stalls and back on foot", async ({ page }, info) => {
      test.setTimeout(190000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.status() + " " + r.url());
      });
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") errors.push("remote save");
      });
      const press = async (id: string) =>
        touch ? page.locator(id).tap() : page.locator(id).click();
      const photo = async (id: string) =>
        page.screenshot({ path: info.outputPath(id + ".jpg"), quality: 90 });
      const location = () =>
        page.evaluate((h) => {
          const g = window.game,
            dx = g.player.x - h.x,
            dz = g.player.z - h.z;
          return {
            u: dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw),
            d: -dx * Math.sin(h.yaw) - dz * Math.cos(h.yaw),
            y: g.height,
            floor: g.footSupport?.floor ?? 0,
            first: g.roomView,
            visit: g.relocations,
          };
        }, hall);
      await page.goto("/?scene=jiannan-inside");
      await expect(page.locator("#sceneName")).toHaveText("建南大会堂 · 南门廊", {
        timeout: 55000,
      });
      await expect(page.locator("#world")).toHaveAttribute("data-jiannan-hall", "ready", {
        timeout: 45000,
      });
      await photo("door");
      await press("#visitSite");
      await expect(page.locator("#hud")).toBeVisible();
      const a = await location();
      expect(a.d).toBeCloseTo(-5.65, 2);
      expect(a.u).toBeCloseTo(0, 2);
      const move = await walkControls(page, hall, touch);
      await move("w", -4.4);
      const b = await location();
      expect(b.floor).toBe(1);
      expect(b.y - a.y).toBeCloseTo(1.12, 2);
      await photo("lobby");
      await move("w", -20, true);
      const c = await location();
      await photo("central");
      expect(c.first).toBe(true);
      expect(c.y).toBeLessThan(14.75);
      expect(c.floor).toBe(1);
      expect(c.visit).toBe(a.visit);
      await move("s", 5.43);
      const d = await location();
      expect(d.y).toBeCloseTo(a.y, 2);
      expect(d.floor).toBe(0);
      expect(d.visit).toBe(a.visit);
      await photo("return");
      console.log({ touch, a, b, c, d });
      expect(errors).toEqual([]);
    });
  });

for (const side of [1, -1]) {
  test(
    (side === 1 ? "East" : "West") + " middle door, saved position and return to the path",
    async ({ page }, info) => {
      test.setTimeout(135000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (new URL(r.url()).pathname === "/api/save") errors.push("remote save");
      });
      const location = () =>
        page.evaluate(
          ({ f, side }) => {
            const g = window.game,
              p = g.player,
              c = Math.cos(f.yaw),
              s = Math.sin(f.yaw);
            const dx = p.x - f.x,
              dz = p.z - f.z;
            return {
              u: side * (dx * c - dz * s),
              d: -dx * s - dz * c,
              y: g.height,
              level: g.footSupport?.floor ?? 0,
              visited: g.relocations,
            };
          },
          { f: hall, side },
        );
      const shot = (name: string) =>
        page.screenshot({ path: info.outputPath(name + ".jpg"), quality: 91 });
      const ready = () =>
        expect(page.locator("#world")).toHaveAttribute("data-jiannan-hall", "ready", {
          timeout: 55000,
        });
      await page.goto("/?scene=jiannan-inside&angle=" + (side === 1 ? 11 : 12));
      await ready();
      await expect(page.locator("#sceneName")).toHaveText(side === 1 ? "东侧中门" : "西侧中门");
      await page.locator("#visitSite").click();
      await expect(page.locator("#hud")).toBeVisible();
      const from = await location();
      expect(from.d).toBeCloseTo(33.25, 2);
      expect(from.u).toBeGreaterThan(26);
      await shot("street");
      const movement = async () =>
        walkControls(page, { ...hall, yaw: hall.yaw + (side * Math.PI) / 2 }, false);
      const perspective = page.locator("#perspective");
      const walkingView = async (eyeLevel: boolean) => {
        await expect(perspective).toBeVisible();
        await page.keyboard.press("v");
        await expect(perspective).toContainText(eyeLevel ? "第三人称" : "第一人称");
        await page.waitForFunction((eyeLevel) => {
          const { game } = window;
          return (
            game.walkingOnGround &&
            game.roomView === eyeLevel &&
            (!eyeLevel || game.closeCamera) &&
            !game.firstPerson
          );
        }, eyeLevel);
      };
      expect(from.level).toBe(0);
      await walkingView(true);
      expect(await location()).toEqual(from);
      await walkingView(false);
      expect(await location()).toEqual(from);
      const moveIn = await movement();
      await moveIn("w", 18.91);
      await walkingView(true);
      const entered = await location();
      expect(entered.visited).toBe(from.visited);
      expect(entered.level).toBe(1);
      expect(entered.u).toBeLessThan(19.72);
      expect(entered.d).toBeCloseTo(33.25, 1);
      await shot("aisle");
      await page.locator("#pause").click();
      await page.locator("#birdOpen").waitFor();
      await page.goto("/");
      await ready();
      await page.waitForFunction(() => !!window.game);
      const resumed = await location();
      expect(resumed.level).toBe(1);
      expect(resumed.u).toBeCloseTo(entered.u, 2);
      expect(resumed.y).toBeCloseTo(entered.y, 2);
      expect(resumed.d).toBeCloseTo(entered.d, 2);
      await shot("restored");
      const moveOut = await movement();
      await moveOut("s", 26.3);
      const exited = await location();
      expect(exited.level).toBe(0);
      expect(exited.u).toBeGreaterThan(25.2);
      expect(exited.visited).toBe(resumed.visited);
      expect(errors).toEqual([]);
      console.log({ from, entered, resumed, exited });
      await shot("outside");
    },
  );
}
