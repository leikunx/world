import { test, expect, type Page } from "@playwright/test";

// The projected anchor is at the bottom of the leader below each label.
async function anchor(page: Page, name: string) {
  return page
    .locator("#markers button")
    .filter({ hasText: name })
    .evaluate((pin) => {
      const box = pin.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.bottom + 12 };
    });
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const compass = document.getElementById("compass")!;
    const style = getComputedStyle(compass);
    const bar = parseFloat(style.getPropertyValue("--scale"));
    const metres = parseFloat(compass.querySelector("small")!.textContent!);
    const rects = (selector: string) =>
      [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((n) => n.offsetWidth)
        .map((n) => n.getBoundingClientRect());
    const obstacles = rects(".brand,nav,footer,.aerial,#compass,#credit,#hint.show,#ribbon.show");
    const pins = rects("#markers button");
    let overlaps = 0;
    for (const r of pins) {
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) overlaps++;
      for (const s of obstacles)
        if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top)
          overlaps++;
      obstacles.push(r);
    }
    return {
      overlaps,
      count: pins.length,
      bearing: parseFloat(style.getPropertyValue("--north")),
      pixelsPerMetre: bar / metres,
      fits: bar > 0 && bar <= compass.offsetWidth,
    };
  });
}

test("phone overview refits in both orientations and follows a pinch and two-finger pan", async ({
  browser,
  baseURL,
}) => {
  const portrait = { width: 390, height: 844 };
  const ctx = await browser.newContext({
    baseURL,
    viewport: portrait,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  try {
    const page = await ctx.newPage();
    await page.goto("/?view=bird&prefetch=0");
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "bird");
    const first = await layout(page);
    expect(first).toMatchObject({ overlaps: 0, fits: true });
    expect(first.count).toBe(10);
    await page.setViewportSize({ width: 844, height: 328 });
    await expect.poll(async () => (await layout(page)).bearing).not.toBeCloseTo(first.bearing);
    await expect(page.locator("#compass")).toBeInViewport({ ratio: 1 });
    const wide = await layout(page);
    expect(wide).toMatchObject({ overlaps: 0, fits: true });
    expect(wide.count).toBeGreaterThanOrEqual(6);
    await page.setViewportSize(portrait);
    await expect.poll(async () => (await layout(page)).bearing).toBeCloseTo(first.bearing);
    expect(await layout(page)).toEqual(first);
    const track = await anchor(page, "田径场");
    const session = await ctx.newCDPSession(page);
    const fingers = (radius: number, dx = 0, dy = 0) => [
      { id: 1, x: track.x + dx - radius, y: track.y + dy },
      { id: 2, x: track.x + dx + radius, y: track.y + dy },
    ];
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: fingers(40),
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(80) });
    await expect
      .poll(async () => (await layout(page)).pixelsPerMetre)
      .toBeCloseTo(2 * first.pixelsPerMetre);
    const fixed = await anchor(page, "田径场");
    expect(fixed.x).toBeCloseTo(track.x, 0);
    expect(fixed.y).toBeCloseTo(track.y, 0);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(80, 50, 80),
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => (await anchor(page, "田径场")).x).toBeCloseTo(track.x + 50, 0);
    expect((await anchor(page, "田径场")).y).toBeCloseTo(track.y + 80, 0);
    const panned = await layout(page);
    expect(panned.pixelsPerMetre).toBeCloseTo(2 * first.pixelsPerMetre);
    expect(panned.bearing).toBeCloseTo(first.bearing);
    await page.getByRole("button", { name: "重置鸟瞰" }).tap();
    await expect.poll(() => layout(page)).toEqual(first);
    expect(await anchor(page, "田径场")).toEqual(track);
    await page.locator("#markers button").filter({ hasText: "东门" }).tap();
    await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
    await expect(page.locator("#compass")).toBeHidden();
  } finally {
    await ctx.close();
  }
});

