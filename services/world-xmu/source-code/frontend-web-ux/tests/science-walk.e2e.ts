import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { labWalk } from "../src/pages/home/lab-approach";
import { seedSave } from "./local-progress";

const player = { x: -797.79, z: -725.6, yaw: 14.81 };
const scienceKey = "b389845";
const scienceEntrance = labWalk(scienceKey)!.look;
const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test.use({ viewport: { width: 1360, height: 800 } });

async function routeReading(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    const copy = document.getElementById("destination")?.textContent ?? "";
    const camera = window.walkCamera.matrixWorld.elements;
    return {
      at: performance.now(),
      meters: Number(copy.match(/(\d+)\s*m\b/u)?.[1]),
      x: game.player.x,
      z: game.player.z,
      yaw: game.player.yaw,
      view: game.view,
      renderedYaw: Math.atan2(-camera[8]!, camera[10]!),
      speed: game.speed,
      relocations: game.relocations,
    };
  });
}

async function reachBand(page: Page, min: number, max: number, north = false) {
  await page.waitForFunction(
    ({ min, max, north }) => {
      const game = window.game;
      const target = document.getElementById("target");
      const copy = document.getElementById("destination")?.textContent ?? "";
      const meters = Number(copy.match(/(\d+)\s*m\b/u)?.[1]);
      const camera = window.walkCamera.matrixWorld.elements;
      const renderedYaw = Math.atan2(-camera[8]!, camera[10]!);
      return (
        target?.getAttribute("aria-pressed") === "true" &&
        meters >= min &&
        meters <= max &&
        game.speed > 2 &&
        (!north || Math.cos(game.player.yaw) > 0.65) &&
        Math.cos(game.view - game.player.yaw) > 0.65 &&
        Math.cos(renderedYaw - game.player.yaw) > 0.55
      );
    },
    { min, max, north },
    { timeout: north ? 65000 : 36000 },
  );
  return routeReading(page);
}

async function reach221(page: Page) {
  await page.waitForFunction(
    () => {
      const copy = document.getElementById("destination")?.textContent ?? "";
      const meters = Number(copy.match(/(\d+)\s*m\b/u)?.[1]);
      return meters <= 221 && meters >= 210 && window.game.speed > 2;
    },
    undefined,
    { timeout: 16000 },
  );
  return routeReading(page);
}

async function releaseForward(page: Page) {
  const before = await reach221(page);
  await page.keyboard.up("w");
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.1);
  const stopped = await routeReading(page);
  await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");
  expect(stopped.relocations).toBe(before.relocations);
  expect(Math.hypot(stopped.x - before.x, stopped.z - before.z)).toBeLessThan(5);
  await page.keyboard.down("w");
  const resumed = await reachBand(page, 185, 207);
  expect(Math.hypot(resumed.x - stopped.x, resumed.z - stopped.z)).toBeGreaterThan(3);
  return { before, stopped, resumed };
}

async function lookBehind(page: Page) {
  const before = await reach221(page);
  await page.mouse.move(650, 390);
  await page.mouse.down();
  try {
    // About 170 degrees with the desktop canvas drag sensitivity.
    await page.mouse.move(1040, 390, { steps: 6 });
  } finally {
    await page.mouse.up();
  }
  const dragged = await routeReading(page);
  expect(angle(dragged.view, before.view)).toBeGreaterThan(2.25);
  await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");
  await page.waitForFunction((since) => performance.now() - since >= 1450, dragged.at);
  const held = await routeReading(page);
  expect(angle(held.view, dragged.view)).toBeLessThan(0.12);
  expect(Math.hypot(held.x - dragged.x, held.z - dragged.z)).toBeGreaterThan(4);
  await expect(page.locator("#target")).toHaveAttribute("aria-pressed", "true");
  const easingSample = await page.waitForFunction(
    ({ at, view }) => {
      const difference = window.game.view - view;
      const turn = Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference)));
      return turn > 0.15 ? { elapsed: performance.now() - at, turn } : false;
    },
    dragged,
    { timeout: 4500 },
  );
  const easing = await easingSample.jsonValue();
  if (!easing) throw new Error("The route camera never resumed turning.");
  expect(easing.elapsed).toBeGreaterThan(1500);
  expect(easing.turn).toBeLessThan(0.8);
  return { before, dragged, held, easing };
}

