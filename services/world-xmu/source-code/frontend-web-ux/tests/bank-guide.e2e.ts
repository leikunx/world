import { expect, test, type Page } from "@playwright/test";
import { bankCampusGuide } from "../src/pages/home/bank-campus-guide";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game } from "../src/pages/home/game";
import { campusBank, shopDoorHalfWidth } from "../src/pages/home/public-places";
import { seedSave } from "./local-progress";

test.use({ viewport: { width: 1124, height: 662 }, reducedMotion: "no-preference" });

function pose(page: Page) {
  return page.evaluate(() => {
    const { game } = window;
    return {
      ...game.player,
      height: game.height,
      floor: game.footSupport?.floor,
      walking: game.walkingOnGround,
      relocations: game.relocations,
    };
  });
}

function marks(page: Page) {
  return page.evaluate(
    () => JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}").marks ?? [],
  );
}

test("R14 从建行迎新指引屏经芙蓉4红灯笼走到三家村广场题字石", async ({ page }) => {
  test.setTimeout(175_000);
  const { stand, key, firstKey, nextKey } = bankCampusGuide;
  const bank = campusBank(key)!;
  const { x, z } = stand;
  const yaw = bank.inwardYaw;
  const reader = new Game();
  reader.character = "qingxian";
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await seedSave(page, { ...reader.snapshot(), player: { x, z, yaw }, view: yaw, daylight: 0 });
  await page.goto("/?prefetch=0&quality=high");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45_000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");

  const guide = page.locator("#bankGuide");
  const route = page.locator("#target");
  const notice = page.locator("#notice");
  const stamp = page.locator("#stampNow");
  await expect(guide).toBeVisible();
  await expect(guide).toContainText("新生校园指引");
  const start = await pose(page);
  expect(distance(start, stand)).toBeLessThan(0.1);
  expect(start).toMatchObject({ floor: 1, walking: true });
  expect(start.height).toBeCloseTo(bank.floor, 2);
  const passport = await marks(page);
  await expect(stamp).toBeHidden();

  for (const { key, name, arrival } of [
    { key: firstKey, name: /芙蓉\s*[4四]/, arrival: /^已抵达 · 芙蓉\s*[4四]/ },
    { key: nextKey, name: /三家村广场/, arrival: /^已抵达 · 三家村广场/ },
  ]) {
    const destination = walkTarget(directoryPlaces.find((place) => place.key === key)!);
    const departure = await pose(page);
    await guide.click();
    await expect(route).toHaveAttribute("data-route", "ready", { timeout: 30_000 });
    await expect(route).toHaveAttribute("aria-pressed", "true");
    await expect(route).toContainText(name);
    expect(distance(await pose(page), departure)).toBeLessThan(0.05);

    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    let end: Awaited<ReturnType<typeof pose>>;
    try {
      if (key === firstKey) {
        const crossing = await page.waitForFunction(
          ({ door, yaw }) => {
            const dx = window.game.player.x - door[0];
            const dz = window.game.player.z - door[1];
            const c = Math.cos(yaw);
            const s = Math.sin(yaw);
            return dz * c - dx * s > 0.32 && { across: dx * c + dz * s };
          },
          { door: bank.door, yaw },
          { timeout: 12_000 },
        );
        const point = await crossing.jsonValue();
        expect(point ? Math.abs(point.across) : Infinity).toBeLessThan(shopDoorHalfWidth);
        expect(await marks(page)).toEqual(passport);
      }
      await expect(notice).toHaveText(arrival, { timeout: 55_000 });
      end = await pose(page);
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }
    expect(distance(end, destination)).toBeLessThan(0.65);
    expect(end).toMatchObject({ walking: true, relocations: start.relocations });
    expect(await marks(page)).toEqual(passport);
    if (key === firstKey) await expect(guide).toContainText("三家村广场");
  }
  await expect(guide).toBeHidden();
});