test("wheel zoom follows the east gate, Shift-drag stops at the campus edge and Home resets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1420, height: 850 });
  await page.goto("/?view=bird&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "bird");
  const first = await layout(page);
  const gate = await anchor(page, "东门");
  // Wheel over the button itself, just above its anchor.
  const x = Math.round(gate.x),
    y = Math.round(gate.y) - 24;
  const { mouse } = page;
  await mouse.move(x, y);
  await mouse.wheel(0, -2000);
  await expect
    .poll(async () => (await layout(page)).pixelsPerMetre)
    .toBeCloseTo(first.pixelsPerMetre * 3.8);
  const zoomed = await anchor(page, "东门");
  expect(zoomed.x).toBeCloseTo(x + (gate.x - x) * 3.8, 0);
  expect(zoomed.y).toBeCloseTo(y + (gate.y - y) * 3.8, 0);
  await page.keyboard.down("Shift");
  await mouse.move(800, 680);
  await mouse.down();
  await mouse.move(520, 600, { steps: 5 });
  await expect.poll(async () => (await anchor(page, "东门")).x).toBeCloseTo(zoomed.x - 280, 0);
  expect((await anchor(page, "东门")).y).toBeCloseTo(zoomed.y - 80, 0);
  await mouse.move(-3500, 600, { steps: 5 });
  await mouse.up();
  await page.keyboard.up("Shift");
  await expect(page.locator("#markers button").filter({ hasText: "东门" })).toBeHidden();
  await expect(page.locator("#markers button").filter({ hasText: "屈子湖" })).toBeInViewport();
  expect((await layout(page)).bearing).toBeCloseTo(first.bearing);
  await page.keyboard.press("Home");
  await expect.poll(() => layout(page)).toEqual(first);
  expect(await anchor(page, "东门")).toEqual(gate);
  await expect(page.locator("#overlay")).not.toHaveClass(/magnified/);
});

test("overhead orbit preserves horizontal drag and zoom keeps a bounded metre bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1420, height: 850 });
  await page.goto("/?view=bird&clean&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "bird");
  await page.keyboard.press("h");
  await expect.poll(() => layout(page)).toMatchObject({ count: 10, overlaps: 0, fits: true });
  await page.locator("#labels").click();
  const { mouse } = page;
  await mouse.move(640, 200);
  await mouse.down();
  await mouse.move(640, 550, { steps: 5 });
  // At the overhead limit, north is the preset yaw minus the campus grid rotation.
  await expect.poll(async () => (await layout(page)).bearing).toBeCloseTo(0.41 - 0.122, 2);
  const before = await layout(page);
  await mouse.move(460, 550, { steps: 5 });
  await mouse.up();
  // At an almost vertical view the compass must follow the full yaw delta.
  await expect
    .poll(async () => (await layout(page)).bearing - before.bearing)
    .toBeCloseTo(180 * 0.0038, 2);
  const turned = await layout(page);
  await mouse.wheel(0, -2000);
  await expect
    .poll(async () => (await layout(page)).pixelsPerMetre)
    .toBeGreaterThan(turned.pixelsPerMetre * 3);
  await page.locator("#labels").click();
  const zoomed = await layout(page);
  expect(zoomed).toMatchObject({ overlaps: 0, fits: true });
  await page.setViewportSize({ width: 390, height: 844 });
  // A manual bearing survives a resize. Wait for the actual refit via scale.
  await expect
    .poll(async () => (await layout(page)).pixelsPerMetre)
    .toBeLessThan(zoomed.pixelsPerMetre * 0.75);
  const resized = await layout(page);
  expect(resized.bearing).toBeCloseTo(turned.bearing);
  expect(resized).toMatchObject({ overlaps: 0, fits: true });
  expect(resized.count).toBeGreaterThan(0);
});

test("map pins only become interactive with the frame that positions them", async ({ page }) => {
  await page.goto("/?prefetch=0");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 20000 });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    // Inspect the first visible set synchronously, before a later frame
    // can hide a stack of buttons that were still at the origin.
    await page.evaluate(() => {
      const layer = document.querySelector<HTMLElement>("#markers")!;
      const observer = new MutationObserver(() => {
        const pins = [...layer.querySelectorAll("button")].filter((pin) => pin.offsetWidth);
        if (!pins.length) return;
        observer.disconnect();
        const ready =
          document.querySelector<HTMLElement>("#world")!.dataset.mode === "bird" &&
          pins.every((pin) => !!pin.style.left && !!pin.style.top);
        layer.dataset.firstLayout = ready ? "placed" : "early";
      });
      delete layer.dataset.firstLayout;
      observer.observe(document.body, { subtree: true, attributes: true, childList: true });
    });
    await page.locator("#bird").click();
    await expect(world).toHaveAttribute("data-mode", "bird");
    const layer = page.locator("#markers");
    expect(await layer.getAttribute("data-first-layout")).toBe("placed");
    expect((await layout(page)).overlaps).toBe(0);
    await page.locator("#back").click();
    await expect(world).toHaveAttribute("data-mode", "walk");
  }
});
