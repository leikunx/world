import { expect, test, type Page, type Route } from "@playwright/test";
import { readdirSync } from "node:fs";

async function ready(page: Page) {
  await expect(page.locator("body")).toHaveAttribute("data-ready", "true", { timeout: 20000 });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}
async function requests(page: Page) {
  return page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .map((e) => {
        const r = e as PerformanceResourceTiming;
        return {
          path: new URL(r.name).pathname,
          bytes: r.transferSize,
          raw: r.decodedBodySize,
          start: r.startTime,
        };
      })
      .filter((e) => e.path.startsWith("/assets/")),
  );
}
const aerial = /^\/assets\/(cover|finishes|chart)-/;
const walking = /^\/assets\/(walk|landscape|relief|paving|leaf|heavens|palm|bark|bough)-/;
const evening = /^\/assets\/evening-/;
const fine =
  /^\/assets\/(fine-textures-|heavens-hd-|(?:paving|meadow|palm|bark|granite|tar|tiles)-\d+-)/;

const avatar = /^\/assets\/(traveller|geometry-reader|cycle-pose|actor-runtime|egret|lanyu)-/;
// A third-person landing explicitly needs a player. Compare request start times
// with the input-ready mark, independent of when Playwright gets the next frame.
async function landed(page: Page) {
  await ready(page);
  await expect(page.locator("#scene")).toHaveAttribute("data-player", "Idle");
  const mark = await page.evaluate(() =>
    performance.getEntriesByName("zhangzhou-interactive").map((e) => e.startTime),
  );
  expect(mark).toHaveLength(1);
  expect(mark[0]).toBeGreaterThan(0);
  const entries = await requests(page);
  const actor = entries.filter((r) => avatar.test(r.path));
  expect(actor.filter((r) => r.start < mark[0]!)).toEqual([]);
  for (const part of ["traveller", "geometry-reader", "actor-runtime", "cycle-pose"]) {
    expect(actor.filter((r) => r.path.startsWith("/assets/" + part + "-"))).toHaveLength(1);
  }
  expect(actor.some((r) => r.path.startsWith("/assets/egret-"))).toBe(true);
  expect(actor.some((r) => r.path.startsWith("/assets/lanyu-"))).toBe(false);
  expect(new Set(actor.map((r) => r.path)).size).toBe(actor.length);
  return entries;
}

test("cold walk never requests the atlas, repeat visit reuses hashed assets, M loads the interactive model once and the drawing stays optional", async ({
  page,
}) => {
  await page.goto("/?prefetch=0&inspect");
  const cold = await landed(page);
  expect(cold.some((r) => walking.test(r.path))).toBe(true);
  expect(cold.some((r) => /\/architecture-0-/.test(r.path))).toBe(true);
  expect(
    cold.some(
      (r) =>
        aerial.test(r.path) ||
        evening.test(r.path) ||
        fine.test(r.path) ||
        /^(\/assets\/)(lotus|recreation|routes|bicycle|exhibits|polished-stone)-/.test(r.path),
    ),
  ).toBe(false);
  expect(cold.every((r) => r.raw < 100000)).toBe(true);
  const transfer = cold.reduce((sum, r) => sum + r.bytes, 0);
  expect(transfer).toBeGreaterThan(200000);
  await page.goto("/?prefetch=0&repeat=1&inspect");
  const repeat = await landed(page);
  const reused = repeat.filter((r) => cold.some((c) => c.path === r.path) && r.bytes === 0);
  console.log(
    "Cold walk",
    cold.length,
    "assets",
    transfer,
    "bytes, repeat",
    reused.length,
    "cached of",
    repeat.length,
  );
  expect(reused.length).toBeGreaterThanOrEqual(cold.length - 1);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  const firstMap = await requests(page);
  expect(firstMap.some((r) => aerial.test(r.path))).toBe(false);
  expect(firstMap.filter((r) => r.path.startsWith("/assets/model-"))).toHaveLength(1);
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  const first = (await requests(page)).filter((r) => aerial.test(r.path));
  expect(first.some((r) => /finishes-0-/.test(r.path))).toBe(true);
  expect(first.some((r) => /cover-0-/.test(r.path))).toBe(true);
  expect(new Set(first.map((r) => r.path)).size).toBe(first.length);
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  const repeated = await requests(page);
  expect(repeated.filter((r) => aerial.test(r.path))).toHaveLength(first.length);
  expect(repeated.filter((r) => r.path.startsWith("/assets/model-"))).toHaveLength(1);
});

