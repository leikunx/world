import { expect, test, type Page } from "@playwright/test";

const lakeKit = /^lakeside-.*\.glb$/;
const kits = /\.glb$/;
// The walk entry only dispatches the shared HTML shell. The game itself is lazy.
const unrelated =
  /^(game|scene|panels|guided|hud|aerial|album|lake|district|relief|geometry-reader|load-actor|load-changfeng|player)-|\.bin$/;
const surroundings = /^(streets|urban-height|plan|entry)-/;

async function connection(page: Page, saveData = false) {
  await page.addInitScript((saveData) => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData, effectiveType: "4g", downlink: 10 },
    });
  }, saveData);
}

const nextIdle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestIdleCallback(() => resolve(), { timeout: 2000 })),
      ),
  );

async function visit(page: Page, path: string, model: "white" | "sandbox") {
  await page.goto(path);
  await expect(page.locator("#world")).toHaveAttribute("data-model", model);
  await expect(page.locator("#boot")).toHaveCount(0);
  // Refinement runs on the next frame and can enqueue an idle task.
  await nextIdle(page);
  return page.evaluate(
    () => performance.getEntriesByName("mingde-campus-interactive")[0]!.startTime,
  );
}

const assets = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((r) => r.name.includes("/assets/"))
      .map((r) => {
        const e = r as PerformanceResourceTiming;
        return {
          name: new URL(e.name).pathname.split("/").at(-1)!,
          start: e.startTime,
          end: e.responseEnd,
          transfer: e.transferSize,
          bytes: e.decodedBodySize,
        };
      }),
  );

test("the opening model is checked for truncation and a reload can recover", async ({ page }) => {
  const requests: string[] = [];
  await page.route(/\/mingde-[\w-]{8}\.glb$/, (route) => {
    requests.push(route.request().url());
    return requests.length === 1
      ? route.fulfill({ contentType: "model/gltf-binary", body: Buffer.from("glTF") })
      : route.continue();
  });
  await page.goto("/sky-view?prefetch=0");
  await expect(page.locator("#reload")).toBeVisible();
  expect(requests).toHaveLength(1);
  await page.locator("#reload").click();
  await expect(page.locator("#boot")).toHaveCount(0);
  await expect(page.locator("#world")).toHaveAttribute("data-model", "white");
  expect(requests).toHaveLength(2);
  expect(new Set(requests).size).toBe(1);
});

