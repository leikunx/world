import { expect, test } from "@playwright/test";
import { stationVisits } from "../src/pages/home/station-tour";

test.use({ viewport: { width: 1360, height: 800 } });

test("西村候车点的人物朝向站牌，第三人称镜头留出时刻表", async ({ page }) => {
  const stop = stationVisits.find((s) => s.id === "westBack")!;
  await page.goto("/?place=" + encodeURIComponent("南普陀站"));
  await expect(page.locator("#world")).toHaveAttribute("data-transit", "ready");
  await page.locator("#visitSite").click();
  const car = await page.evaluate(() => ({ ...window.game.car }));
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(stop.name);
  await page.locator(`#birdList button[data-key="${stop.key}"]`).click();
  await page.locator("#birdWalk").click();
  await expect(page.locator("#location")).toHaveText(stop.name);
  await expect(page.locator("#hail")).toContainText("厦大西村");

  const read = () =>
    page.evaluate(async (target) => {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const { game, walkCamera } = window;
      const sign = walkCamera.position.clone().set(target.x, 9.65, target.z).project(walkCamera);
      return {
        ...game.player,
        car: game.car,
        view: game.view,
        first: game.firstPerson,
        moves: game.relocations,
        screen: { x: sign.x, y: sign.y, z: sign.z },
      };
    }, stop.target);
  const at = await read();
  expect(at.car).toEqual(car);
  expect(at.first).toBe(false);
  expect(at.x).toBeCloseTo(stop.point.x, 2);
  expect(at.z).toBeCloseTo(stop.point.z, 2);
  expect(at.view).toBeCloseTo(stop.yaw + 0.6, 2);
  expect(Math.abs(at.screen.x)).toBeGreaterThan(0.11);
  expect(Math.abs(at.screen.x)).toBeLessThan(0.55);
  expect(Math.abs(at.screen.y)).toBeLessThan(0.7);
  expect(Math.abs(at.screen.z)).toBeLessThan(1);
  expect(at.yaw).toBeCloseTo(stop.yaw, 2);

  await page.locator("#hail").click();
  await page.locator("#rideRoute").selectOption({ label: "47　往厦大（南普陀）" });
  await page.locator("#rideBack").click();
  const after = await read();
  expect(after.moves).toBe(at.moves);
  expect(after.yaw).toBeCloseTo(stop.yaw, 2);
  expect(after.view).toBeCloseTo(at.view, 2);
  expect(after.car).toEqual(car);
  expect(await page.pageErrors()).toEqual([]);
});
