import { expect, test, type Page } from "@playwright/test";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game } from "../src/pages/home/game";
import { sportsLocal } from "../src/pages/home/sports-coordinates";
import { platforms } from "../src/pages/home/transit-stops";
import { seedSave } from "./local-progress";

const track = walkTarget(directoryPlaces.find((p) => p.key === "haiyun-track")!);

async function forward(page: Page, touch: boolean) {
  if (!touch) {
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    return async () => {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    };
  }
  const session = await page.context().newCDPSession(page);
  const stick = (await page.locator("#stick").boundingBox())!;
  const x = stick.x + stick.width / 2;
  const y = stick.y + stick.height / 2;
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x, y: y - stick.width * 0.4 }],
  });
  return async () => {
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  };
}

for (const [id, service, destination, touch] of [
  ["flats", "52　往火车站南广场", "西边社", false],
  ["student", "海韵高峰专线　往明培体育馆", "海韵教学园", true],
] as const) {
  const station = platforms[id][0];
  test.describe(station, () => {
    if (touch) test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

    test("从田径场沿原路步行到站，再乘车按铃下车", async ({ page }) => {
      test.setTimeout(330000);
      const act = (s: string) => (touch ? page.locator(s).tap() : page.locator(s).click());
      const read = () =>
        page.evaluate(() => {
          const g = window.game;
          return { ...g.player, car: g.car, moves: g.relocations };
        });
      await seedSave(page, {
        ...new Game().snapshot(),
        player: { x: track.x, z: track.z, yaw: 0 },
        view: 0,
      });
      await page.goto("/?prefetch=0");
      const world = page.locator("#world");
      // A restored district may be ready before the development page
      // exposes the player. Both must be ready within the same limit.
      await Promise.all([
        expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 }),
        page.waitForFunction(() => !!window.game?.player, undefined, { timeout: 45000 }),
      ]);
      const before = await read();
      expect(distance(before, track)).toBeLessThan(0.01);
      await act("#pause");
      await act("#busOpen");
      await page.locator("#busPlatform").selectOption(id, { timeout: 32000 });
      await expect(page.locator("#busName")).toHaveText(station);
      const walk = page.getByRole("button", { name: "步行到站", exact: true });
      if (touch) await walk.tap();
      else await walk.click();
      await expect(page.locator("#busMap")).toHaveCount(0);
      expect(await read()).toEqual(before);
      const target = page.locator("#target");
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 20000 });
      await expect(target).toContainText(station + "候车区");
      if (touch) await act("#target");
      else await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");

      const trace = await page.evaluateHandle(() => {
        const samples: { x: number; z: number; height: number }[] = [];
        let active = true;
        function capture() {
          if (!active) return;
          const g = window.game;
          samples.push({ x: g.player.x, z: g.player.z, height: g.height });
          requestAnimationFrame(capture);
        }
        capture();
        return () => {
          active = false;
          return samples;
        };
      });
      const release = await forward(page, touch);
      try {
        await expect(page.locator("#notice")).toContainText("已抵达 · " + station + "候车区", {
          timeout: 245000,
        });
      } finally {
        await release();
      }
      const path = await trace.evaluate((finish) => finish());
      await trace.dispose();
      const crossing = path.find((p) => {
        const [u, v] = sportsLocal(p.x, p.z);
        return Math.abs(u + 2.69) < 1 && Math.abs(v - 290.4) < 2.5;
      });
      expect(crossing?.height).toBeCloseTo(13.55, 1);
      await page.waitForFunction(() => window.game.speed === 0);
      const arrived = await read();
      expect(arrived.moves).toBe(before.moves);
      expect(arrived.car).toEqual(before.car);
      await expect(page.locator("#hail")).toContainText(station);
      await act("#hail");
      await page.locator("#rideRoute").selectOption({ label: service });
      await act("#rideStart");
      await expect(world).toHaveAttribute("data-travel", "bus", { timeout: 20000 });
      await expect(page.locator("#rideName")).toHaveText(destination);
      await act("#rideBell");
      await act("#rideBoard");
      await act("#rideSkip");
      await expect(world).toHaveAttribute("data-travel", "walk", { timeout: 36000 });
      await expect(page.locator("#hail")).toContainText(destination);
      expect((await read()).car).toEqual(before.car);
      expect(await page.pageErrors()).toEqual([]);
    });
  });
}
