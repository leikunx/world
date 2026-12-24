import { expect, test, type Page } from "@playwright/test";

const journey = "/?place=covered-walk";
const world = (page: Page) => page.locator("#world");
const mode = (page: Page, value: string, timeout = 16000) =>
  expect(world(page)).toHaveAttribute("data-mode", value, { timeout });
const ready = (page: Page) => expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
function observe(page: Page) {
  const loads: string[] = [];
  page.on("request", (r) => {
    const name = /\/(covered-tour|dining-interior|school-interior)-[\w-]{8}\.js$/.exec(
      r.url(),
    )?.[1];
    if (name) loads.push(name);
  });
  return loads;
}

test("map trip starts only on selection and manual control releases the guide at the current position", async ({
  page,
}) => {
  test.setTimeout(48000);
  const loads = observe(page);
  await page.goto("/?prefetch=0");
  await ready(page);
  await page.locator("#map").click();
  await page.locator('.stations [data-id="walk"]').click();
  const link = page.getByRole("link", { name: /从教室沿长廊走到食堂/ });
  await expect(link).toHaveAttribute("href", journey);
  expect(loads).not.toContain("covered-tour");
  await link.click();
  await ready(page);
  await mode(page, "guided");
  await expect(page.locator("#target")).toContainText("学生食堂");
  expect(loads.filter((n) => n === "covered-tour")).toHaveLength(1);
  expect(loads).toContain("school-interior");
  expect(loads).not.toContain("dining-interior");
  const button = page.locator("#guide");
  await button.hover();
  // Hover during the guide's fade-in. Wait for the actual active colour,
  // so that the dark text cannot be hidden by the ordinary navy hover.
  await expect(button).toHaveCSS("background-color", "rgb(238, 163, 69)");
  await expect(button).toHaveCSS("color", "rgb(16, 35, 49)");
  await page.mouse.move(0, 0);
  await expect(button).toHaveCSS("background-color", "rgb(238, 163, 69)");
  await page.keyboard.down("w");
  try {
    await mode(page, "walk");
    await expect(button).toHaveAccessibleName("自动漫游");
  } finally {
    await page.keyboard.up("w");
  }
  await expect(world(page)).toHaveAttribute("data-animation", "Idle");
  const point = await world(page).getAttribute("data-position");
  expect(new URL(page.url()).searchParams.has("place")).toBe(false);
  await page.reload();
  await ready(page);
  await mode(page, "walk");
  await expect(world(page)).toHaveAttribute("data-position", point!);
  expect(loads.filter((n) => n === "covered-tour")).toHaveLength(1);
});

test.describe("touch wayfinding", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("from the dining floor guide, walk the sheltered route, pause and resume, then reload at lunch", async ({
    page,
  }) => {
    test.setTimeout(125000);
    const loads = observe(page);
    await page.goto("/sky-view?prefetch=0");
    await ready(page);
    await page.locator("#levels").tap();
    await page.locator("#campus-floors").tap();
    await page.locator("#school-building").selectOption("dining");
    const reading = page.locator("#reading");
    await expect(reading.locator("strong")).toHaveText("膳食堂 · 模型 3 层");
    const start = reading.getByRole("link", { name: "沿廊去食堂" });
    await expect(start).toHaveAttribute("href", journey);
    expect(loads).toEqual([]);
    await start.tap();
    await ready(page);
    await mode(page, "guided");
    await expect(world(page)).toHaveAttribute("data-camera", "third");
    const button = page.locator("#guide");
    await expect(page.locator("#place")).toHaveText("风雨长廊", { timeout: 23000 });
    await button.tap();
    await mode(page, "walk");
    await expect(button).toHaveAccessibleName("继续漫游");
    const position = await world(page).getAttribute("data-position");
    await page.locator("#viewpoint").tap();
    await expect(world(page)).toHaveAttribute("data-camera", "first");
    await expect(world(page)).toHaveAttribute("data-position", position!);
    expect(loads).not.toContain("dining-interior");
    await button.tap();
    await mode(page, "guided");
    await expect(world(page)).not.toHaveAttribute("data-position", position!);
    await mode(page, "walk", 80000);
    expect(loads.filter((n) => n === "dining-interior")).toHaveLength(1);
    await expect(world(page)).toHaveAttribute("data-place", "student-dining");
    await expect(world(page)).toHaveAttribute("data-position", "48.36,91.16,0.00");
    await page.reload();
    await ready(page);
    await mode(page, "walk");
    await expect(world(page)).toHaveAttribute("data-camera", "first");
    await expect(world(page)).toHaveAttribute("data-position", "48.36,91.16,0.00");
  });
});

test.describe("compact campus map", () => {
  test.use({ viewport: { width: 390, height: 690 }, isMobile: true, hasTouch: true });
  test("selecting a stop reveals the full group of actions without hiding close or the directory", async ({
    page,
  }) => {
    test.setTimeout(42000);
    await page.goto("/?prefetch=0");
    await ready(page);
    for (const [width, height] of [
      [390, 690],
      [320, 568],
      [360, 495],
      [667, 320],
      [844, 390],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.locator("#map").tap();
      const dialog = page.locator("#dialog");
      expect(await dialog.evaluate((el) => el.scrollTop)).toBe(0);
      for (const id of ["walk", "clock", "gym", "lake"]) {
        await page.locator('.stations [data-id="' + id + '"]').tap();
        // Playwright would scroll an offscreen control before tapping it.
        // Measure its entire hit area before doing anything else instead.
        const obscured = await dialog.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const controls = el.querySelectorAll("#close,#buildings,#choice a,#choice button");
          return Array.from(controls)
            .filter((button) => {
              const b = button.getBoundingClientRect();
              return (
                b.top < box.top ||
                b.left < box.left ||
                b.bottom > box.bottom ||
                b.right > box.right ||
                !button.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
              );
            })
            .map((b) => b.id || b.textContent);
        });
        expect(obscured, width + "×" + height + " " + id).toEqual([]);
      }
      await page.locator("#close").tap();
      await expect(dialog).not.toBeVisible();
    }
  });
});