for (const mode of ["white", "sandbox"] as const) {
  test(`sky ${mode} starts the selected kit before the route dispatcher finishes`, async ({
    page,
  }) => {
    const hold = Promise.withResolvers<void>();
    const names: string[] = [];
    page.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith("/assets/")) names.push(path.slice("/assets/".length));
    });
    await page.route(/\/assets\/walk-[\w-]{8}\.js$/, async (route) => {
      await hold.promise;
      await route.continue();
    });
    const white = mode === "white";
    const models = () =>
      names
        .filter((n) => kits.test(n))
        .map((n) => n.split("-")[0])
        .sort();
    const required = white ? ["mingde"] : ["architecture", "sports"];
    try {
      await page.goto(white ? "/sky-view?prefetch=0" : "/sky-view?mode=sandbox&prefetch=0", {
        waitUntil: "commit",
      });
      await expect.poll(models).toEqual(required);
      await expect.poll(() => names.filter((n) => surroundings.test(n)).length).toBe(4);
      expect(names).toContainEqual(
        expect.stringMatching(white ? /^massing-layer-/ : /^sandbox-layer-/),
      );
      if (!white) expect(names).toContainEqual(expect.stringMatching(/^south-door-model-/));
      await expect(page.locator("#boot")).toBeVisible();
    } finally {
      hold.resolve();
    }
    await expect(page.locator("#world")).toHaveAttribute("data-model", mode);
    await nextIdle(page);
    expect(await page.evaluate(() => "mingdeOpening" in window)).toBe(false);
    expect(models()).toEqual(required);
    expect(names.filter((name) => unrelated.test(name))).toEqual([]);
    expect(new Set(names).size).toBe(names.length);
  });

  test(`campus ${mode} orders model downloads around first paint and reuses the HTTP cache`, async ({
    page,
  }) => {
    // Playwright routing would disable the browser cache for this context.
    await connection(page);
    const white = mode === "white";
    const path = white ? "/sky-view" : "/sky-view?mode=sandbox";
    const required = white ? ["mingde"] : ["architecture", "sports"];
    const other = white ? /^(sandbox-layer|campus|sports)-/ : /^(massing-layer|white|mingde)-/;
    async function load() {
      const ready = await visit(page, path, mode);
      if (!white)
        await expect
          .poll(async () => (await assets(page)).some((a) => lakeKit.test(a.name)))
          .toBe(true);
      const files = await assets(page);
      const requiredArea = files.filter((file) => surroundings.test(file.name));
      expect(requiredArea).toHaveLength(4);
      for (const file of requiredArea) expect(file.end).toBeLessThanOrEqual(ready);
      await expect(page.locator("#world")).toHaveAttribute("data-district", "ready");
      expect(new Set(files.map((file) => file.name)).size).toBe(files.length);
      expect(files.filter((a) => unrelated.test(a.name) || other.test(a.name))).toEqual([]);
      const models = files.filter((a) => kits.test(a.name));
      const initial = models.filter((a) => !lakeKit.test(a.name));
      expect(initial.map((a) => a.name.split("-")[0]).sort()).toEqual(required);
      for (const model of initial) expect(model.end).toBeLessThanOrEqual(ready);
      const warm = models.filter((a) => lakeKit.test(a.name));
      expect(warm).toHaveLength(white ? 0 : 1);
      for (const model of warm) expect(model.start).toBeGreaterThanOrEqual(ready);
      return files;
    }

    const cold = await load();
    await page.goto("about:blank");
    const repeat = await load();
    for (const file of cold) {
      expect(file.transfer).toBeGreaterThan(0);
      expect(file.bytes).toBeGreaterThan(0);
      expect(repeat.find((a) => a.name === file.name)).toMatchObject({
        transfer: 0,
        bytes: file.bytes,
      });
    }
    if (!white) {
      await page.locator("#lake").click();
      await expect(page.locator("#world")).toHaveAttribute("data-zones", /north/);
      const after = await assets(page);
      expect(after.some((a) => a.name.startsWith("lake-"))).toBe(true);
      expect(after.filter((a) => kits.test(a.name))).toEqual(
        repeat.filter((a) => kits.test(a.name)),
      );
    }
  });
}

test("legacy links only fetch the model selected by the campus catalogue", async ({ page }) => {
  for (const [query, model] of [
    ["?gate=south", "sandbox"],
    ["?topic=axis", "sandbox"],
    ["?gate=south&mode=white", "white"],
    ["?topic=unknown", "white"],
  ] as const) {
    await visit(page, "/campus" + query + "&prefetch=0", model);
    const files = await assets(page);
    expect(files.filter((f) => surroundings.test(f.name))).toEqual([]);
    const models = files
      .filter((f) => kits.test(f.name))
      .map((f) => f.name.split("-")[0])
      .sort();
    expect(models).toEqual(model === "white" ? ["mingde"] : ["architecture", "sports"]);
  }
});

for (const saver of [false, true]) {
  test(`campus ${saver ? "Data Saver" : "prefetch=0"} waits for an explicit lakeside visit`, async ({
    page,
  }) => {
    await connection(page, saver);
    const requests: string[] = [];
    page.on("request", (req) => {
      const name = new URL(req.url()).pathname.split("/").at(-1)!;
      if (lakeKit.test(name) || name.startsWith("lake-")) requests.push(name);
    });
    await visit(page, "/sky-view?mode=sandbox" + (saver ? "" : "&prefetch=0"), "sandbox");
    expect(requests).toEqual([]);
    await page.locator("#lake").click();
    await expect(page.locator("#world")).toHaveAttribute("data-zones", /north/);
    expect(requests.filter((name) => lakeKit.test(name))).toHaveLength(1);
  });
}

