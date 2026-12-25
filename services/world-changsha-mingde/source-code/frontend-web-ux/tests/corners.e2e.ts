import { expect, test, type Page } from "@playwright/test";

async function visit(page: Page, query = "") {
  await page.goto("/?prefetch=0" + query);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 20000 });
  await expect(page.locator("#world")).toHaveAttribute("data-mode", /walk|bird/);
}
async function unobstructed(page: Page) {
  const conflicts = await page.evaluate(() => {
    const controls = Array.from(
      document.querySelectorAll<HTMLElement>("#overlay button,#overlay a,#stick"),
    ).filter((node) => node.offsetWidth);
    const issues: string[] = [];
    for (const [i, item] of controls.entries()) {
      const r = item.getBoundingClientRect();
      if (r.x < 0 || r.y < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
        issues.push(item.id + " clipped");
      for (const second of controls.slice(i + 1)) {
        const b = second.getBoundingClientRect();
        if (
          b.right > r.left + 1 &&
          r.right > b.left + 1 &&
          b.bottom > r.top + 1 &&
          r.bottom > b.top + 1
        )
          issues.push((item.id || item.innerText) + " covers " + (second.id || second.innerText));
      }
    }
    return issues;
  });
  expect(conflicts).toEqual([]);
}

test("walk controls, optional sounds, reset and pause keep the player's position", async ({
  page,
}) => {
  test.setTimeout(50000);
  const requests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("walk-audio")) requests.push(req.url());
  });
  await visit(page);
  const world = page.locator("#world");
  await unobstructed(page);
  await expect(page.locator("#terrain")).toHaveText(/^地面约 \d+ m$/);
  await expect(page.locator("#progress")).toHaveText("0/10");
  await expect(page.locator("#sandbox")).toHaveAttribute("href", "/sky-view?mode=sandbox");
  const pose = await world.getAttribute("data-position");
  const yaw = await world.getAttribute("data-heading");
  await page.mouse.move(530, 310);
  await page.mouse.down();
  await page.mouse.move(754, 399, { steps: 4 });
  await page.mouse.up();
  await expect(world).not.toHaveAttribute("data-heading", yaw!);
  await page.getByRole("button", { name: "视角回正" }).click();
  await expect(world).toHaveAttribute("data-heading", yaw!);
  await expect(world).toHaveAttribute("data-position", pose!);
  const audio = page.getByRole("button", { name: "游戏音效" });
  await expect(audio).toHaveAttribute("aria-pressed", "false");
  expect(requests).toEqual([]);
  await audio.click();
  await expect(audio).toHaveAttribute("aria-pressed", "true");
  expect(requests).toHaveLength(1);
  await audio.click();
  await expect(audio).toHaveAttribute("aria-pressed", "false");
  await page.locator("#where").click();
  await expect(page.locator("#dialog-title")).toHaveText("校园地图");
  await page.keyboard.press("Escape");
  await page.locator("#pause").click();
  await expect(page.locator("#dialog-title")).toHaveText("已暂停");
  await expect(page.locator("#dialog a").last()).toHaveAttribute("href", "/sky-view?mode=whitebox");
  await page.keyboard.down("w");
  await page.waitForTimeout(300);
  await page.keyboard.up("w");
  await expect(world).toHaveAttribute("data-position", pose!);
  await page.locator("#pause-help").click();
  await expect(page.locator("#dialog-title")).toHaveText("漫游指南");
  await page.keyboard.press("Escape");
  await page.locator("#pause").click();
  await page.locator("#pause-photo").click();
  await expect(page.locator("#shot")).toBeVisible();
  await page.locator("#resume").click();
  await page.locator("#guide").click();
  await expect(world).toHaveAttribute("data-mode", "guided");
  await page.locator("#pause").click();
  await expect(page.locator("#resume")).toBeVisible();
  const paused = await world.getAttribute("data-position");
  await page.waitForTimeout(350);
  await expect(world).toHaveAttribute("data-position", paused!);
  await page.locator("#resume").click();
  await expect(world).not.toHaveAttribute("data-position", paused!);
});

