import { test, expect, type Page } from "@playwright/test";
const assets = (page: Page) =>
  page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((e) => e.name.includes("/assets/"))
      .map((r) => {
        const e = r as PerformanceResourceTiming;
        return {
          name: e.name.split("/").at(-1)!,
          start: e.startTime,
          transfer: e.transferSize,
          bytes: e.decodedBodySize,
        };
      }),
  );
const begin = async (page: Page, path = "/") => {
  await page.goto(path);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 15000 });
  return page.evaluate(() => performance.getEntriesByName("mingde-interactive")[0]!.startTime);
};
async function select(page: Page, id: string) {
  await page.locator("#map").click();
  await page.locator('.stations [data-id="' + id + '"]').click();
  await page.locator("#jump").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", id);
}
test("cold entry, cache reuse, prefetch disabled and correct district on restore", async ({
  page,
}) => {
  const time = await begin(page, "/?view=first&prefetch=0");
  await page.waitForTimeout(770);
  const initial = await assets(page);
  const cold = initial.reduce((sum, r) => sum + r.transfer, 0);
  const base = initial.find((r) => r.name.startsWith("architecture-"))!;
  expect(base.start).toBeLessThan(time);
  expect(base.transfer).toBeGreaterThan(0);
  expect(
    initial.some((r) =>
      /^(lakeside|lake|sports|panels|album|white|aerial|guided|mingde)-|\.bin$/.test(r.name),
    ),
  ).toBe(false);
  await select(page, "lake");
  const walked = await assets(page);
  expect(walked.some((r) => r.name.startsWith("lakeside-") && r.start > time)).toBe(true);
  expect(walked.some((r) => r.name.startsWith("sports-"))).toBe(false);
  await page.goto("about:blank");
  const back = await begin(page, "/?view=first&prefetch=0");
  await expect(page.locator("#world")).toHaveAttribute("data-place", "lake");
  const repeat = await assets(page);
  const cached = repeat.find((r) => r.name === base.name)!;
  expect(cached.transfer).toBe(0);
  expect(cached.bytes).toBe(base.bytes);
  expect(repeat.find((r) => r.name.startsWith("lakeside-"))!.transfer).toBe(0);
  expect(repeat.some((r) => r.name.startsWith("sports-"))).toBe(false);
  console.log(
    "Entry ms",
    Math.round(time),
    "cold asset bytes",
    cold,
    "restore ms",
    Math.round(back),
    "repeat asset transfer",
    repeat.reduce((s, r) => s + r.transfer, 0),
  );
  await select(page, "gym");
  expect(
    (await assets(page)).filter((r) => r.name.startsWith("sports-") && r.name.endsWith(".glb")),
  ).toHaveLength(1);
});
test("the white preview is independent of the walk, the kits and the drawing gallery", async ({
  page,
}) => {
  await page.goto("/white.html");
  await expect(page.locator("#status")).toHaveCount(0);
  const loaded = await assets(page);
  expect(loaded.filter((r) => r.name.endsWith(".glb")).map((r) => r.name)).toEqual([
    expect.stringMatching(/^mingde-/),
  ]);
  expect(loaded.some((r) => /^(walk|panels|album|lake|sports)-|\.bin$/.test(r.name))).toBe(false);
});
test("only a selected drawing is downloaded and a second viewing reuses it", async ({ page }) => {
  await begin(page, "/?view=first&prefetch=0");
  await page.locator("#map").click();
  expect((await assets(page)).filter((r) => r.name.endsWith(".bin"))).toHaveLength(0);
  await page.locator("#study").click();
  const image = page.locator(".sheet img");
  await expect(image).toBeVisible();
  const first = (await assets(page)).filter((r) => r.name.endsWith(".bin"));
  expect(first).toHaveLength(2);
  expect(first.every((r) => r.name.startsWith("gate-"))).toBe(true);
  for (const id of ["library", "clock", "gym", "gate"]) {
    await page.locator('.tabs [data-id="' + id + '"]').click();
    await expect(image).toBeVisible();
    expect(await image.evaluate((n) => (n as HTMLImageElement).naturalWidth)).toBe(2268);
  }
  expect((await assets(page)).filter((r) => r.name.endsWith(".bin"))).toHaveLength(8);
});
test("a direct sheet link allows zoom, saving, switching and walking into the selected building", async ({
  page,
}) => {
  await begin(page, "/?sheet=clock");
  const image = page.locator(".sheet img");
  await expect(image).toBeVisible();
  await expect(page.locator("#dialog-title")).toHaveText("乐诚堂 · 三视图");
  const loaded = await assets(page);
  expect(loaded.filter((r) => r.name.endsWith(".bin")).map((r) => r.name)).toEqual([
    expect.stringMatching(/^clock-[01]-/),
    expect.stringMatching(/^clock-[01]-/),
  ]);
  expect(loaded.some((r) => /^(sports|lakeside)-/.test(r.name))).toBe(false);
  await image.press("Enter");
  await expect(page.locator(".sheet")).toHaveClass(/zoom/);
  await image.press("Space");
  await expect(page.locator(".sheet")).not.toHaveClass(/zoom/);
  const downloading = page.waitForEvent("download");
  await page.locator("#save-sheet").click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe("明德中学-乐诚堂-三视图.webp");
  await page.locator(".tabs [data-id=library]").click();
  await expect(page).toHaveURL(/\?sheet=library$/);
  await expect(image).toBeVisible();
  await page.locator("#jump").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", "library");
  await expect(page).toHaveURL(/\/$/);
});
test("prefetch starts after interaction and an explicit trip reuses an in-flight part", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      value: { saveData: false, effectiveType: "4g", downlink: 10 },
    }),
  );
  let count = 0;
  const waits = Promise.withResolvers<void>();
  const options: { url: string; priority: string }[] = [];
  await page.exposeFunction("fetchLog", (url: string, priority: string) =>
    options.push({ url, priority }),
  );
  await page.addInitScript(() => {
    const original = window.fetch;
    Object.defineProperty(window, "fetch", {
      value: async (resource: RequestInfo | URL, init?: RequestInit) => {
        if (String(resource).includes(".glb"))
          await (window as any).fetchLog(String(resource), (init as any)?.priority);
        return original(resource, init);
      },
    });
  });
  await page.route("**/assets/lakeside-*.glb", async (route) => {
    count++;
    await waits.promise;
    await route.continue();
  });
  try {
    const ready = await begin(page);
    await expect.poll(() => count).toBe(1);
    await page.locator("#map").click();
    await page.locator('.stations [data-id="lake"]').click();
    await page.locator("#jump").click();
    await page.waitForTimeout(270);
    expect(count).toBe(1);
    waits.resolve();
    await expect(page.locator("#world")).toHaveAttribute("data-place", "lake");
    const warmed = (await assets(page)).filter((a) => a.name.startsWith("lakeside-"));
    expect(warmed).toHaveLength(1);
    expect(warmed[0]!.start).toBeGreaterThanOrEqual(ready);
    expect(options.map((r) => r.priority)).toEqual(["high", "low"]);
  } finally {
    waits.resolve();
  }
});
for (const [label, network] of [
  ["Data Saver", { saveData: true }],
  ["slow network", { effectiveType: "3g" }],
] as const) {
  test(
    label + " suppresses speculative transfers without preventing explicit travel",
    async ({ page }) => {
      await page.addInitScript(
        (net) => Object.defineProperty(navigator, "connection", { value: net }),
        network,
      );
      await begin(page);
      await page.waitForTimeout(790);
      expect((await assets(page)).some((r) => /^(lakeside|sports)-/.test(r.name))).toBe(false);
      await select(page, "gym");
      expect((await assets(page)).some((r) => r.name.startsWith("sports-"))).toBe(true);
    },
  );
}
test("a failed explicit download leaves the player in place and permits a retry", async ({
  page,
}) => {
  let first = true;
  await page.route("**/assets/sports-*.glb", (route) => {
    if (first) {
      first = false;
      return route.abort("failed");
    }
    return route.continue();
  });
  await begin(page, "/?prefetch=0");
  await page.locator("#map").click();
  await page.locator('.stations [data-id="gym"]').click();
  await page.locator("#jump").click();
  await expect(page.locator("#ribbon")).toContainText("请重试");
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
  await select(page, "gym");
});