test("campus opens only the selected sheets and keeps the latest source during a slow switch", async ({
  page,
}) => {
  const parts: string[] = [];
  page.on("request", (req) => {
    const name = new URL(req.url()).pathname.split("/").at(-1)!;
    if (name.endsWith(".bin")) parts.push(name);
  });
  const firstPart = /\/assets\/ortho-clock-.*\.bin$/;
  const held = Promise.withResolvers<void>();
  await page.route(
    firstPart,
    async (route) => {
      await held.promise;
      await route.continue();
    },
    { times: 1 },
  );
  try {
    await visit(page, "/sky-view?place=clock&prefetch=0", "white");
    expect(
      (await assets(page)).filter((a) => unrelated.test(a.name) || surroundings.test(a.name)),
    ).toEqual([]);
    expect(parts).toEqual([]);
    const pending = page.waitForRequest(firstPart);
    await page.locator("#sheet").click();
    const first = await pending;
    expect(parts.every((name) => name.startsWith("ortho-clock-"))).toBe(true);
    const image = page.locator("#paper img");
    await page.locator("#seedream").click();
    await expect(image).toHaveAttribute("alt", /即梦/);
    const reference = await image.evaluate((img: HTMLImageElement) => img.src);
    const seen = [...parts];
    expect((await assets(page)).some((a) => a.name.startsWith("album-"))).toBe(true);
    expect(seen.some((name) => name.startsWith("clock-"))).toBe(true);
    expect(seen.every((name) => /^(ortho-)?clock-/.test(name))).toBe(true);
    expect(new Set(seen).size).toBe(seen.length);
    // Returning to the unfinished projection must share its outstanding request.
    await page.locator("#sculta").click();
    await expect(image).toHaveCount(0);
    await page.locator("#seedream").click();
    await expect(image).toHaveAttribute("src", reference);
    expect(parts).toEqual(seen);
    held.resolve();
    const response = await first.response();
    expect(response?.ok()).toBe(true);
    await response!.finished();
    await nextIdle(page);
    await expect(image).toHaveAttribute("src", reference);
    await page.locator("#sculta").click();
    await expect(image).toHaveAttribute("alt", /Sculta/);
    await page.locator("#seedream").click();
    await expect(image).toHaveAttribute("src", reference);
    expect(parts).toEqual(seen);
  } finally {
    held.resolve();
  }
});

test("campus-only, plan, detail and legacy links defer the neighborhood and the arrival group", async ({
  page,
}) => {
  for (const route of [
    "/sky-view?view=overview",
    "/sky-view?view=plan",
    "/sky-view?gate=south",
    "/sky-view?place=clock",
    "/campus?mode=whitebox",
  ]) {
    await visit(page, route + "&prefetch=0", "white");
    await expect(page.locator("#world")).toHaveAttribute("data-district", "off");
    expect((await assets(page)).filter((file) => surroundings.test(file.name))).toEqual([]);
  }
  await page.locator("#district").click();
  await expect(page.locator("#world")).toHaveAttribute("data-district", "ready");
  expect((await assets(page)).filter((file) => file.name.startsWith("entry-"))).toHaveLength(0);
});

test("slow neighborhood loading keeps the campus usable and respects the latest view", async ({
  page,
}) => {
  const hold = Promise.withResolvers<void>();
  await page.route(/\/assets\/streets-[\w-]{8}\.js$/, async (route) => {
    await hold.promise;
    await route.continue();
  });
  try {
    await page.goto("/sky-view?prefetch=0", { waitUntil: "commit" });
    const world = page.locator("#world");
    await expect(page.locator("#boot")).toHaveCount(0);
    await expect(world).toHaveAttribute("data-district", "loading");
    await page.locator("#overview").click();
    await expect(world).toHaveAttribute("data-district", "off");
    const response = page.waitForResponse(/\/assets\/streets-.*\.js/);
    hold.resolve();
    await response;
    await nextIdle(page);
    await expect(world).toHaveAttribute("data-district", "off");
    await page.locator("#sky-reset").click();
    await expect(world).toHaveAttribute("data-district", "ready");
    expect((await assets(page)).filter((file) => file.name.startsWith("streets-"))).toHaveLength(1);
  } finally {
    hold.resolve();
  }
});