for (const scenario of [
  { id: "held", title: "04-C 科学楼持续跑过大南校门，镜头跟上向北转弯" },
  { id: "release", title: "04-C 科学楼余 221 米松开 W，再按时保持路线和镜头跟随" },
  { id: "drag", title: "04-C 科学楼边跑边拖拽环视，保留跟随并平缓回正" },
] as const) {
  test(scenario.title, async ({ page }, info) => {
    test.setTimeout(125000);
    await seedSave(page, {
      ...new Game().snapshot(),
      player,
      view: -9.508968694359211,
      pitch: -0.09,
    });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript(() =>
      localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
    );
    await page.goto("/?quality=balanced");
    await expect(page.locator("#hud")).toBeVisible({ timeout: 20000 });
    await page.locator("#pause").click();
    await page.locator("#birdOpen").click();
    await page.locator("#birdSearch").fill("科学楼");
    await page.locator(`#birdList button[data-key="${scienceKey}"]`).click();
    await page.locator("#birdPoint").click();
    const target = page.locator("#target");
    await expect(target).toHaveAttribute("data-route", "ready", { timeout: 20000 });
    await expect(target).toContainText("隔着校界");
    await expect(target).toContainText("大南校门");
    expect(await page.evaluate(() => window.game.player)).toEqual(player);

    await page.keyboard.press("g");
    await expect(target).toHaveAttribute("aria-pressed", "true");
    const start = await routeReading(page);
    const notice = page.locator("#notice");
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    try {
      const north = await reachBand(page, 222, 300, true);
      expect(angle(north.view, start.view)).toBeGreaterThan(Math.PI / 2);
      expect(north.z - start.z).toBeGreaterThan(100);
      const gesture =
        scenario.id === "release"
          ? await releaseForward(page)
          : scenario.id === "drag"
            ? await lookBehind(page)
            : undefined;
      const middle = await reachBand(page, 105, 177);
      const finalTurn = await reachBand(page, 35, 85);
      expect(middle.z - north.z).toBeLessThan(-35);
      await info.attach("science-walk-readings", {
        body: JSON.stringify({ start, north, gesture, middle, finalTurn }),
        contentType: "application/json",
      });
      await expect(notice).toHaveText("已抵达 · 科学楼", { timeout: 25000 });
    } finally {
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
    }

    await expect(page.locator("#world")).toHaveAttribute("data-travel", "walk");
    await expect(page.locator("#location")).toHaveText("科学楼");
    await expect(page.locator("#center")).toHaveAccessibleName("面向科学楼");
    await expect(page.locator("#destination")).toContainText("科学楼 · 仅外观");
    expect((await routeReading(page)).relocations).toBe(start.relocations);
    await page.waitForFunction(
      ([x, z]) => {
        const { position, matrixWorld } = window.walkCamera;
        const camera = matrixWorld.elements;
        const renderedYaw = Math.atan2(-camera[8]!, camera[10]!);
        const bearing = Math.atan2(x! - position.x, position.z - z!);
        return Math.abs(window.game.speed) < 0.1 && Math.cos(renderedYaw - bearing) > 0.99;
      },
      scienceEntrance,
      { timeout: 5000 },
    );
    await page.screenshot({
      path: info.outputPath("science-facade.jpg"),
      quality: 93,
      style: "#hud { visibility: hidden !important; }",
    });
    await expect(notice).toBeHidden({ timeout: 6000 });
    await expect(page.locator("#destination")).toContainText("科学楼 · 仅外观");
  });
}
