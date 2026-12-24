import { expect, test, type Page } from "@playwright/test";

async function arrive(page: Page, u?: number, v = 0) {
  if (u !== undefined) {
    const s = Math.sin(-0.704),
      c = Math.cos(-0.704);
    const x = -25.38 + c * u + s * v,
      z = 109.46 - s * u + c * v;
    const yaw = 0.704 + (v < 0 ? -Math.PI : 0);
    await page.addInitScript(
      (save) => localStorage.setItem("world-changsha-mingde.walk.v1", JSON.stringify(save)),
      { v: 1, x, z, yaw, pitch: -0.28, altitude: 0, flying: false, dusk: false, visited: [] },
    );
  }
  await page.goto(u === undefined ? "/?gate=south&prefetch=0" : "/?prefetch=0");
  const world = page.locator("#world");
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 15000 });
  await expect(world).toHaveAttribute("data-district", "ready");
  await expect(world).toHaveAttribute("data-mode", "walk");
  await expect(page.getByRole("button", { name: "关闭南门铁帘" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "南门铁帘已开启" })).toHaveCount(1);
  return page.locator("#south-door");
}
async function atPhase(page: Page, phase: string) {
  await expect(page.locator("#south-door")).toHaveAttribute("data-phase", phase, { timeout: 8500 });
}
async function walk(page: Page, direction: 1 | -1, threshold: number, blocked = false) {
  const key = direction === 1 ? "w" : "s";
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ direction, threshold }) => {
        const [x, z] = document
          .querySelector<HTMLElement>("#world")!
          .dataset.position!.split(",")
          .map(Number);
        const v = (x! + 25.38) * Math.sin(-0.704) + (z! - 109.46) * Math.cos(-0.704);
        return direction * v >= threshold;
      },
      { direction, threshold },
      { timeout: 8500 },
    );
    // Keep pressing against a closed door, including in the faster run mode.
    if (blocked) {
      await page.keyboard.down("Shift");
      await page.waitForTimeout(350);
      await page.keyboard.up("Shift");
      const v = await page.locator("#world").evaluate((el) => {
        const [x, z] = el.dataset.position!.split(",").map(Number);
        return (x! + 25.38) * Math.sin(-0.704) + (z! - 109.46) * Math.cos(-0.704);
      });
      expect(direction * v).toBeLessThan(-0.59);
      expect(direction * v).toBeGreaterThan(-1.04);
    }
  } finally {
    await page.keyboard.up(key);
  }
}

test("close and reopen on foot from both sides, then fly using E", async ({ page }) => {
  test.setTimeout(55000);
  const button = await arrive(page);
  for (const direction of [1, -1] as const) {
    await page.keyboard.press("e");
    await atPhase(page, "closed");
    await expect(button).toHaveAttribute("aria-label", "打开南门铁帘");
    await expect(page.getByRole("status").filter({ hasText: "南门铁帘已关闭" })).toHaveCount(1);
    await walk(page, direction, -1, true);
    await page.keyboard.press("e");
    await atPhase(page, "open");
    await walk(page, direction, 4);
  }
  const world = page.locator("#world");
  await page.keyboard.press("f");
  await expect(world).toHaveAttribute("data-mode", "flight");
  await expect(button).toBeHidden();
  await page.keyboard.down("e");
  try {
    await expect
      .poll(() => world.evaluate((el) => Number(el.dataset.position!.split(",")[2])))
      .toBeGreaterThan(12);
  } finally {
    await page.keyboard.up("e");
  }
  await page.keyboard.press("f");
  await expect(world).toHaveAttribute("data-mode", "walk");
  await expect(button).toBeVisible();
  await atPhase(page, "open");
});

test("a player entering the moving gate triggers a safety reversal and inhibits closing", async ({
  page,
}) => {
  const button = await arrive(page);
  await button.click();
  await atPhase(page, "closing");
  await walk(page, 1, -0.55);
  await atPhase(page, "sensor");
  await atPhase(page, "open");
  await expect(button).toContainText("请离开门轨");
  await button.click();
  await atPhase(page, "open");
  await expect(button).toContainText("请离开门轨");
  await walk(page, 1, 3);
  await button.click();
  await atPhase(page, "closing");
  await page.keyboard.press("e");
  await atPhase(page, "open");
});

test.describe("3D wall switches", () => {
  test.use({ viewport: { width: 1280, height: 768 } });
  for (const side of [-1, 1])
    test(
      "green opens, red closes on the " + (side > 0 ? "street" : "campus") + " face",
      async ({ page }) => {
        const button = await arrive(page, 5.37 * side, 2.64 * side);
        // The camera looks straight at the switch. Project its red and green centres.
        const tap = (y: number) =>
          page.mouse.click(
            640,
            384 -
              (384 * Math.tan(Math.atan2(y - 1.785, 2.64 - 1.094) + 0.28)) /
                Math.tan((57 * Math.PI) / 360),
          );
        await tap(1.451);
        await atPhase(page, "open");
        await tap(1.213);
        await atPhase(page, "closing");
        await expect.poll(() => button.evaluate((el) => Number(el.dataset.open))).toBeLessThan(80);
        await tap(1.213);
        await atPhase(page, "closing");
        await tap(1.451);
        await atPhase(page, "opening");
        await atPhase(page, "open");
      },
    );
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]) {
  test.describe("touch " + viewport.width, () => {
    test.use({ hasTouch: true, isMobile: true, viewport });
    test("tap to close, reverse and open without hitting the directional stick", async ({
      page,
    }) => {
      const button = await arrive(page);
      await expect(button.locator("kbd")).toBeHidden();
      await button.tap();
      await atPhase(page, "closing");
      await expect.poll(() => button.evaluate((el) => Number(el.dataset.open))).toBeLessThan(75);
      await button.tap();
      await atPhase(page, "opening");
      await atPhase(page, "open");
      await button.tap();
      await atPhase(page, "closed");
      await button.tap();
      await atPhase(page, "open");
    });
  });
}
