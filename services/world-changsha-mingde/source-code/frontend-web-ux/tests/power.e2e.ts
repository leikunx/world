import { expect, test } from "@playwright/test";

test("the lake sleeps, input wakes it and the last position is saved", async ({ page }) => {
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window);
    let frames = 0;
    window.requestAnimationFrame = (cb) =>
      next((t) => {
        frames++;
        cb(t);
      });
    Object.defineProperty(window, "walkFrames", { get: () => frames });
  });
  const callbacks = () =>
    page.evaluate(() => (window as Window & typeof globalThis & { walkFrames: number }).walkFrames);
  const canvas = page.locator("#world");
  const pose = () => canvas.getAttribute("data-position");
  async function settled() {
    const before = await callbacks();
    await page.waitForTimeout(420);
    expect(await callbacks()).toEqual(before);
  }
  await page.setViewportSize({ width: 1800, height: 1440 });
  await page.goto("/?place=lake&prefetch=0");
  await expect(canvas).toHaveAttribute("data-place", "lake");
  await page.waitForTimeout(2000);
  await settled();
  const width = () => canvas.evaluate((el: HTMLCanvasElement) => el.width);
  const full = await width();
  for (const key of ["w", "s"]) {
    const from = await pose();
    await page.keyboard.down(key);
    await expect.poll(pose).not.toEqual(from);
    await expect.poll(width).toBeLessThan(full);
    await page.keyboard.up(key);
    await expect.poll(width).toBe(full);
    await page.waitForTimeout(230);
    await settled();
  }
  const last = await pose();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const st = JSON.parse(localStorage.getItem("world-changsha-mingde.walk.v1") ?? "null");
        return st && [st.x, st.z, st.altitude].map((n) => n.toFixed(2)).join(",");
      }),
    )
    .toEqual(last);
  await page.locator("#help").click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.waitForTimeout(200);
  await settled();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.keyboard.press("l");
  await expect(canvas).toHaveAttribute("data-time", "dusk");
});