test("direct map requests only the shared kit, terrain and interactive model until explicit travel", async ({
  page,
}) => {
  await page.goto("/sky-view?prefetch=0");
  await ready(page);
  await expect(page.locator("#atlas")).toBeVisible();
  const map = await requests(page);
  expect(map.some((r) => aerial.test(r.path))).toBe(false);
  expect(map.some((r) => r.path.startsWith("/assets/land-"))).toBe(true);
  expect(map.some((r) => r.path.startsWith("/assets/model-"))).toBe(true);
  expect(map.some((r) => walking.test(r.path) || fine.test(r.path))).toBe(false);
  expect(map.filter((r) => avatar.test(r.path))).toEqual([]);
  expect(map.every((r) => r.raw < 100000)).toBe(true);
  await page.locator("#browse").click();
  await page.locator("#places button").filter({ hasText: "湖畔荷塘" }).click();
  await page.locator('[data-action="visit"]').click();
  await expect(page.locator("#game")).toBeVisible();
  await expect
    .poll(async () => (await requests(page)).some((r) => r.path.startsWith("/assets/lotus-")))
    .toBe(true);
  const visit = await requests(page);
  expect(visit.some((r) => walking.test(r.path))).toBe(true);
  expect(visit.some((r) => fine.test(r.path))).toBe(false);
  expect(visit.filter((r) => r.path.includes("architecture-0-"))).toHaveLength(1);
});

test("on a fast network, desktop textures follow interactivity without duplicate requests", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        saveData: false,
        effectiveType: "4g",
        downlink: 12,
      }),
    });
  });
  await page.goto("/");
  await ready(page);
  const mark = await page.evaluate(
    () => performance.getEntriesByName("zhangzhou-interactive")[0]!.startTime,
  );
  await expect
    .poll(async () => (await requests(page)).filter((r) => fine.test(r.path)).length, {
      timeout: 15000,
    })
    .toBeGreaterThan(3);
  const downloads = (await requests(page)).filter((r) => fine.test(r.path));
  expect(downloads.every((r) => r.start > mark)).toBe(true);
  expect(new Set(downloads.map((r) => r.path)).size).toBe(downloads.length);
  console.log(
    "Interactive",
    Math.round(mark),
    "ms, first detail",
    Math.round(downloads[0]!.start),
    "ms",
  );
});
test("sunset is requested on first use and reused on repeat and restore", async ({ page }) => {
  await page.goto("/?prefetch=0");
  await ready(page);
  const parts = async () => (await requests(page)).filter((r) => evening.test(r.path));
  expect(await parts()).toHaveLength(0);
  await page.keyboard.press("t");
  await expect.poll(async () => (await parts()).length).toBeGreaterThan(0);
  const first = await parts();
  await page.keyboard.press("t");
  await page.keyboard.press("t");
  await expect(page.locator("[data-action=dusk]")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await ready(page);
  await expect(page.locator("[data-action=dusk]")).toHaveAttribute("aria-pressed", "true");
  const saved = await parts();
  expect(saved.map((p) => p.path).sort()).toEqual(first.map((p) => p.path).sort());
  expect(saved.every((p) => p.bytes === 0)).toBe(true);
});

test("phone, slow connections and data saver do not speculate", async ({ browser, baseURL }) => {
  for (const flag of ["phone", "saveData", "weak"]) {
    const phone = flag === "phone";
    const context = await browser.newContext({
      baseURL,
      hasTouch: phone,
      isMobile: phone,
      viewport: phone ? { width: 390, height: 844 } : { width: 1200, height: 800 },
    });
    try {
      if (!phone)
        await context.addInitScript((mode) => {
          Object.defineProperty(navigator, "connection", {
            configurable: true,
            value: Object.assign(new EventTarget(), {
              saveData: mode === "saveData",
              effectiveType: mode === "weak" ? "2g" : "4g",
            }),
          });
        }, flag);
      const page = await context.newPage();
      await page.goto("/");
      await ready(page);
      await page.waitForTimeout(650);
      const opening = await requests(page);
      expect(
        opening.some((r) => fine.test(r.path) || aerial.test(r.path)),
        flag,
      ).toBe(false);
      await page.locator("#mapButton").click();
      await expect(page.locator("#atlas")).toBeVisible();
      expect(
        (await requests(page)).some((r) => aerial.test(r.path) || fine.test(r.path)),
        flag,
      ).toBe(false);
      await page.locator("[data-action=drawing]").click();
      await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
      expect(
        (await requests(page)).some((r) => aerial.test(r.path)),
        flag,
      ).toBe(true);
    } finally {
      await context.close();
    }
  }
});

test("data saver without network change events still allows explicit map loads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true, effectiveType: "4g", downlink: 12 },
    });
  });
  await page.goto("/");
  await ready(page);
  await page.locator("#mapButton").click();
  await expect(page.locator("#atlas")).toBeVisible();
  expect((await requests(page)).some((r) => aerial.test(r.path) || fine.test(r.path))).toBe(false);
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  expect((await requests(page)).some((r) => aerial.test(r.path))).toBe(true);
});

