import { expect, test, type Page } from "@playwright/test";

async function arrive(page: Page, x: number, z: number, yaw: number, old = false) {
  await page.addInitScript(
    ({ key, save }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    },
    {
      key: old ? "world-changsha-mingde.ground8.walk.v1" : "world-changsha-mingde.walk.v1",
      save: {
        v: 1,
        x,
        z,
        yaw,
        pitch: 0,
        altitude: 0,
        visited: ["garden"],
        flying: false,
        dusk: false,
      },
    },
  );
  await page.goto("/?prefetch=0&clean" + (old ? "&ground=8" : ""));
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk", { timeout: 14000 });
  await expect(page.locator("#boot")).toHaveCount(0);
}

async function walk(page: Page, key: string, axis: number, target: number, sign = 1) {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(
      ({ axis, target, sign }) => {
        const current = document
          .querySelector<HTMLElement>("#world")!
          .dataset.position!.split(",")
          .map(Number);
        return sign * (current[axis]! - target) >= 0;
      },
      { axis, target, sign },
      { timeout: 13000 },
    );
  } finally {
    await page.keyboard.up(key);
  }
}

for (const old of [true, false])
  test(
    "walk from 教学内院 into the recessed gallery, then turn under 乐诚堂 into the south court " +
      (old ? "(previous ground)" : "(current ground)"),
    async ({ page }) => {
      test.setTimeout(46000);
      if (old) await arrive(page, 38, -53.9, Math.PI, true);
      else {
        await arrive(page, 24, -66, Math.PI);
        await walk(page, "a", 0, 29.58);
      }
      // Looking south, A moves east along the corridor.
      await walk(page, "w", 1, -38.36);
      await walk(page, "a", 0, 61.68);
      await walk(page, "w", 1, -14.55);
      await walk(page, "d", 0, 39, -1);
      const world = page.locator("#world");
      await expect(world).toHaveAttribute("data-mode", "walk");
      const [x, z] = await world.evaluate((el) => el.dataset.position!.split(",").map(Number));
      expect(x!).toBeGreaterThan(36);
      expect(z!).toBeGreaterThan(-15);
      expect(z!).toBeLessThan(-12);
    },
  );

for (const [label, x, old] of [
  ["current south doorway", 120.825, false],
  ["ground 8", 107, true],
] as const)
  test(
    "enter the library vestibule, reload on the landing and walk back out · " + label,
    async ({ page }) => {
      await arrive(page, x, -67, 0, old);
      await walk(page, "w", 1, -75, -1);
      const world = page.locator("#world");
      const depth = () => world.evaluate((el) => Number(el.dataset.position!.split(",")[1]));
      expect(await depth()).toBeLessThan(-74.9);
      await page.reload();
      await expect(world).toHaveAttribute("data-mode", "walk", { timeout: 14000 });
      expect(await depth()).toBeLessThan(-74.9);
      await walk(page, "s", 1, -69);
      expect(await depth()).toBeGreaterThan(-69.1);
    },
  );

for (const [name, start, z, door] of [
  ["图书馆", 68.8, -84.2, 79.35],
  ["四箴堂", 68.5, 16.25, 78.35],
] as const) {
  test(
    "follow the side gallery into " + name + " and back through the west door",
    async ({ page }) => {
      test.setTimeout(44000);
      const fitted: string[] = [];
      page.on("request", (r) => {
        if (/\/hall-plaza-[\w-]{8}\.js$/.test(r.url())) fitted.push(r.url());
      });
      await arrive(page, start, z, Math.PI / 2);
      expect(fitted).toEqual([]);
      await walk(page, "w", 0, door - 5.5);
      await expect.poll(() => fitted.length).toBe(1);
      await walk(page, "w", 0, door + 2.1);
      await expect(page.locator("#place")).toHaveText(name);
      await expect(page.locator("#world")).toHaveAttribute("data-surface", "0.350");
      await walk(page, "s", 0, door - 4.35, -1);
      await expect(page.locator("#place")).toHaveText("风雨长廊");
      await expect(page.locator("#world")).toHaveAttribute("data-surface", "0.126");
      expect(fitted).toHaveLength(1);
    },
  );
}

test("resume a low flight from the former dormitory bridge, land and cross back under it", async ({
  page,
}) => {
  const key = "world-changsha-mingde.walk.v1";
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key))
      localStorage.setItem(
        key,
        JSON.stringify({
          v: 1,
          layout: 2,
          x: 124,
          z: 106,
          yaw: Math.PI / 2,
          pitch: 0,
          rise: 0,
          altitude: 1.6,
          flying: true,
          dusk: true,
          visited: ["gate", "garden"],
        }),
      );
  }, key);
  await page.goto("/?view=first&prefetch=0");
  const w = page.locator("#world");
  await expect(w).toHaveAttribute("data-mode", "flight", { timeout: 18000 });
  await expect(w).toHaveAttribute("data-time", "dusk");
  await expect(w).toHaveAttribute("data-position", /^124\.00,106\.00,1\.1[78]$/);
  await expect(page.locator("#boot")).toHaveCount(0);
  await page.keyboard.press("f");
  await expect(w).toHaveAttribute("data-mode", "walk");
  await expect(w).toHaveAttribute("data-surface", "0.126");
  await walk(page, "w", 0, 128);
  await walk(page, "s", 0, 120, -1);
  await page.reload();
  await expect(w).toHaveAttribute("data-mode", "walk", { timeout: 15000 });
  await expect(w).toHaveAttribute("data-time", "dusk");
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
  expect(saved).toMatchObject({
    layout: 6,
    dusk: true,
    altitude: 0,
    flying: false,
    visited: expect.arrayContaining(["gate", "garden"]),
  });
  expect(saved.x).toBeLessThanOrEqual(120.05);
  expect(saved.z).toBeCloseTo(106, 3);
});
