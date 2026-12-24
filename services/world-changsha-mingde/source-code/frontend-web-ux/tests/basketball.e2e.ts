import { expect, test, type Page } from "@playwright/test";

async function enterCourt(page: Page) {
  await page.goto("/?place=basketball&view=first&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-teams", "true", { timeout: 16000 });
  const button = page.getByRole("button", { name: "投篮", exact: true });
  await expect(button).toBeVisible();
  await expect(button).toHaveText("投篮 0 / 0");
  return button;
}

test("the court reacts to J, counts only the explicit shot and sleeps in the bird view", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = await enterCourt(page);
  await page.keyboard.press("j");
  await expect(shot).toHaveText("投篮 0 / 1", { timeout: 6000 });
  await page.keyboard.press("j");
  await expect(shot).toHaveText("投篮 1 / 1", { timeout: 6000 });
  await page.keyboard.press("r");
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "bird", { timeout: 12000 });
  await expect(page.locator("#world")).toHaveAttribute("data-teams", "false");
  await expect(shot).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe("coarse pointer", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  test("a deliberate tap starts practice even with reduced motion, across rotation", async ({
    page,
  }) => {
    const shot = await enterCourt(page);
    await shot.tap();
    await expect(shot).toHaveText("投篮 0 / 1", { timeout: 6000 });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(shot).toHaveText("投篮 1 / 1", { timeout: 6000 });
    await expect(shot).toBeInViewport({ ratio: 1 });
    // The next tap has to reach this button, even in landscape.
    await expect(page.locator("#world")).toHaveAttribute("data-shootable", "true", {
      timeout: 12000,
    });
    await shot.tap();
    await expect(page.locator("#world")).toHaveAttribute("data-shootable", "false");
    await expect(shot).toHaveText("投篮 2 / 2", { timeout: 9000 });
  });
});

test.describe("practice inside Huaiqiu", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  test("the gym floor link opens a playable practice with an independent score and a return to the same court", async ({
    page,
  }) => {
    test.setTimeout(48000);
    const requests: string[] = [];
    page.on("request", (r) => {
      if (/\/gym-equipment[-.]/.test(r.url())) requests.push(r.url());
    });
    await page.goto("/sky-view?prefetch=0&place=gym");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    await page.getByRole("button", { name: "楼层与入口" }).tap();
    const link = page.getByRole("link", { name: /馆内投篮/ });
    await expect(link).toHaveAttribute("href", "/?place=gym-court");
    expect(requests).toHaveLength(0);
    await link.tap();
    const court = page.locator("#world");
    await expect(court).toHaveAttribute("data-place", "gym-court", { timeout: 16000 });
    await expect(court).toHaveAttribute("data-shootable", "true");
    expect(requests).toHaveLength(1);
    const shot = page.getByRole("button", { name: "投篮", exact: true });
    await expect(shot).toBeInViewport({ ratio: 1 });
    await shot.tap();
    await expect(shot).toHaveText("投篮 0 / 1", { timeout: 6500 });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(shot).toHaveText("投篮 1 / 1", { timeout: 7500 });
    const position = await court.getAttribute("data-position");
    await page.locator("#viewpoint").tap();
    await expect(court).toHaveAttribute("data-camera", "first");
    await expect(shot).toHaveText("投篮 1 / 1");
    await page.goto("/?prefetch=0");
    await expect(court).toHaveAttribute("data-position", position!, { timeout: 16000 });
    await expect(shot).toHaveText("投篮 0 / 0");
  });
});

test("a deliberate shot resumes once after bird view, then reduced motion goes back to sleep", async ({
  page,
}) => {
  test.setTimeout(48000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    let frames = 0;
    window.requestAnimationFrame = (callback) =>
      frame((t) => {
        frames++;
        callback(t);
      });
    Object.defineProperty(window, "courtFrames", { get: () => frames });
  });
  const frames = () =>
    page.evaluate(() => (window as typeof window & { courtFrames: number }).courtFrames);
  const world = page.locator("#world");
  await page.goto("/?place=gym-court&view=first&prefetch=0");
  await expect(world).toHaveAttribute("data-shootable", "true", { timeout: 16000 });
  const shot = page.getByRole("button", { name: "投篮", exact: true });
  await page.keyboard.press("j");
  await expect(shot).toHaveText("投篮 0 / 1", { timeout: 6500 });
  await page.keyboard.press("r");
  await expect(world).toHaveAttribute("data-mode", "bird", { timeout: 12000 });
  await expect(shot).toBeHidden();
  await page.waitForTimeout(380);
  const during = await frames();
  await page.waitForTimeout(320);
  expect(await frames()).toBe(during);
  await page.keyboard.press("r");
  await expect(world).toHaveAttribute("data-mode", "walk");
  await expect(shot).toHaveText("投篮 1 / 1", { timeout: 7200 });
  await expect(world).toHaveAttribute("data-shootable", "true", { timeout: 6500 });
  await page.waitForTimeout(400);
  const done = await frames();
  await page.waitForTimeout(520);
  expect(await frames()).toBe(done);
  await expect(shot).toHaveText("投篮 1 / 1");
});

test.describe("touch practice during a pass", () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
    reducedMotion: "no-preference",
  });
  test("an early tap finishes one basket and announces its score without a repeat", async ({
    page,
  }) => {
    const shot = await enterCourt(page);
    const court = page.locator("#world");
    await expect(court).toHaveAttribute("data-shootable", "false", { timeout: 12000 });
    // Freeze the unrequested drill mid-pass, as on a phone switching to Reduce Motion.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(court).toHaveAttribute("data-shootable", "false");
    await shot.tap();
    await expect(shot).toHaveAccessibleDescription("接球就投，0 投 0 中");
    await expect(shot).toBeInViewport({ ratio: 1 });
    await shot.tap();
    await expect(shot).toHaveText("投篮 1 / 1", { timeout: 12500 });
    await expect(shot).toHaveAccessibleDescription("1 投 1 中");
    await expect(page.locator("#ribbon")).toHaveText("命中！1 投 1 中");
    await expect(court).toHaveAttribute("data-shootable", "true", { timeout: 8000 });
    await expect(shot).toHaveText("投篮 1 / 1");
  });
});