test("Sculta deep links load one plate with no 3D engine, then reuse it after viewing the reference", async ({
  page,
}) => {
  await begin(page, "/?sheet=clock&source=sculta");
  const img = page.locator(".sheet img");
  const dimensions = () => img.evaluate((n: HTMLImageElement) => [n.naturalWidth, n.naturalHeight]);
  const parts = async () => (await assets(page)).filter((r) => r.name.endsWith(".bin"));
  await expect(img).toHaveAttribute("alt", "乐诚堂正面、左侧和屋顶模型投影");
  expect(await dimensions()).toEqual([2400, 1440]);
  const first = await parts();
  expect(first.length).toBeGreaterThan(0);
  expect(first.every((r) => r.name.startsWith("ortho-clock-"))).toBe(true);
  await page.locator("#reference").click();
  await expect(img).toHaveAttribute("alt", "乐诚堂正、侧、背立面设计参考");
  await expect(page).toHaveURL(/\?sheet=clock$/);
  expect(await dimensions()).toEqual([2268, 972]);
  const seen = await parts();
  expect(seen.slice(first.length).every((r) => r.name.startsWith("clock-"))).toBe(true);
  await page.locator("#projection").click();
  await expect(img).toBeVisible();
  expect(await parts()).toEqual(seen);
  const download = page.waitForEvent("download");
  await page.locator("#save-sheet").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("明德中学-乐诚堂-Sculta-三视图.webp");
  for (const id of ["gate", "library", "gym"]) {
    const from = (await parts()).length;
    await page.locator('.tabs [data-id="' + id + '"]').click();
    await expect(page.locator("#projection")).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(new RegExp("sheet=" + id + "&source=sculta$"));
    expect(await dimensions()).toEqual([2400, 1440]);
    const added = (await parts()).slice(from);
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((r) => r.name.startsWith("ortho-" + id + "-"))).toBe(true);
  }
  await page.locator("#return-map").click();
  await expect(page).toHaveURL(/\/$/);
  expect(
    (await assets(page)).some((r) => /^(scene|three|geometry-reader)-|\.glb$/.test(r.name)),
  ).toBe(false);
  await page.locator("#jump").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gym");
  const kits = (await assets(page)).filter((r) => r.name.endsWith(".glb"));
  expect(kits.filter((r) => r.name.startsWith("sports-"))).toHaveLength(1);
  expect(kits.some((r) => r.name.startsWith("lakeside-"))).toBe(false);
  await page.locator("#map").click();
  await expect(page.locator("#dialog")).toHaveCount(1);
});

