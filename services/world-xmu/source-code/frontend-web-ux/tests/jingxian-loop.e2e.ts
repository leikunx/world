import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { jingxianFronts } from "../src/pages/home/jingxian-front";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

// The recorded beginning of the approach to Jingxian 10, near building 9.
const start = { x: -472.07, z: -530.79, yaw: -2.09667 };
const stops = [
  { key: "b391417", name: "敬贤10" },
  { key: "b391420", name: "敬贤11" },
];

function pose(page: Page, front: ResidenceFront) {
  return page.evaluate(([x, z]) => {
    const { game, walkCamera } = window;
    const { player, view, pitch, speed, relocations, footSupport } = game;
    const camera = walkCamera.position;
    const forward = walkCamera.getWorldDirection(camera.clone());
    const gameBearing = Math.atan2(x - player.x, player.z - z);
    const cameraBearing = Math.atan2(x - camera.x, camera.z - z);
    return {
      ...player,
      view,
      pitch,
      speed,
      relocations,
      floor: footSupport?.floor ?? 0,
      viewAlignment: Math.cos(view - gameBearing),
      cameraAlignment: Math.cos(Math.atan2(forward.x, -forward.z) - cameraBearing),
      marks: JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
    };
  }, front.look);
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("walk from the Jingxian lane to the porches of 10 and 11 in sequence", async ({
  page,
}, info) => {
  test.setTimeout(115000);
  await seedSave(page, { ...new Game().snapshot(), player: start, view: start.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 45000 });
  await expect(page.locator("#hud")).toBeVisible();
  const initial = await pose(page, jingxianFronts.b391417!);
  expect(Math.hypot(initial.x - start.x, initial.z - start.z)).toBeLessThan(0.5);
  expect(initial.marks).toEqual([]);

  for (const { key, name } of stops) {
    await test.step("walk to " + name, async () => {
      const front = jingxianFronts[key]!;
      const before = await pose(page, front);
      await page.locator("#pause").click();
      await page.locator("#birdOpen").click();
      await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(name);
      await page.locator(`#birdList button[data-key="${key}"]`).click();
      await expect(page.locator("#birdName")).toHaveText(name);
      await expect(page.locator("#birdKind")).toContainText("住宅 · 仅外观");
      await page.locator("#birdPoint").click();

      const target = page.locator("#target");
      await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
      await expect(target).toContainText(name);
      await page.keyboard.press("g");
      await expect(target).toHaveAttribute("aria-pressed", "true");
      await page.keyboard.down("w");
      try {
        await expect(page.locator("#notice")).toHaveText("已抵达 · " + name, { timeout: 38000 });
      } finally {
        await page.keyboard.up("w");
      }

      await expect(page.locator("#location")).toHaveText(name);
      await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
      await expect(page.locator("#center")).toHaveAccessibleName("面向" + name);
      await expect(page.locator("#stampNow")).toBeVisible();
      await expect(page.locator("#stampNow b")).toHaveText("打卡 · " + name);
      await expect(world).toHaveAttribute("data-travel", "walk");
      await expect(world).toHaveAttribute("data-surface", "ground");
      await expect
        .poll(
          async () => {
            const current = await pose(page, front);
            return current.speed === 0
              ? Math.min(current.viewAlignment, current.cameraAlignment)
              : -1;
          },
          { timeout: 8000 },
        )
        .toBeGreaterThan(0.98);

      const arrival = await pose(page, front);
      expect(Math.hypot(arrival.x - front.walk[0], arrival.z - front.walk[1])).toBeLessThan(0.65);
      expect(Math.hypot(arrival.x - before.x, arrival.z - before.z)).toBeGreaterThan(15);
      expect(arrival).toMatchObject({ floor: 0, relocations: initial.relocations, marks: [] });
      await page.screenshot({ path: info.outputPath(key + "-porch.png"), scale: "css" });
      await info.attach(key + "-poses", {
        body: JSON.stringify({ before, arrival }),
        contentType: "application/json",
      });
    });
  }
});
