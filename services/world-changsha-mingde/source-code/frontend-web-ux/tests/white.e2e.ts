import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";

const scale = (page: Page) =>
  page
    .locator("#scale")
    .evaluate((el) => el.getBoundingClientRect().width / parseFloat(el.textContent!));
const north = (page: Page) => page.locator("#north").evaluate((el) => Number(el.getAttribute("x")));

test("white map compass, scale and high resolution PNG follow the current view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/white.html");
  await expect(page.locator("#save")).toBeEnabled();
  const bearing = await north(page);
  expect(bearing).toBeGreaterThan(0);
  await page.keyboard.press("2");
  expect(await north(page)).toBeCloseTo(0);
  const initial = await scale(page);
  // In the north-up Sculta survey the gate and lake anchors differ by 83 m along Z.
  const gate = await page.getByText("东门", { exact: true }).boundingBox();
  const lake = await page.getByText("屈子湖", { exact: true }).boundingBox();
  expect((gate!.y - lake!.y) / 83).toBeCloseTo(initial, 2);
  await page.keyboard.press("=");
  expect(await scale(page)).toBeCloseTo(1.2 * initial, 2);
  const field = (await page.getByText("田径场", { exact: true }).boundingBox())!;
  const download = async () => {
    const pending = page.waitForEvent("download");
    await page.locator("#save").click();
    const file = await pending;
    expect(file.suggestedFilename()).toMatch(/明德中学-白模正俯视\.png$/);
    const png = sharp(await file.path());
    expect(await png.metadata()).toMatchObject({ format: "png", width: 3200, height: 1800 });
    // The dark lettering over the pale pitch disappears when labels are off.
    const crop = await png
      .extract({
        left: Math.round(field.x * 2.5),
        top: Math.round(field.y * 2.5),
        width: Math.round(field.width * 2.5),
        height: Math.round(field.height * 2.5),
      })
      .greyscale()
      .raw()
      .toBuffer();
    return crop.filter((value) => value < 105).length;
  };
  expect(await download()).toBeGreaterThan(50);
  await page.keyboard.press("l");
  await expect(page.locator(".tag:visible")).toHaveCount(0);
  expect(await download()).toBeLessThan(10);
  expect(await scale(page)).toBeCloseTo(1.2 * initial, 2);
  await page.keyboard.press("ArrowRight");
  expect(await north(page)).toBeGreaterThan(0);
  await page.keyboard.press("Home");
  expect(await north(page)).toBeCloseTo(bearing);
  await expect(page.locator("#home")).toHaveAttribute("aria-pressed", "true");
});

test("phone white view supports pinch, recenter and a compact landscape toolbar", async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/white.html");
    await expect(page.locator("#save")).toBeEnabled();
    await expect(page.locator("nav")).toBeInViewport({ ratio: 1 });
    const before = await scale(page);
    const session = await ctx.newCDPSession(page);
    const fingers = (r: number) => [
      { id: 1, x: 160 - r, y: 280 },
      { id: 2, x: 160 + r, y: 280 },
    ];
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: fingers(35),
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(55) });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => scale(page)).toBeGreaterThan(before * 1.2);
    await page.locator("#home").tap();
    await expect.poll(() => scale(page)).toBeCloseTo(before);
    await page.setViewportSize({ width: 844, height: 328 });
    await page.locator("#top").tap();
    await expect.poll(() => north(page)).toBeCloseTo(0);
    await expect(page.locator("nav")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".tag:visible")).toHaveCount(6);
  } finally {
    await ctx.close();
  }
});
