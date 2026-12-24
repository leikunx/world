import { expect, test } from "@playwright/test";

test("a late class cannot wake a different view, and returning to the same lesson reuses it", async ({
  page,
}) => {
  test.setTimeout(55000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const module = /\/class-pupils(?:-.*\.js|\.ts)/;
  const reads: string[] = [];
  page.on("request", (r) => {
    if (module.test(r.url())) reads.push(r.url());
  });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(module, async (route) => {
    await gate;
    await route.continue();
  });
  await page.addInitScript(() => {
    let frames = 0;
    const next = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) =>
      next((t) => {
        frames++;
        callback(t);
      });
    Object.defineProperty(window, "lessonFrames", { get: () => frames });
  });
  const frames = () =>
    page.evaluate(
      () => (window as Window & typeof globalThis & { lessonFrames: number }).lessonFrames,
    );
  const world = page.locator("#world");
  async function travel(dest: string, command: string) {
    await page.locator("#map").click();
    await page.locator('.stations button[data-id="' + dest + '"]').click();
    await page.locator("#" + command).click();
  }
  async function still() {
    await page.waitForTimeout(460);
    const before = await frames();
    await page.waitForTimeout(530);
    expect(await frames()).toBe(before);
  }
  async function moving() {
    const before = await frames();
    await expect.poll(frames).toBeGreaterThan(before + 2);
  }
  await page.goto("/?place=gate&prefetch=0&view=first");
  await expect(world).toHaveAttribute("data-place", "gate", { timeout: 20000 });
  expect(reads).toHaveLength(0);
  const delayed = page.waitForResponse(module);
  try {
    await travel("clock", "classroom");
    await expect(world).toHaveAttribute("data-room", "classroom");
    await expect.poll(() => reads.length).toBe(1);
    await travel("gate", "jump");
    await expect(world).toHaveAttribute("data-classrooms", "0");
  } finally {
    release();
  }
  await delayed;
  // The gate has independent outdoor walkers. Only the classroom's own
  // motion flag must stay off there when the delayed module arrives.
  await expect(world).toHaveAttribute("data-pupils", "false");
  await travel("clock", "classroom");
  await expect(world).toHaveAttribute("data-room", "classroom");
  await expect(world).toHaveAttribute("data-pupils", "true");
  await moving();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(world).toHaveAttribute("data-pupils", "false");
  await still();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await moving();
  await page.locator("#bird").click();
  await expect(world).toHaveAttribute("data-mode", "bird");
  await expect(world).toHaveAttribute("data-pupils", "false");
  await still();
  await page.locator("#back").click();
  await expect(world).toHaveAttribute("data-mode", "walk");
  await moving();
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
});
