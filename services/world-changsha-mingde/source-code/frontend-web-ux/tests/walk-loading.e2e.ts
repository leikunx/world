import { expect, test, type Page } from "@playwright/test";

const world = (page: Page) => page.locator("#world");
const detail = /\/(egret|lanyu)-\d+-[\w-]{8}\.bin$/;
const lite = /\/(egret|lanyu)-lite-\d+-[\w-]{8}\.bin$/;
const prefer = (page: Page, saveData = false) =>
  page.addInitScript((saveData) => {
    const network = Object.assign(new EventTarget(), {
      saveData,
      effectiveType: "4g",
      downlink: 10,
    });
    Object.defineProperty(navigator, "connection", { value: network });
  }, saveData);
const priorEgret = (page: Page) =>
  page.addInitScript(() =>
    localStorage.setItem(
      "world-changsha-mingde.traveler.v1",
      JSON.stringify({ view: "third", suit: "egret" }),
    ),
  );
const ready = async (page: Page) => {
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 15000 });
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
};

test("a direct hall link chooses the saved suit and requests its two parts before the dispatcher runs", async ({
  page,
}) => {
  const waiting = Promise.withResolvers<void>();
  const urls: string[] = [];
  page.on("request", (r) => urls.push(new URL(r.url()).pathname));
  await prefer(page, true);
  await page.addInitScript(() =>
    localStorage.setItem(
      "world-changsha-mingde.traveler.v1",
      JSON.stringify({ view: "first", suit: "lanyu" }),
    ),
  );
  await page.route(/\/assets\/walk-[\w-]{8}\.js$/, async (route) => {
    await waiting.promise;
    await route.continue();
  });
  try {
    await page.goto("/?place=hall-dorm-middle&view=third&prefetch=0", { waitUntil: "commit" });
    await expect.poll(() => urls.filter((u) => lite.test(u)).length).toBe(2);
    for (const stem of ["architecture", "scene", "hall-directory", "load-actor", "sculta-solids"])
      expect(urls.some((u) => u.startsWith("/assets/" + stem + "-"))).toBe(true);
    expect(urls.some((u) => /\/(egret|changfeng|load-changfeng)-/.test(u) || detail.test(u))).toBe(
      false,
    );
    await expect(page.locator("#boot")).toBeVisible();
  } finally {
    waiting.resolve();
  }
  await ready(page);
  await expect(world(page)).toHaveAttribute("data-detail", "lite");
  await expect(world(page)).toHaveAttribute("data-actor", "lanyu");
  expect(urls.some((u) => u.includes("/dorm-interior-"))).toBe(true);
  expect(urls.filter((u) => lite.test(u))).toHaveLength(2);
  expect(urls.filter((u) => detail.test(u))).toEqual([]);
  await page.evaluate(() => {
    const network = (navigator as Navigator & { connection: EventTarget & { saveData: boolean } })
      .connection;
    network.saveData = false;
    network.dispatchEvent(new Event("change"));
  });
  await expect(world(page)).toHaveAttribute("data-detail", "full", { timeout: 15000 });
  expect(urls.filter((u) => detail.test(u))).toHaveLength(11);
  expect(urls.some((u) => /\/(egret|changfeng|load-changfeng)-/.test(u))).toBe(false);
});

test("while the high detail suit is held back the player runs and mounts a bicycle without a camera cut", async ({
  page,
}) => {
  await prefer(page);
  await priorEgret(page);
  const waiting = Promise.withResolvers<void>();
  const parts: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(detail, async (route) => {
    parts.push(route.request().url());
    await waiting.promise;
    await route.continue();
  });
  const w = world(page);
  try {
    await page.goto("/?prefetch=0");
    await ready(page);
    await expect.poll(() => parts.length).toBe(2);
    await expect(w).toHaveAttribute("data-camera", "third");
    await expect(w).toHaveAttribute("data-detail", "lite");
    const start = await w.getAttribute("data-position");
    await page.keyboard.down("w");
    try {
      await expect(w).toHaveAttribute("data-animation", "Run");
      await expect(w).not.toHaveAttribute("data-position", start!);
    } finally {
      await page.keyboard.up("w");
    }
    await page.keyboard.press("b");
    await expect(w).toHaveAttribute("data-animation", "Bike");
    const pose = () =>
      w.evaluate((e) => [
        e.dataset.camera,
        e.dataset.actor,
        e.dataset.animation,
        e.dataset.position,
        e.dataset.boom,
        e.dataset.heading,
      ]);
    const before = await pose();
    expect(before.slice(0, 3)).toEqual(["third", "egret", "Bike"]);
    expect(parts).toHaveLength(2);
    waiting.resolve();
    await expect(w).toHaveAttribute("data-detail", "full", { timeout: 15000 });
    expect(await pose()).toEqual(before);
    expect(parts).toHaveLength(9);
    expect(new Set(parts).size).toBe(9);
    const ordering = await page.evaluate(() => {
      const time = performance.getEntriesByName("mingde-interactive")[0]!.startTime;
      return performance
        .getEntriesByType("resource")
        .filter((r) => /\/egret-\d+-/.test(r.name))
        .map((r) => r.startTime >= time);
    });
    expect(ordering).toEqual(Array(9).fill(true));
    await page.keyboard.press("b");
    await expect(w).toHaveAttribute("data-animation", "Idle");
    expect(errors).toEqual([]);
  } finally {
    waiting.resolve();
  }
});

