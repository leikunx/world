import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { jingxianFrontAt, jingxianFronts } from "../src/pages/home/jingxian-front";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { seedSave } from "./local-progress";

const keys = ["b391213", "b391215", "b391218", "b391405", "b391413", "b391411", "b391409"];
const priority = new Set(["b391218", "b391413"]);
// Street-side position from the recorded walk to Jingxian 1.
const street = { x: -557.1, z: -448.62, yaw: 1.65 };
const hideHud = "#hud { visibility: hidden !important; }";

async function photograph(page: Page, info: TestInfo, name: string) {
  await page.screenshot({
    path: info.outputPath(name + ".jpg"),
    scale: "css",
    quality: 90,
    style: hideHud,
  });
}

function pose(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    const { x, z } = g.player;
    return { x, z, view: g.view, pitch: g.pitch, relocations: g.relocations };
  });
}

function headingError(page: Page, front: ResidenceFront) {
  return page.evaluate(([x, z]) => {
    const { player, view } = window.game;
    const bearing = Math.atan2(x - player.x, player.z - z);
    return Math.abs(Math.atan2(Math.sin(view - bearing), Math.cos(view - bearing)));
  }, front.look);
}

async function facePorch(page: Page, front: ResidenceFront) {
  await expect.poll(() => headingError(page, front)).toBeLessThan(0.12);
  await expect
    .poll(() =>
      page.evaluate(([x, z]) => {
        const camera = window.walkCamera;
        const matrix = camera.matrixWorld.elements;
        const dx = x - camera.position.x;
        const dz = z - camera.position.z;
        const fx = -matrix[8]!;
        const fz = -matrix[10]!;
        return (fx * dx + fz * dz) / (Math.hypot(fx, fz) * Math.hypot(dx, dz));
      }, front.look),
    )
    .toBeGreaterThan(0.96);
}

async function arrive(page: Page, front: ResidenceFront) {
  const before = await pose(page);
  expect(Math.hypot(before.x - front.walk[0], before.z - front.walk[1])).toBeGreaterThan(4);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.getByRole("searchbox", { name: "搜索校园地点" }).fill(front.name);
  await page.locator(`#birdList button[data-key="${front.key}"]`).click();
  await expect(page.locator("#birdName")).toHaveText(front.name);
  await expect(page.locator("#birdKind")).toContainText("住宅 · 仅外观");
  await page.locator("#birdPoint").click();

  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 16000 });
  await expect(target).toContainText(front.name);
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    // Ignore a temporary loss of the follow toggle during route recalculation.
    await expect(target).toHaveAttribute("data-route", "", { timeout: 26000 });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  await expect(page.locator("#location")).toHaveText(front.name);
  await expect(page.locator("#destination")).toContainText("住宅 · 仅外观");
  await expect(page.locator("#center")).toHaveAccessibleName("面向" + front.name);
  await expect(page.locator("#world")).toHaveAttribute("data-surface", "ground");
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  const stop = await pose(page);
  expect(Math.hypot(stop.x - front.walk[0], stop.z - front.walk[1])).toBeLessThan(0.6);
  expect(stop.relocations).toBe(before.relocations);
  await facePorch(page, front);
}

async function walkToDistance(page: Page, front: ResidenceFront, key: "w" | "s", metres: number) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ x, z, metres, near }) => {
        const p = window.game.player;
        const distance = Math.hypot(p.x - x, p.z - z);
        return near ? distance <= metres : distance >= metres;
      },
      { x: front.x, z: front.z, metres, near: key === "w" },
      { timeout: 8000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForFunction(() => window.game.speed === 0);
}

async function inspectPriority(page: Page, front: ResidenceFront, info: TestInfo, label: string) {
  const before = await pose(page);
  // Pull the scene aside with a real drag, then use the manual facing control.
  await page.mouse.move(700, 395);
  await page.mouse.down();
  try {
    await page.mouse.move(770, 395, { steps: 4 });
  } finally {
    await page.mouse.up();
  }
  await expect.poll(() => headingError(page, front)).toBeGreaterThan(0.3);
  await page.locator("#center").click();
  await facePorch(page, front);

  await walkToDistance(page, front, "w", 2.55);
  const near = await pose(page);
  expect(Math.hypot(near.x - front.x, near.z - front.z)).toBeGreaterThan(1);
  await expect(page.locator("#location")).toHaveText(front.name);
  await photograph(page, info, label + "-near");

  await walkToDistance(page, front, "s", 11);
  const outside = await pose(page);
  expect(outside.relocations).toBe(before.relocations);
  expect(await headingError(page, front)).toBeLessThan(0.16);
  expect(jingxianFrontAt(outside.x, outside.z)).toBeUndefined();
  await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
  await photograph(page, info, label + "-lane");
  await info.attach(label + "-poses", {
    contentType: "application/json",
    body: JSON.stringify({ arrival: before, near, outside }),
  });
}

test.use({ viewport: { width: 1360, height: 800 }, reducedMotion: "no-preference" });

test("walk from the street to Jingxian porches and return past 9 and 3", async ({ page }, info) => {
  test.setTimeout(120000);
  await seedSave(page, { ...new Game().snapshot(), player: street, view: street.yaw, daylight: 0 });
  await page.addInitScript(() => {
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  });
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#hud")).toBeVisible();
  const start = await pose(page);
  expect(Math.hypot(start.x - street.x, start.z - street.z)).toBeLessThan(1);
  await photograph(page, info, "street-start");

  const route = [
    ...keys.map((key) => ({ key, direction: "outbound" })),
    { key: "b391413", direction: "return" },
    { key: "b391218", direction: "return" },
  ];
  for (const { key, direction } of route) {
    const front = jingxianFronts[key]!;
    await test.step(direction + " · " + front.name, async () => {
      const label = direction + "-" + key;
      await arrive(page, front);
      if (priority.has(key)) await inspectPriority(page, front, info, label);
      else await photograph(page, info, label + "-porch");
    });
  }

  await expect(page.locator("#stampSuccess")).toBeHidden();
  expect(
    await page.evaluate(() => {
      const passport = JSON.parse(localStorage.getItem("siming.passport.v1") ?? "{}");
      return passport.marks ?? [];
    }),
  ).toEqual([]);
});