async function retrySurvey(page: Page, rejectOnce: (route: Route) => Promise<void>) {
  let attempts = 0;
  let fail!: () => void;
  const release = new Promise<void>((done) => {
    fail = done;
  });
  const paths: string[] = [];
  page.on("request", (r) => {
    if (aerial.test(new URL(r.url()).pathname)) paths.push(new URL(r.url()).pathname);
  });
  await page.route("**/assets/finishes-0-*.bin", async (r) => {
    if (++attempts !== 1) return r.continue();
    await release;
    await rejectOnce(r);
  });
  await page.goto("/?prefetch=0");
  await ready(page);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.locator("[data-action=drawing]").click();
  try {
    await expect(page.locator("#transfer")).toContainText("正在载入精细鸟瞰");
    await expect(page.locator("#scene")).toHaveAttribute("data-model", "sandbox");
  } finally {
    fail();
  }
  await expect(page.locator("#transfer")).toBeHidden();
  await expect(page.locator("#toast")).toContainText("精细鸟瞰暂时无法载入");
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  await page.getByRole("button", { name: "骑行" }).click();
  await expect(page.locator('[data-action="ride"]')).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("m");
  await page.locator("[data-action=drawing]").click();
  await expect(page.locator("#scene")).toHaveAttribute("data-model", "drawing");
  expect(attempts).toBe(2);
  expect(paths.length - new Set(paths).size).toBe(1);
}

test("a failed survey leaves the walk usable and a retry reuses the completed chunks", async ({
  page,
}) => {
  await retrySurvey(page, (r) => r.fulfill({ status: 503, body: "Offline" }));
});

test("an equal-length change to a valid material code retries just the damaged survey part", async ({
  page,
}) => {
  await retrySurvey(page, async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    const body = await response.body();
    // Keep the nine-byte header and run length, but change the first material.
    expect(body[8]).toBe(6);
    body[9] = body[9]! ^ 1;
    await route.fulfill({ contentType: "application/octet-stream", body });
  });
});

