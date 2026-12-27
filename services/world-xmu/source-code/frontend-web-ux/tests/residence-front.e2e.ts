import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { residenceFronts, type ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

const five = residenceFronts.b390595!;
const seven = residenceFronts.b390597!;
// Surveyed in residence-walls.e2e.ts from the public side of the iron arch.
const lane = { x: -646.46, z: -580.98, yaw: Math.atan2(-4.38, -10.06) };

const passport = (page: Page) =>
  page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
    return ((saved.marks ?? []) as { site: string }[]).map(({ site }) => site).sort();
  });

async function enterCourt(page: Page) {
  // Sample every animation frame. A one-second polling interval can carry
  // the player all the way to the next door after crossing the courtyard.
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z, yaw }) => {
        const p = window.game.player;
        return (p.x - x) * Math.sin(yaw) - (p.z - z) * Math.cos(yaw) > 8.2;
      },
      lane,
      { timeout: 16000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText("大南住宅区");
}

async function follow(page: Page, front: ResidenceFront) {
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(front.name);
  await page.locator(`#birdList button[data-key="${front.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(front.name);
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 30000 });
  await expect(target).toContainText(front.name);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("w");
  try {
    await expect(target).not.toHaveAttribute("aria-pressed", "true", { timeout: 25000 });
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(front.name);
  await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
  await expect(page.locator("#center")).toHaveAccessibleName(new RegExp(`^面向${front.name}`));
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
}

async function inspectDoor(page: Page, front: ResidenceFront, info: TestInfo) {
  const bearing = () =>
    page.evaluate(([x, z]) => {
      const { view, player } = window.game;
      const yaw = Math.atan2(x - player.x, player.z - z);
      return Math.abs(Math.atan2(Math.sin(view - yaw), Math.cos(view - yaw)));
    }, front.look);
  await expect.poll(bearing, { timeout: 10000 }).toBeLessThan(0.12);
  const stop = await page.evaluate(([x, z]) => {
    const g = window.game;
    const player = g.player;
    const camera = window.walkCamera;
    const { x: cx, z: cz } = camera.position;
    const matrix = camera.matrixWorld.elements;
    const dx = x - cx;
    const dz = z - cz;
    return {
      x: player.x,
      z: player.z,
      y: g.height,
      floor: g.footSupport?.floor ?? 0,
      solid: g.solid(player.x, player.z, 0.3),
      alignment: -(matrix[8]! * dx + matrix[10]! * dz) / Math.hypot(dx, dz),
    };
  }, front.look);
  expect(Math.hypot(stop.x - front.walk[0], stop.z - front.walk[1])).toBeLessThan(1.9);
  expect(stop.y).toBeGreaterThan(15);
  expect(stop.y).toBeLessThan(21);
  expect(stop.floor).toBe(0);
  expect(stop.solid).toBe(false);
  expect(stop.alignment).toBeGreaterThan(0.88);
  await expect(page.locator("#stampSuccess")).toBeHidden();
  await page.screenshot({ path: info.outputPath(`${front.key}-arrival.png`) });
  await page.screenshot({
    path: info.outputPath(`${front.key}-door.png`),
    style: "#hud { visibility: hidden !important; }",
  });
  return stop;
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });
const visits = [
  { light: "day", daylight: 0, first: five, second: seven },
  { light: "night", daylight: 2, first: seven, second: five },
] as const;
for (const { light, daylight, first, second } of visits) {
  test(`04-F ${light} · enter the courtyard and face ${first.name} then ${second.name}`, async ({
    page,
  }, info) => {
    test.setTimeout(120000);
    const game = new Game();
    await seedSave(page, { ...game.snapshot(), player: lane, view: lane.yaw, daylight });
    await page.addInitScript(() => {
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
    });
    await page.goto("/?prefetch=0&quality=high");
    await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
      timeout: 45000,
    });
    await expect(page.locator("#hud")).toBeVisible();
    expect(await page.evaluate(() => window.game.daylight)).toBe(daylight);
    const initial = await passport(page);
    await enterCourt(page);
    await page.screenshot({ path: info.outputPath("court-382.png") });
    await follow(page, first);
    const a = await inspectDoor(page, first, info);
    expect(await passport(page)).toEqual(initial);
    await follow(page, second);
    const b = await inspectDoor(page, second, info);
    expect(await passport(page)).toEqual(initial);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.8);
  });
}