test("the walk compass and minimap follow the bearing and update east gate distance", async ({
  page,
}) => {
  await visit(page);
  const frame = () => page.locator("#mini").evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const compass = () =>
    page.locator("#sandbox").evaluate((el) => parseFloat(el.style.getPropertyValue("--direction")));
  const label = page.locator("#target");
  await expect(label).toHaveText("东门 · 17 m");
  expect(await compass()).toBe(0);
  const initial = await frame();
  await page.mouse.move(405, 326);
  await page.mouse.down();
  await page.mouse.move(625, 326, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs(await compass())).toBeGreaterThan(10);
  await expect.poll(async () => (await frame()) !== initial).toBe(true);
  await page.keyboard.press("c");
  await expect.poll(compass).toBe(0);
  await page.keyboard.down("w");
  try {
    await expect
      .poll(async () => Number((await label.textContent())?.match(/(\d+) m/)?.[1]))
      .toBeLessThan(14);
  } finally {
    await page.keyboard.up("w");
  }
  expect((await frame()) !== initial).toBe(true);
});

test.describe("phone corners", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("sprint works by tap and two-finger hold and releases cleanly", async ({ page }) => {
    await visit(page);
    await unobstructed(page);
    const boost = page.getByRole("button", { name: "冲刺" });
    await boost.tap();
    await expect(boost).toHaveAttribute("aria-pressed", "true");
    await boost.tap();
    await expect(boost).toHaveAttribute("aria-pressed", "false");
    const cdp = await page.context().newCDPSession(page);
    const stick = (await page.locator("#stick").boundingBox())!,
      run = (await boost.boundingBox())!;
    const steer = { x: stick.x + stick.width / 2, y: stick.y + 7, id: 1 };
    const hold = { x: run.x + run.width / 2, y: run.y + run.height / 2, id: 2 };
    const send = (type: "touchStart" | "touchEnd", touchPoints: (typeof steer)[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    try {
      await send("touchStart", [steer]);
      await send("touchStart", [steer, hold]);
      await expect(boost).toHaveAttribute("aria-pressed", "true");
      await page.waitForTimeout(410);
      await expect
        .poll(() => page.locator("#world").evaluate((el) => parseFloat(el.dataset.position!)))
        .toBeLessThan(168);
    } finally {
      await send("touchEnd", []);
    }
    await expect(boost).toHaveAttribute("aria-pressed", "false");
    await page.locator("#bird").tap();
    await expect(page.locator("#markers button:visible")).toHaveCount(10);
    await unobstructed(page);
    await page.locator("#back").tap();
    await expect(boost).toHaveAttribute("aria-pressed", "false");
  });
  test("the gate switch and joystick stay clear in portrait and landscape and pausing freezes the gate", async ({
    page,
  }) => {
    await visit(page, "&gate=south");
    await unobstructed(page);
    const door = page.locator("#south-door");
    await door.tap();
    await expect.poll(() => door.evaluate((el) => Number(el.dataset.open))).toBeLessThan(90);
    await page.locator("#pause").tap();
    await expect(page.locator("#resume")).toBeVisible();
    const open = await door.getAttribute("data-open");
    await page.waitForTimeout(390);
    await expect(door).toHaveAttribute("data-open", open!);
    await page.locator("#resume").tap();
    await expect(door).not.toHaveAttribute("data-open", open!);
    await page.setViewportSize({ width: 844, height: 328 });
    await expect(page.locator("#world")).toHaveCSS("width", "844px");
    await unobstructed(page);
    await door.tap();
    await expect(door).toHaveAttribute("data-phase", "open", { timeout: 9000 });
  });
});

for (const touch of [true, false]) {
  test.describe("south gate on " + (touch ? "touch screens" : "short laptops"), () => {
    test.use({ hasTouch: touch, isMobile: touch });
    test("the open gate control clears the motto and all travel buttons", async ({ page }) => {
      await page.goto("/?route=R10&view=first&prefetch=0");
      const world = page.locator("#world");
      await expect(world).toHaveAttribute("data-mode", "guided", { timeout: 20000 });
      await page.keyboard.press("g");
      await expect(world).toHaveAttribute("data-mode", "walk");
      const gate = page.locator("#south-door");
      await expect(gate).toBeVisible();
      const screens: [number, number][] = touch
        ? [
            [320, 568],
            [360, 600],
            [480, 320],
            [667, 375],
            [844, 390],
            [1024, 620],
          ]
        : [
            [1024, 768],
            [1366, 768],
            [960, 540],
          ];
      for (const [width, height] of screens) {
        await page.setViewportSize({ width, height });
        await expect(world).toHaveCSS("width", width + "px");
        await unobstructed(page);
        const box = (await gate.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        // In the first-person approach the signboard extends down to ~60% of a wide screen.
        if (width > height) expect(box.y).toBeGreaterThan(height * 0.64);
      }
      if (touch) await gate.tap();
      else await gate.click();
      await expect(gate).toHaveAttribute("data-phase", "closed", { timeout: 8500 });
    });
  });
}