test("a survey stalled before headers leaves the walk usable and retries one part", async ({
  page,
}) => {
  const chunks = readdirSync(new URL("../../../dist/client/assets", import.meta.url)).filter(
    (name) => /^(cover|finishes)-.*\.bin$/.test(name),
  );
  const finished = new Set<string>();
  page.on("requestfinished", (request) => {
    const file = new URL(request.url()).pathname.split("/").at(-1)!;
    if (chunks.includes(file)) finished.add(file);
  });
  await page.clock.install();
  await retrySurvey(page, async (route) => {
    // Advance only after the rest of the survey has arrived.
    await expect.poll(() => finished.size).toBe(chunks.length - 1);
    await page.clock.fastForward(30_001);
    await route.continue();
  });
});

test("a survey stops an oversized body without waiting for the response to end", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    let first = true;
    const intercept = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await fetch(input, init);
      if (!first || !/\/finishes-0-[\w-]+\.bin$/.test(response.url)) return response;
      first = false;
      const bytes = new Uint8Array(await response.arrayBuffer());
      // The first bytes are correct. A broken source appends one more and stalls.
      return new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(bytes);
            controller.enqueue(Uint8Array.of(0));
          },
          cancel() {
            document.body.dataset.oversizedCancelled = "yes";
          },
        }),
      );
    };
    Object.assign(window, { fetch: intercept });
  });
  await retrySurvey(page, (route) => route.continue());
  await expect(page.locator("body")).toHaveAttribute("data-oversized-cancelled", "yes");
});

test("a saved lakeside visit starts at the pond without fetching sport or map data", async ({
  page,
}) => {
  await page.goto("/?place=lotus&prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("湖畔荷塘");
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("#location")).toHaveText("湖畔荷塘");
  const names = (await requests(page)).map((r) => r.path);
  expect(names.some((p) => p.startsWith("/assets/lotus-"))).toBe(true);
  expect(names.some((p) => p.startsWith("/assets/recreation-") || aerial.test(p))).toBe(false);
});

test("arcade art loads on arrival, with floor reflections only on the desktop tier", async ({
  page,
}) => {
  for (const quality of ["high", "mobile"]) {
    await page.goto("/?place=arcade&prefetch=0&quality=" + quality);
    await ready(page);
    const files = await requests(page);
    expect(files.filter((r) => r.path.startsWith("/assets/exhibits-"))).toHaveLength(1);
    expect(files.filter((r) => r.path.startsWith("/assets/polished-stone-"))).toHaveLength(
      quality === "high" ? 1 : 0,
    );
    expect(files.filter((r) => r.path.startsWith("/assets/contact-"))).toHaveLength(
      quality === "high" ? 1 : 0,
    );
    expect(files.some((r) => aerial.test(r.path) || evening.test(r.path))).toBe(false);
  }
});

test("the bicycle is loaded once on demand and restored on a saved ride", async ({ page }) => {
  await page.goto("/?inspect&prefetch=0");
  await ready(page);
  const bicycle = async () =>
    (await requests(page)).filter((r) => r.path.startsWith("/assets/bicycle-"));
  expect(await bicycle()).toHaveLength(0);
  const saddle = page.locator("canvas[data-bicycle=true]");
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(1);
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(0);
  await page.keyboard.press("b");
  await expect(saddle).toHaveCount(1);
  expect(await bicycle()).toHaveLength(1);
  await page.reload();
  await ready(page);
  await expect(saddle).toHaveCount(1);
  await page.keyboard.press("f");
  await expect(saddle).toHaveCount(0);
});

test("a bridge walk link opens at the boardwalk and fetches only the nearby scene", async ({
  page,
}) => {
  await page.goto("/?tour=bridges&prefetch=0&time=dusk");
  await ready(page);
  await expect(page.locator("#timing")).toContainText("寻桥 0/6");
  await expect(page.locator("#waypoint")).toContainText("西汊木栈四");
  const url = new URL(page.url());
  expect(url.searchParams.get("tour")).toBeNull();
  expect(url.searchParams.get("prefetch")).toBe("0");
  const files = await requests(page);
  expect(files.some((r) => r.path.startsWith("/assets/lotus-"))).toBe(true);
  expect(files.some((r) => evening.test(r.path))).toBe(true);
  expect(
    files.some(
      (r) => aerial.test(r.path) || /^\/assets\/(recreation|exhibits|bicycle)-/.test(r.path),
    ),
  ).toBe(false);
  await page.getByRole("button", { name: "结束寻桥" }).click();
  await page.reload();
  await ready(page);
  await expect(page.locator("#timing")).toBeHidden();
});

