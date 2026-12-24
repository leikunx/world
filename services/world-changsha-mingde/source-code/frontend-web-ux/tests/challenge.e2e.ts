import { expect, test, type Page } from "@playwright/test";

const panel = (page: Page) => page.locator("#east-run");
async function ready(page: Page) {
  await page.goto("/?place=clock&prefetch=0&view=first");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk", { timeout: 20_000 });
  await expect(page.locator("#boot")).toHaveCount(0);
}
async function drive(page: Page, key: string, axis: number, target: number, sign = -1) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, target, sign }) => {
        const position = document.querySelector<HTMLCanvasElement>("#world")!.dataset.position!;
        return (Number(position.split(",")[axis]) - target) * sign >= 0;
      },
      { axis, target, sign },
      { timeout: 12500 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}

test("start on demand, pause, sprint around the book and keep the gate run best across reloads", async ({
  page,
}) => {
  test.setTimeout(55000);
  const reads: string[] = [];
  page.on("request", (r) => {
    if (/\/challenge(?:-.*\.js|\.ts)/.test(r.url())) reads.push(r.url());
  });
  await ready(page);
  expect(reads).toHaveLength(0);
  await page.keyboard.press("y");
  await expect(panel(page)).toHaveAttribute("data-phase", "running");
  expect(reads).toHaveLength(1);
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
  await page.locator("#pause").click();
  await expect(panel(page)).toHaveAttribute("data-phase", "paused");
  const clock = panel(page).locator(".run-count b");
  const before = await clock.textContent();
  await page.waitForTimeout(360);
  expect(await clock.textContent()).toBe(before);
  await page.locator("#resume").click();
  await expect(panel(page)).toHaveAttribute("data-phase", "running");
  await page.keyboard.down("Shift");
  try {
    await drive(page, "w", 0, 118);
    await expect(panel(page)).toHaveAttribute("data-passed", "2");
    await drive(page, "d", 1, -40.3);
    await drive(page, "w", 0, 92);
    await expect(panel(page)).toHaveAttribute("data-passed", "3");
    await drive(page, "a", 1, -34.4, 1);
    await drive(page, "w", 0, 81.5);
  } finally {
    await page.keyboard.up("Shift");
  }
  await expect(panel(page)).toHaveAttribute("data-phase", "won");
  const result = (await panel(page).locator("strong").innerText()).match(/\d+\.\d{2}/)![0];
  await page.locator("#east-run-retry").click();
  await expect(panel(page)).toHaveAttribute("data-passed", "0");
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
  await page.keyboard.press("y");
  await expect(panel(page)).toBeHidden();
  expect(reads).toHaveLength(1);
  await page.reload();
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 20000 });
  await page.keyboard.press("y");
  await expect(panel(page).locator(".run-count small")).toHaveText("最佳 " + result);
  await page.locator("#bike").click();
  await expect(panel(page)).toBeHidden();
});

test.describe("compact gate run", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("the idle countdown expires, retry resets the clock and the touch exit closes it", async ({
    page,
  }) => {
    await page.clock.install();
    await ready(page);
    await page.locator("#pause").tap();
    await page.locator("#challenge").tap();
    await expect(panel(page)).toHaveAttribute("data-phase", "running");
    await page.clock.fastForward(46000);
    await expect(panel(page)).toHaveAttribute("data-phase", "timeout");
    await page.locator("#east-run-retry").tap();
    await expect(panel(page)).toHaveAttribute("data-phase", "running");
    await expect(panel(page)).toHaveAttribute("data-passed", "0");
    await page.locator("#east-run-exit").tap();
    await expect(panel(page)).toBeHidden();
  });
});
