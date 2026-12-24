import { expect, test, type Page } from "@playwright/test";

function inspection(page: Page) {
  return page.locator(".sheet img").evaluate((img) => {
    const frame = img.parentElement!;
    return {
      centerX: (frame.scrollLeft + frame.clientWidth / 2) / img.clientWidth,
      centerY: (frame.scrollTop + frame.clientHeight / 2) / img.clientHeight,
      left: frame.scrollLeft,
      top: frame.scrollTop,
      clipped: frame.scrollWidth < img.clientWidth || frame.scrollHeight < img.clientHeight,
    };
  });
}

test("a centre tap opens the library facade and keeps it in view through phone rotation", async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/?sheet=library&source=sculta");
    const image = page.locator(".sheet img");
    await image.tap();
    await expect(image).toHaveAttribute("aria-pressed", "true");
    const before = await inspection(page);
    expect(before.clipped).toBe(false);
    // The model front occupies the upper left of the sheet. Its unmarked
    // centre falls between views and looked like blank paper on a phone.
    expect(before.centerX).toBeCloseTo(0.34, 2);
    expect(before.centerY).toBeCloseTo(0.24, 2);
    await page.setViewportSize({ width: 844, height: 328 });
    await expect.poll(async () => (await inspection(page)).centerX).toBeCloseTo(before.centerX, 2);
    await expect.poll(async () => (await inspection(page)).centerY).toBeCloseTo(before.centerY, 2);
    await expect(page.locator("#jump")).toBeInViewport({ ratio: 1 });
    await page.locator("#reference").tap();
    await expect(image).toHaveAttribute("aria-pressed", "false");
  } finally {
    await ctx.close();
  }
});

test("a zoomed drawing pans by pointer or key without collapsing or clipping the edges", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1420, height: 850 });
  await page.goto("/?sheet=clock&source=sculta");
  const image = page.locator(".sheet img");
  await image.press("Enter");
  const frame = (await page.locator(".sheet").boundingBox())!;
  const x = frame.x + frame.width / 2,
    y = frame.y + frame.height / 2;
  const before = await inspection(page);
  expect(before.clipped).toBe(false);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 161, y - 81, { steps: 6 });
  await page.mouse.up();
  await expect(image).toHaveAttribute("aria-pressed", "true");
  const moved = await inspection(page);
  expect(moved.left - before.left).toBeCloseTo(161, 0);
  expect(moved.top - before.top).toBeCloseTo(81, 0);
  await page.keyboard.press("ArrowLeft");
  expect((await inspection(page)).left).toBeLessThan(moved.left);
  await image.press("Space");
  await expect(image).toHaveAttribute("aria-pressed", "false");
  await expect(image).toBeInViewport({ ratio: 0.995 });
});
