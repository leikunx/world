import { expect, test, type Page } from "@playwright/test";
import { frame, west } from "../src/pages/home/arts/axes";
import type { Point } from "../src/pages/home/game";

// 412 → 413 → 414 → 426. Drive the normal controls, even at the landings.
// Floor coordinates describe destinations only. Never set view or position.
const w = (x: number, z: number) => frame(west, x, z);
const outside = [
  { x: 439.02, z: 407.79 },
  { x: 449.3, z: 406.4 },
  { x: 452.01, z: 398.17 },
  { x: 453.83, z: 392.28 },
  { x: 458.8, z: 388.65 },
  { x: 461, z: 386.98 },
  w(-7.9, 0),
  w(-3.53, 0),
  w(-3.54, 2.48),
  w(-1.55, 4.78),
];
const stair = [w(25.2, 9), w(25.2, 19), w(29.8, 19), w(29.8, 10.34), w(33.24, 10.34), w(33.24, 19)];
const seats = [w(30.3, 19.66), w(26, 19.66), w(26, 14.38), w(14, 14.38), w(14, 17)];
const door = (x: number) => [w(x, 4.78), w(x, 9)];

async function position(page: Page) {
  return page.evaluate(() => {
    const g = window.game;
    return {
      ...g.player,
      y: g.height,
      view: g.view,
      floor: g.footSupport?.floor,
      air: g.flying,
      hint: g.walks?.roomAt(g.player.x, g.player.z, g.height)?.hint,
    };
  });
}
async function walk(page: Page, target: Point) {
  const start = await position(page);
  const dx = target.x - start.x,
    dz = target.z - start.z;
  if (Math.hypot(dx, dz) < 0.24) return start;
  const angle = Math.atan2(dx, -dz) - start.view;
  const drag = -Math.atan2(Math.sin(angle), Math.cos(angle)) / 0.0075;
  if (Math.abs(drag) >= 4) {
    await page.mouse.move(640, 358);
    await page.mouse.down();
    await page.mouse.move(640 + drag, 358);
    await page.mouse.up();
  }
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z }) => {
        const p = window.game.player;
        return Math.hypot(x - p.x, z - p.z) < 0.31;
      },
      target,
      { timeout: Math.max(4800, Math.hypot(dx, dz) * 1200 + 2400) },
    );
  } catch {
    throw Error(JSON.stringify({ start, target, stopped: await position(page) }));
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed < 0.06);
  const actual = await position(page);
  expect(actual.air).toBe(false);
  expect(Math.hypot(actual.x - target.x, actual.z - target.z)).toBeLessThan(0.5);
  return actual;
}
test("412–426 · walk in through the exhibition lobby, sit and return through the gallery", async ({
  page,
}, info) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.waitForFunction(
    () => window.game && performance.getEntriesByName("xmu-playable").length,
  );
  await page.locator("#mapButton").click();
  await page.getByRole("button", { name: "传送到艺术学院", exact: true }).click();
  await expect(page.locator("#location")).toHaveText("艺术学院");
  const route = async (name: string, path: Point[]) => {
    const log = [];
    for (const [i, target] of path.entries()) {
      const actual = await walk(page, target);
      log.push(actual);
      if ([0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20, 22].includes(i))
        await page.screenshot({ path: info.outputPath(name + "-" + i + ".jpg"), quality: 84 });
    }
    await info.attach(name, { body: JSON.stringify(log), contentType: "application/json" });
    return log;
  };
  const outbound = await route("out", [...outside, ...door(16.35), ...stair, ...seats]);
  expect(outbound[0]).toMatchObject({ x: 439.02, z: 407.79, y: 17 });
  expect(outbound[4]!.y).toBeCloseTo(22.28);
  expect(outbound[11]!.floor).toBe(2);
  expect(outbound[17]!.floor).toBe(3);
  expect(outbound.at(-1)!.y).toBeCloseTo(26.72);
  await page.locator("#sit").click();
  await expect(page.locator("#recital")).toHaveAttribute("data-chair", /^main-/);
  await page.screenshot({ path: info.outputPath("seated.jpg") });
  await page.locator("#stand").click();
  const inbound = await route("back", [...outside, ...door(5.24), ...stair, ...seats].reverse());
  expect(inbound.at(-1)!.y).toBeCloseTo(17);
  expect(errors).toEqual([]);
});