test("a failed plate can be retried without dropping the working gallery or starting the walk", async ({
  page,
}) => {
  let fails = 0;
  await page.route("**/assets/ortho-gate-0-*.bin", (route) => {
    if (++fails === 1) return route.abort("failed");
    return route.continue();
  });
  await begin(page, "/?sheet=gate&source=sculta&prefetch=0");
  await page.locator("#retry").click();
  await expect(page.locator(".sheet img")).toBeVisible();
  expect(fails).toBe(2);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\?prefetch=0$/);
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
  expect((await assets(page)).some((r) => /^(sports|lakeside)-/.test(r.name))).toBe(false);
});

test("hidden and offline tabs pause work and a selected drawing interrupts speculative model loading", async ({
  page,
}) => {
  // Hold the first two low-priority requests so the same test can exercise
  // visibility, network events and the gallery without relying on link speed.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "connection", {
      value: { effectiveType: "4g", downlink: 10 },
    });
    const events: string[] = [];
    const fetch = window.fetch.bind(window);
    let attempts = 0;
    Object.assign(window, { transferEvents: events });
    const intercept = async (resource: RequestInfo | URL, init?: RequestInit) => {
      const url = String(resource);
      if (url.includes("lakeside-") && init?.priority === "low") {
        events.push("start");
        if (++attempts <= 2) {
          await new Promise<never>((_, fail) => {
            init.signal!.addEventListener(
              "abort",
              () => {
                events.push("abort");
                fail(init.signal!.reason);
              },
              { once: true },
            );
          });
        }
      } else if (url.includes("gate-") && url.endsWith(".bin")) events.push("sheet");
      return fetch(resource, init);
    };
    Object.defineProperty(window, "fetch", { value: intercept });
  });
  const log = () =>
    page.evaluate(() => (window as Window & { transferEvents?: string[] }).transferEvents);
  await begin(page);
  await expect.poll(log).toEqual(["start"]);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(log).toEqual(["start", "abort"]);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
    window.dispatchEvent(new Event("offline"));
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(550);
  expect(await log()).toEqual(["start", "abort"]);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
    window.dispatchEvent(new Event("online"));
  });
  await expect.poll(log).toEqual(["start", "abort", "start"]);
  await page.locator("#map").click();
  await page.locator("#study").click();
  await expect(page.locator(".sheet img")).toBeVisible();
  await expect.poll(log).toEqual(["start", "abort", "start", "abort", "sheet", "sheet", "start"]);
  await page.locator("#return-map").click();
  await page.locator('.stations [data-id="lake"]').click();
  await page.locator("#jump").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", "lake");
  expect((await assets(page)).filter((r) => r.name.startsWith("lakeside-"))).toHaveLength(1);
});
