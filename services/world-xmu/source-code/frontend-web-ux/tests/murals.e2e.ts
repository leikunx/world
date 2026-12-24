import { expect, test } from "@playwright/test";
import { boreLength, boreStation } from "../src/pages/home/mural-space";
import { dragonBoat, muralImage } from "../src/pages/home/mural-catalog";
import { tunnelFloor, tunnelYaw } from "../src/pages/home/relief";
import { walkControls } from "./walk-controls";

for (const mobile of [false, true]) {
  test.describe(mobile ? "Furong on touch" : "Furong on keyboard", () => {
    test.use(
      mobile
        ? {
            hasTouch: true,
            isMobile: true,
            viewport: { width: 390, height: 844 },
            userAgent:
              "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1",
          }
        : { viewport: { width: 1440, height: 900 } },
    );
    for (const way of [1, -1]) {
      test(
        (way > 0 ? "to Haiyun" : "to the dining hall") +
          " · choose the dragon boat, walk past it and come back",
        async ({ page }, info) => {
          test.setTimeout(110000);
          const errors: string[] = [];
          page.on("pageerror", (e) => errors.push(e.message));
          page.on("response", (r) => {
            if (r.status() >= 400) errors.push(r.status() + " " + r.url());
          });
          const select = page.locator("#muralPicker"),
            world = page.locator("#world");
          const click = (id: string) =>
            mobile ? page.locator(id).tap() : page.locator(id).click();
          await page.goto("/?scene=furong-murals");
          await expect(world).toHaveAttribute("data-mural-number", String(dragonBoat.number), {
            timeout: 65000,
          });
          await expect(select).toBeVisible();
          await expect(select.locator("optgroup").nth(1).locator("option")).toHaveCount(100);
          await expect(page.locator("#sceneName")).toHaveText("厦大龙舟队");
          await page.screenshot({ path: info.outputPath("boat.jpg") });
          await select.selectOption(way > 0 ? "100" : "101");
          await expect(world).toHaveAttribute("data-murals", "ready", { timeout: 35000 });
          await expect(page.locator("#sceneBuilding")).toContainText(way > 0 ? "右手边" : "左手边");
          await page.screenshot({ path: info.outputPath("approach.jpg") });
          await click("#visitSite");
          await expect(page.locator("#hud")).toBeVisible();
          const read = async () => {
            const p = await page.evaluate(() => {
              const g = window.game;
              return {
                x: g.player.x,
                z: g.player.z,
                y: g.height,
                tunnel: g.underground,
                relocations: g.relocations,
              };
            });
            expect(p.tunnel).toBe(true);
            expect(p.y).toBeCloseTo(tunnelFloor, 3);
            return { ...p, across: way * (boreStation(p.x, p.z) - boreLength / 2) };
          };
          const start = await read();
          expect(start.across).toBeCloseTo(-7.4, 2);
          const move = await walkControls(
            page,
            { x: start.x, z: start.z, yaw: tunnelYaw - (way * Math.PI) / 2 },
            mobile,
          );
          await move("w", -11);
          const far = await read();
          expect(far.across).toBeGreaterThan(2.5);
          expect(far.relocations).toBe(start.relocations);
          await page.screenshot({ path: info.outputPath("passed.jpg") });
          await move("s", 0);
          const back = await read();
          expect(Math.abs(start.across - back.across)).toBeLessThan(1);
          expect(back.relocations).toBe(start.relocations);
          expect(errors).toEqual([]);
        },
      );
    }
  });
}

test("saving data · direct selection, rapid jumps, return, no unrelated gallery transfers", async ({
  page,
}) => {
  test.setTimeout(110000);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: Object.assign(new EventTarget(), { saveData: true, effectiveType: "3g" }),
      configurable: true,
    }),
  );
  const pending: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes("/assets/materials/mural-")) pending.push(path);
  });
  const world = page.locator("#world");
  await page.goto("/?scene=shangxian-bars");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 60000 });
  await expect(page.locator("#sceneName")).toHaveText("上弦场西弯道");
  expect(pending).toEqual([]);
  await page.locator("#placeStudy").selectOption("scene-furong-murals");
  await expect(world).toHaveAttribute("data-mural-number", String(dragonBoat.number), {
    timeout: 40000,
  });
  await page.waitForTimeout(750);
  const high = muralImage(dragonBoat.number, true).slice(0, -5);
  expect(pending[0]).toContain(high);
  expect(pending.length).toBeLessThan(6);
  expect(pending.filter((p) => !p.includes("-far"))).toHaveLength(1);
  const picker = page.locator("#muralPicker");
  for (const value of ["2", "98", "47", "0"]) await picker.selectOption(value);
  await expect(world).toHaveAttribute("data-mural-number", String(dragonBoat.number), {
    timeout: 26000,
  });
  expect(pending.filter((p) => p.startsWith(high) && !p.includes("-far"))).toHaveLength(1);
  await page.locator("#placeStudy").selectOption("scene-yanwu-track");
  await expect(picker).toBeHidden();
  await expect(world).not.toHaveAttribute("data-murals", /.+/);
});