test("a mobile walk starts with real previews and upgrades once after input is available", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: Object.assign(new EventTarget(), {
        saveData: false,
        effectiveType: "4g",
        downlink: 12,
      }),
    });
  });
  const paths: string[] = [];
  page.on("request", (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith("/assets/")) paths.push(path);
  });
  await page.goto("/?quality=mobile&inspect");
  await ready(page);
  const mark = await page.evaluate(
    () => performance.getEntriesByName("zhangzhou-interactive")[0]!.startTime,
  );
  const first = (await requests(page)).filter((r) => r.path.includes("-first-"));
  expect(first).toHaveLength(10);
  expect(first.reduce((sum, r) => sum + r.raw, 0)).toBeLessThan(110000);
  expect(first.some((r) => r.path.startsWith("/assets/heavens-first-") && r.raw > 15000)).toBe(
    true,
  );
  expect(first.every((r) => r.start < mark)).toBe(true);
  await page.keyboard.down("w");
  await expect
    .poll(() => page.locator("#scene").evaluate((c) => JSON.parse(c.dataset.pose!)[2]))
    .toBeLessThan(175);
  await page.keyboard.up("w");
  const regular = async () =>
    (await requests(page)).filter((r) => r.path.endsWith(".webp") && !r.path.includes("-first-"));
  await expect.poll(async () => (await regular()).length, { timeout: 12000 }).toBe(10);
  expect((await regular()).every((r) => r.start > mark)).toBe(true);
  expect(paths.some((p) => fine.test(p) || aerial.test(p))).toBe(false);
  expect(new Set(paths).size).toBe(paths.length);
  await page.keyboard.press("m");
  await expect(page.locator("#atlas")).toBeVisible();
  await page.keyboard.press("m");
  await expect(page.locator("#game")).toBeVisible();
  expect(new Set(paths).size).toBe(paths.length);
});

test("walk preload respects compact quality, map aliases and unique first-frame assets", async ({
  page,
}) => {
  for (const path of ["/campus", "/campus.html", "/?mode=sandbox"]) {
    await page.goto(path + (path.includes("?") ? "&" : "?") + "prefetch=0");
    await ready(page);
    const assets = await requests(page);
    expect(assets.some((r) => r.path.startsWith("/assets/model-"))).toBe(true);
    expect(assets.filter((r) => walking.test(r.path) || /-first-|\/contact-/.test(r.path))).toEqual(
      [],
    );
  }
  for (const quality of ["mobile", "high"]) {
    await page.goto("/?prefetch=0&quality=" + quality);
    await ready(page);
    const assets = await requests(page);
    const first = assets.filter((r) => /-first-|\/(walk|landscape|relief|contact)-/.test(r.path));
    expect(first.filter((r) => r.path.includes("-first-"))).toHaveLength(10);
    expect(first.filter((r) => r.path.includes("/contact-"))).toHaveLength(
      quality === "high" ? 1 : 0,
    );
    expect(first.filter((r) => r.path.includes("/walk-"))).toHaveLength(1);
    expect(first.filter((r) => r.path.includes("/landscape-"))).toHaveLength(1);
    expect(first.filter((r) => r.path.includes("/relief-"))).toHaveLength(1);
    expect(first.length).toBe(new Set(first.map((r) => r.path)).size);
    expect(await page.locator('link[rel="preload"][as="fetch"][href*="-first-"]').count()).toBe(10);
  }
});
