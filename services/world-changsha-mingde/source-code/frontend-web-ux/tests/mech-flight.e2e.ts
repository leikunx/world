import { test, expect, type Page } from "@playwright/test";

const world = (page: Page) => page.locator("#world");
async function start(page: Page) {
  await page.goto("/?land=-106.6,-64.2,0&view=third&prefetch=0");
  await expect(world(page)).toHaveAttribute("data-actor", "changfeng", { timeout: 24000 });
  await page.locator("#flight").click();
  await expect(world(page)).toHaveAttribute("data-flight-phase", "cruise", { timeout: 15000 });
  await expect(world(page)).toHaveAttribute("data-animation", "Hover");
}
const metric = async (page: Page, name: string) =>
  Number(await world(page).getAttribute("data-pilot-" + name));
test("Changfeng rotates into the direction of flight and uses Drop on approach", async ({
  page,
}) => {
  test.setTimeout(55000);
  await start(page);
  const w = world(page),
    keys = page.keyboard;
  await keys.down("d");
  try {
    await expect(w).toHaveAttribute("data-animation", "Glide");
    await expect.poll(() => metric(page, "yaw")).toBeGreaterThan(1.32);
  } finally {
    await keys.up("d");
  }
  await expect(w).toHaveAttribute("data-animation", "Hover");
  const held = await metric(page, "yaw");
  await keys.down("e");
  try {
    await expect.poll(() => metric(page, "tilt")).toBeGreaterThan(0.1);
  } finally {
    await keys.up("e");
  }
  expect(await metric(page, "yaw")).toBeCloseTo(held, 4);
  await keys.down("q");
  try {
    await expect.poll(() => metric(page, "tilt")).toBeLessThan(-0.08);
  } finally {
    await keys.up("q");
  }
  const landing = (await w.getAttribute("data-position"))!.split(",").slice(0, 2);
  await keys.press("f");
  await expect(w).toHaveAttribute("data-animation", "Drop");
  await expect(w).toHaveAttribute("data-canopy", "0.000");
  await expect(w).toHaveAttribute("data-airframe", "thrust");
  await keys.down("a");
  try {
    await expect.poll(() => metric(page, "bank")).toBeGreaterThan(0.05);
  } finally {
    await keys.up("a");
  }
  await expect(w).toHaveAttribute("data-flight-phase", "ground", { timeout: 12000 });
  expect((await w.getAttribute("data-position"))!.split(",").slice(0, 2)).toEqual(landing);
  await expect(w).toHaveAttribute("data-animation", "Idle");
  expect(await w.getAttribute("data-pilot-yaw")).toBeNull();
  expect(await page.pageErrors()).toEqual([]);
});

test.describe("touch flight", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("the left stick turns the mech without rotating the chase camera", async ({ page }) => {
    test.setTimeout(45000);
    await start(page);
    const w = world(page),
      session = await page.context().newCDPSession(page);
    const box = (await page.locator("#stick").boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const pos = () => w.evaluate((el) => el.dataset.position!.split(",").map(Number));
    const origin = await pos();
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    try {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - 40, y }],
      });
      await expect(w).toHaveAttribute("data-animation", "Glide");
      await expect.poll(() => metric(page, "yaw")).toBeLessThan(-1.3);
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await session.detach();
    }
    await expect(w).toHaveAttribute("data-animation", "Hover");
    const result = await pos();
    expect(result[0]!).toBeLessThan(origin[0]! - 2);
    expect(result[1]!).toBeCloseTo(origin[1]!, 1);
    expect(await metric(page, "yaw")).toBeLessThan(-1.3);
    await expect.poll(async () => Math.abs(await metric(page, "bank"))).toBeLessThan(0.01);
    expect(await page.pageErrors()).toEqual([]);
  });
});