test("saved first person skips all rigs, rejects a failed refinement and retries it without losing position", async ({
  page,
}) => {
  await prefer(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "world-changsha-mingde.traveler.v1",
      JSON.stringify({ view: "first", suit: "egret" }),
    ),
  );
  const urls: string[] = [];
  page.on("request", (r) => urls.push(new URL(r.url()).pathname));
  let attempts = 0;
  await page.route(/\/egret-0-[\w-]{8}\.bin$/, (route) =>
    ++attempts === 1 ? route.abort("failed") : route.continue(),
  );
  await page.goto("/?prefetch=0");
  await ready(page);
  const w = world(page);
  const position = await w.getAttribute("data-position");
  await expect(w).toHaveAttribute("data-camera", "first");
  expect(
    urls.filter(
      (u) =>
        lite.test(u) || detail.test(u) || /\/(load-actor|load-changfeng|changfeng|player)-/.test(u),
    ),
  ).toEqual([]);
  expect(urls.some((url) => url.startsWith("/assets/sculta-solids-"))).toBe(true);
  await page.keyboard.press("v");
  await expect.poll(() => attempts).toBe(1);
  await expect(w).toHaveAttribute("data-detail", "lite");
  await expect(w).toHaveAttribute("data-camera", "third");
  await page.keyboard.press("v");
  await expect(w).toHaveAttribute("data-camera", "first");
  await page.keyboard.press("v");
  await expect(w).toHaveAttribute("data-detail", "full", { timeout: 15000 });
  await expect(w).toHaveAttribute("data-position", position!);
  expect(attempts).toBe(2);
  expect(urls.filter((url) => url.startsWith("/assets/load-actor-"))).toHaveLength(1);
  expect(urls.filter((u) => lite.test(u))).toHaveLength(2);
  expect(urls.some((u) => u.includes("/lanyu-"))).toBe(false);
});

test("a warm third-person arrival reuses each lightweight and detailed part from cache", async ({
  page,
}) => {
  await prefer(page);
  await priorEgret(page);
  for (const cold of [true, false]) {
    await page.goto("/?prefetch=0");
    await ready(page);
    await expect(world(page)).toHaveAttribute("data-detail", "full", { timeout: 15000 });
    const sizes = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes("/assets/egret-"))
        .map((r) => (r as PerformanceResourceTiming).transferSize),
    );
    expect(sizes).toHaveLength(11);
    expect(sizes.every((size) => (cold ? size > 0 : size === 0))).toBe(true);
    await page.goto("about:blank");
  }
});

test("a scene request takes priority over the current suit and returning reuses its completed parts", async ({
  page,
}) => {
  await prefer(page);
  await priorEgret(page);
  await page.addInitScript(() => {
    const events: string[] = [];
    Object.assign(window, { detailEvents: events });
    const fetch = window.fetch.bind(window);
    let attempts = 0;
    const intercept = async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("egret-0-")) events.push("first");
      if (url.includes("egret-2-") && ++attempts === 1) {
        events.push("held");
        await new Promise<never>((_, reject) =>
          init!.signal!.addEventListener(
            "abort",
            () => {
              events.push("abort");
              reject(init!.signal!.reason);
            },
            { once: true },
          ),
        );
      }
      if (url.includes("lakeside-")) events.push("lake");
      return fetch(input, init);
    };
    Object.defineProperty(window, "fetch", { value: intercept });
  });
  const log = () =>
    page.evaluate(() => (window as Window & { detailEvents?: string[] }).detailEvents);
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect.poll(log).toEqual(["first", "held"]);
  await page.locator("#map").click();
  await page.locator('.stations [data-id="lake"]').click();
  await page.locator("#jump").click();
  await expect(world(page)).toHaveAttribute("data-place", "lake");
  await expect(world(page)).toHaveAttribute("data-detail", "full", { timeout: 15000 });
  expect(await log()).toEqual(["first", "held", "abort", "lake"]);
});

test("switching suits preserves the previous third person character until the selected replacement arrives", async ({
  page,
}) => {
  await prefer(page, true);
  const blocker = Promise.withResolvers<void>();
  let started = false;
  await page.route(/\/lanyu-lite-0-[\w-]{8}\.bin$/, async (route) => {
    started = true;
    await blocker.promise;
    await route.continue();
  });
  const w = world(page);
  try {
    await page.goto("/?prefetch=0");
    await ready(page);
    await expect(w).toHaveAttribute("data-actor", "changfeng");
    await page.keyboard.press("x");
    await expect.poll(() => started).toBe(true);
    await expect(w).toHaveAttribute("data-suit", "lanyu");
    await expect(w).toHaveAttribute("data-camera", "third");
    await expect(w).toHaveAttribute("data-actor", "changfeng");
  } finally {
    blocker.resolve();
  }
  await expect(w).toHaveAttribute("data-actor", "lanyu");
  await expect(w).toHaveAttribute("data-camera", "third");
});
