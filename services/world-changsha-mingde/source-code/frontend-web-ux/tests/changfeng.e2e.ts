import { expect, test, type Page } from "@playwright/test";
const key = "world-changsha-mingde.traveler.v1";
const player = (page: Page) => page.locator("#world");
const ready = async (page: Page, url = "/?prefetch=0") => {
  await page.goto(url);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 25000 });
};
const attr = (page: Page, name: string, value: string) =>
  expect(player(page)).toHaveAttribute("data-" + name, value, { timeout: 12000 });
const requests = (page: Page) => {
  const log: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/\/(changfeng|egret|lanyu|load-actor|load-changfeng|player)-/.test(path)) log.push(path);
  });
  return log;
};

test("a fresh arrival requests only the full Siming mecha and remembers the skin across visits", async ({
  page,
}) => {
  const log = requests(page);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const first of [true, false]) {
    await ready(page);
    await attr(page, "actor", "changfeng");
    await attr(page, "detail", "full");
    await attr(page, "skin", first ? "霜刃" : "潮汐");
    const sizes = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => /\/changfeng-\d+-.*\.bin$/.test(r.name))
        .map((r) => (r as PerformanceResourceTiming).transferSize),
    );
    expect(sizes).toHaveLength(2);
    expect(sizes.every((n) => (first ? n > 0 : n === 0))).toBe(true);
    expect(log.some((url) => /egret|lanyu|load-actor/.test(url))).toBe(false);
    if (first) {
      expect(log.filter((url) => url.endsWith(".bin"))).toHaveLength(2);
      await page.keyboard.press("k");
      await attr(page, "skin", "曜金");
      await page.getByRole("button", { name: "切换皮肤 · 曜金" }).click();
      await attr(page, "skin", "潮汐");
      await page.keyboard.press("t");
      await attr(page, "time", "dusk");
      await attr(page, "skin", "潮汐");
      expect(log.filter((url) => url.endsWith(".bin"))).toHaveLength(2);
      await page.goto("about:blank");
    }
  }
  for (const id of ["lanyu", "egret", "changfeng"]) {
    await page.keyboard.press("x");
    await attr(page, "actor", id);
    if (id === "changfeng") await attr(page, "skin", "潮汐");
    else {
      await expect(page.locator("#skin")).toBeHidden();
      await page.keyboard.press("k");
      await attr(page, "skin", "none");
    }
  }
  await page.keyboard.press("k");
  await attr(page, "skin", "霜刃");
  expect(errors).toEqual([]);
});

test("a saved view or gallery can postpone the pilot entirely, including the decoder", async ({
  page,
}) => {
  test.setTimeout(55000);
  const log = requests(page);
  await page.addInitScript(
    (key) =>
      localStorage.setItem(key, JSON.stringify({ view: "first", suit: "changfeng", mechSkin: 1 })),
    key,
  );
  for (const url of [
    "/?sheet=gate&prefetch=0",
    "/sky-view?mode=sandbox&prefetch=0",
    "/?view=bird&prefetch=0",
    "/?prefetch=0",
  ]) {
    await ready(page, url);
    expect(log, url).toEqual([]);
  }
  await page.keyboard.press("v");
  await attr(page, "actor", "changfeng");
  await attr(page, "skin", "曜金");
  expect(log.filter((u) => u.endsWith(".bin"))).toHaveLength(2);
});

test("a missing or corrupt transfer is retryable without changing the walk or the user's outfit", async ({
  page,
}) => {
  let attempts = 0;
  await page.route(/\/changfeng-0-[\w-]{8}\.bin$/, async (route) => {
    if (++attempts === 1) {
      const res = await route.fetch();
      const bytes = Buffer.from(await res.body());
      bytes[0] = 0;
      await route.fulfill({ contentType: "application/octet-stream", body: bytes });
    } else await route.continue();
  });
  await ready(page);
  await attr(page, "camera", "first");
  const pos = await player(page).getAttribute("data-position");
  await page.keyboard.press("v");
  await attr(page, "actor", "changfeng");
  await attr(page, "skin", "霜刃");
  expect(attempts).toBe(2);
  await attr(page, "position", pos!);
});

test("late replacement work cannot undo a newer choice and a failed choice keeps the previous rig", async ({
  page,
}) => {
  const barrier = Promise.withResolvers<void>();
  let started = false;
  await page.route(/\/lanyu-lite-0-[\w-]{8}\.bin$/, async (route) => {
    started = true;
    await barrier.promise;
    await route.continue();
  });
  await page.route(/\/egret-(lite-)?0-[\w-]{8}\.bin$/, (route) => route.abort());
  await ready(page);
  try {
    await page.keyboard.press("x");
    await expect.poll(() => started).toBe(true);
    await page.keyboard.press("x");
    await attr(page, "suit", "changfeng");
    await attr(page, "actor", "changfeng");
    await page.keyboard.press("k");
    await attr(page, "skin", "曜金");
  } finally {
    barrier.resolve();
  }
  await page.waitForLoadState("networkidle");
  await attr(page, "actor", "changfeng");
  await attr(page, "skin", "曜金");
  await attr(page, "camera", "third");
  expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), key))!).suit).toBe(
    "changfeng",
  );
});

test("a malformed choice selects Frostblade, lifts off, accelerates and tucks the jets away in first person", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    (key) => localStorage.setItem(key, JSON.stringify({ suit: "__proto__", mechSkin: -1 })),
    key,
  );
  await ready(page);
  await attr(page, "skin", "霜刃");
  await page.keyboard.press("f");
  await attr(page, "animation", "Hover");
  await page.keyboard.down("e");
  try {
    await page.waitForFunction(
      () =>
        Number(document.querySelector<HTMLElement>("#world")?.dataset.position?.split(",")[2]) > 24,
    );
  } finally {
    await page.keyboard.up("e");
  }
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  try {
    await attr(page, "animation", "Glide");
    await expect
      .poll(async () => Number(await player(page).getAttribute("data-speed")))
      .toBeGreaterThan(22);
  } finally {
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
  }
  await attr(page, "animation", "Hover");
  await page.keyboard.press("v");
  await attr(page, "actor", "none");
  await page.keyboard.press("v");
  await attr(page, "actor", "changfeng");
  expect(errors).toEqual([]);
});

test.describe("touch paint control", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("first visit at phone widths keeps the map, view, character and skin individually tappable", async ({
    page,
  }) => {
    await ready(page);
    for (const [width, height] of [
      [320, 568],
      [360, 800],
      [390, 844],
      [412, 915],
      [568, 320],
      [667, 375],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      for (const id of ["map", "viewpoint", "costume", "skin"]) {
        await expect
          .poll(
            () =>
              page.locator("#" + id).evaluate((e) => {
                const r = e.getBoundingClientRect();
                return [0.21, 0.5, 0.79].every((f) =>
                  e.contains(document.elementFromPoint(r.x + f * r.width, r.y + r.height / 2)),
                );
              }),
            { message: id + " " + width },
          )
          .toBe(true);
      }
      if (width < height)
        await expect
          .poll(async () => Number(await player(page).getAttribute("data-boom")))
          .toBeGreaterThan(5.2);
    }
    for (const finish of ["曜金", "潮汐", "霜刃"]) {
      await page.locator("#skin").tap();
      await attr(page, "skin", finish);
    }
    await page.locator("#bike").tap();
    await attr(page, "animation", "Bike");
    await page.locator("#bike").tap();
    await attr(page, "animation", "Idle");
    await page.locator("#car").tap();
    await attr(page, "actor", "cart");
    await page.locator("#car").tap();
    await attr(page, "actor", "changfeng");
  });
});
