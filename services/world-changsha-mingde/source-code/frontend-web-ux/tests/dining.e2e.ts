import { expect, test, type Page } from "@playwright/test";

async function arrive(page: Page, x: number, z: number, yaw: number) {
  await page.addInitScript(
    (save) => {
      const key = "world-changsha-mingde.walk.v1";
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    { v: 1, x, z, yaw, pitch: 0, altitude: 0, visited: ["garden"], flying: false, dusk: false },
  );
  await page.goto("/?prefetch=0");
  await ready(page);
}
async function ready(page: Page) {
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk", { timeout: 16000 });
  await expect(page.locator("#boot")).toHaveCount(0);
}
function interiors(page: Page) {
  return page.evaluate(
    () =>
      performance
        .getEntriesByType("resource")
        .filter((e) => /\/dining-interior(?:-.*\.js|\.ts)(?:\?|$)/.test(e.name)).length,
  );
}
function position(page: Page, axis: 0 | 1) {
  return page
    .locator("#world")
    .evaluate((el, index) => Number(el.dataset.position!.split(",")[index]), axis);
}

test("enter 学生食堂, reload inside and return through the north door", async ({ page }) => {
  test.setTimeout(48000);
  await arrive(page, 40, 78.5, Math.PI);
  expect(await interiors(page)).toBe(1);
  await page.keyboard.down("w");
  try {
    await expect.poll(() => position(page, 1), { timeout: 16000 }).toBeGreaterThan(95);
  } finally {
    await page.keyboard.up("w");
  }
  await page.keyboard.press("f");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
  await page.reload();
  await ready(page);
  expect(await position(page, 1)).toBeGreaterThan(95);
  expect(await interiors(page)).toBe(1);
  await page.keyboard.down("s");
  try {
    await expect.poll(() => position(page, 1), { timeout: 14000 }).toBeLessThan(86);
  } finally {
    await page.keyboard.up("s");
  }
});

test.describe("compact dining", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("the west approach loads the interior once and the touch stick reaches 教师食堂", async ({
    page,
  }) => {
    test.setTimeout(42000);
    await arrive(page, 7.5, 119, Math.PI / 2);
    expect(await interiors(page)).toBe(0);
    const stick = await page.locator("#stick").boundingBox();
    const x = stick!.x + stick!.width / 2,
      y = stick!.y + stick!.height / 2;
    const input = await page.context().newCDPSession(page);
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    try {
      await input.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: y - 44 }],
      });
      await expect.poll(() => position(page, 0), { timeout: 20000 }).toBeGreaterThan(30);
    } finally {
      await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    expect(await position(page, 0)).toBeLessThan(36.8);
    expect(await interiors(page)).toBe(1);
    await page.locator("#flight").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
    await expect(page.locator("#elevation")).toBeHidden();
  });
});

test("生日角 opens from the floor guide, stays in 学生食堂 and reloads beside the same window table", async ({
  page,
}) => {
  test.setTimeout(46000);
  await page.goto("/sky-view?prefetch=0");
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
  await page.locator("#levels").click();
  await page.locator("#campus-floors").click();
  await page.locator("#school-building").selectOption("dining");
  const link = page.getByRole("link", { name: "窗边生日角" });
  await expect(link).toHaveAttribute("href", "/?place=birthday");
  expect(await interiors(page)).toBe(0);
  await link.click();
  await ready(page);
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-position", "48.36,91.16,0.00");
  await expect(world).toHaveAttribute("data-place", "student-dining");
  expect(await interiors(page)).toBe(1);
  await page.locator("#viewpoint").click();
  await expect(world).toHaveAttribute("data-camera", "first");
  await page.reload();
  await ready(page);
  await expect(world).toHaveAttribute("data-camera", "first");
  await expect(world).toHaveAttribute("data-position", "48.36,91.16,0.00");
  await page.keyboard.down("w");
  try {
    await expect.poll(() => position(page, 0), { timeout: 3500 }).toBeGreaterThan(48.64);
  } finally {
    await page.keyboard.up("w");
  }
  expect(await position(page, 0)).toBeLessThan(48.84);
});
