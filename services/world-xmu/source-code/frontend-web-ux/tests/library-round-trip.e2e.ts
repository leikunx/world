import { expect, test, type Page } from "@playwright/test";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const gate = { name: "大南校门", key: "b392865", x: -756, z: -520, aimX: -745.8, aimZ: -510 };
// SIM-1 estimate independent of the runtime frame. From the midpoint of
// 409154036's east edge, travel 10.5 m out for the stop and 4.2 m in to aim.
const library = {
  name: "图书馆",
  key: "b382413",
  x: -772.570567,
  z: -460.527344,
  aimX: -786.261773,
  aimZ: -465.879062,
};

test.use({ viewport: { width: 1360, height: 800 } });

async function walkAndLook(page: Page, stop: typeof gate) {
  const before = await page.evaluate(() => window.game.relocations);
  await page.locator("#pause").click();
  await page.locator("#birdOpen").click();
  await page.locator("#birdSearch").fill(stop.name);
  await page.locator('#birdList button[data-key="' + stop.key + '"]').click();
  await page.locator("#birdPoint").click();
  const target = page.locator("#target");
  await expect(target).toHaveAttribute("data-route", "ready", { timeout: 25000 });
  await page.keyboard.press("g");
  await expect(target).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await expect(page.locator("#notice")).toContainText("已抵达 · " + stop.name, {
      timeout: 40000,
    });
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  const center = page.locator("#center");
  await expect(center).toHaveAccessibleName("面向" + stop.name);
  const alignment = () =>
    page.evaluate(({ aimX, aimZ }) => {
      const g = window.game;
      return Math.cos(Math.atan2(aimX - g.player.x, g.player.z - aimZ) - g.view);
    }, stop);
  await expect.poll(alignment).toBeGreaterThan(0.9999);
  await page.waitForFunction(() => Math.abs(window.game.speed) < 0.01);
  const end = await page.evaluate(() => {
    const g = window.game;
    return {
      player: g.player,
      turn: g.view,
      pitch: g.pitch,
      relocations: g.relocations,
      walking: g.walkingOnGround,
      first: g.roomView,
    };
  });
  expect(end.relocations).toBe(before);
  expect(end.walking).toBe(true);
  expect(end.first).toBe(false);
  expect(Math.hypot(end.player.x - stop.x, end.player.z - stop.z)).toBeLessThan(3);
  await expect
    .poll(async () => {
      const saved = (await stored(page))?.state?.player;
      return saved ? Math.hypot(saved.x - stop.x, saved.z - stop.z) : Infinity;
    })
    .toBeLessThan(3);
  if (stop === library) await expect(target).toContainText("阅览室暂未开放");
  console.log(stop.name, JSON.stringify(end));
  await page.screenshot({ path: test.info().outputPath(stop.key + "-arrival.jpg"), quality: 91 });
  // A normal mouse drag should give control back at both entrances. Complete
  // a full orbit in both directions, then exercise the explicit face action.
  for (const direction of [-1, 1]) {
    const start = 680 - direction * 419;
    await page.mouse.move(start, 390);
    await page.mouse.down();
    try {
      for (let step = 1; step <= 4; step++) {
        await page.mouse.move(start + direction * 209.5 * step, 390, { steps: 12 });
        if (step === 1) expect(await alignment()).toBeLessThan(0.15);
        if (step === 2 || step === 3)
          await page.screenshot({
            path: test.info().outputPath(stop.key + "-" + direction + "-" + step + ".jpg"),
            quality: 84,
          });
      }
    } finally {
      await page.mouse.up();
    }
    expect(await alignment()).toBeGreaterThan(0.995);
  }
  await page.mouse.move(400, 440);
  await page.mouse.down();
  await page.mouse.move(650, 440, { steps: 12 });
  await page.mouse.up();
  expect(await alignment()).toBeLessThan(0);
  await page.keyboard.press("c");
  await expect.poll(alignment).toBeGreaterThan(0.9999);
  expect(await page.evaluate(() => window.game.player)).toMatchObject({
    x: end.player.x,
    z: end.player.z,
  });
}

test("R03 步行往返图书馆和大南校门，停稳面向入口，两侧可环顾回正", async ({ page }) => {
  test.setTimeout(135000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const player = { x: -755.97, z: -520.26, yaw: 2.36 };
  await seedSave(page, { ...new Game().snapshot(), player, view: player.yaw });
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?quality=high");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 25000,
  });
  await walkAndLook(page, library);
  await walkAndLook(page, gate);
  expect(errors).toEqual([]);
});

test("图书馆高拱在对街、半阶和门口保持可见，前廊显示开放范围", async ({ page }) => {
  test.setTimeout(50000);
  await page.addInitScript(() =>
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false })),
  );
  await page.goto("/?quality=high");
  await expect(page.locator("#hud")).toBeVisible({ timeout: 25000 });
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-buildings", "ready", { timeout: 25000 });
  await expect(world).toHaveAttribute("data-materials", "ready", { timeout: 25000 });
  // Independent first-person reference views. Only the separate route test
  // qualifies the approach as walked. The first is beyond the opposite curb
  // of 155906971. The two staggered views face the same arch from the steps.
  for (const [tag, x, z, yaw, pitch] of [
    ["approach", -754.688176, -453.537345, -1.198170334, -0.377267],
    ["stairs", -780.309888, -464.679912, -1.371983837, -0.644611],
    ["porch", -784.36771, -465.890275, -1.576715929, -0.333805],
  ] as const) {
    const delta = await page.evaluate(
      ({ x, z, yaw, pitch }) => {
        const g = window.game;
        if (!g.teleport({ x, z }, yaw, pitch)) return Infinity;
        g.roomView = true;
        return Math.hypot(g.player.x - x, g.player.z - z);
      },
      { x, z, yaw, pitch },
    );
    expect(delta).toBeLessThan(0.1);
    if (tag === "approach") await expect(page.locator("#location")).toHaveText("图书馆");
    else {
      await expect(page.locator("#location")).toHaveText("图书馆 · 正门");
      await expect(page.locator("#target")).toContainText("阅览室暂未开放");
    }
    await page.evaluate(async () => {
      for (let i = 0; i < 36; i++) await new Promise(requestAnimationFrame);
    });
    await page.screenshot({ path: test.info().outputPath("library-" + tag + ".jpg"), quality: 93 });
  }
});
