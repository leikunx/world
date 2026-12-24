import { expect, test, type Page } from "@playwright/test";

const world = (p: Page) => p.locator("#world");
const pose = (p: Page) => world(p).getAttribute("data-pose");
const position = (p: Page) => world(p).evaluate((n) => n.dataset.pose!.split(",").map(Number));
async function enter(p: Page, params: string, model = "white") {
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto("/sky-view" + params);
  await expect(world(p)).toHaveAttribute("data-model", model);
  await expect(p.locator("#boot")).toHaveCount(0);
}

// Use the actual hit target including sibling controls. A button which is
// inside the viewport but covered by a marker is still inoperable.
async function clearCorners(page: Page) {
  const faults = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        "#stage button,#stage select,#stage a,#sky-location h1,#count,#detail,#sky-hint",
      ),
    ).filter((n) => n.offsetWidth && (!n.closest("#detail") || n.id === "detail"));
    const results: string[] = [];
    for (const [i, n] of nodes.entries()) {
      const name = n.id || n.dataset.mark || n.tagName;
      const r = n.getBoundingClientRect();
      if (
        r.left < -0.5 ||
        r.top < -0.5 ||
        r.right > innerWidth + 0.5 ||
        r.bottom > innerHeight + 0.5
      )
        results.push(name + " clipped");
      if (
        n.matches("button,a,select") &&
        !n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      )
        results.push(name + " covered");
      for (const o of nodes.slice(i + 1)) {
        const b = o.getBoundingClientRect();
        if (
          Math.min(b.right, r.right) - Math.max(b.left, r.left) > 2 &&
          Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top) > 2
        )
          results.push(name + " overlaps " + (o.id || o.dataset.mark || o.tagName));
      }
    }
    return results;
  });
  expect(faults, JSON.stringify(page.viewportSize())).toEqual([]);
}

test("sky defaults, explicit whitebox, gates and sandbox select the rendered model before and after reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let base: string | null = null;
  for (const [query, model, place] of [
    ["", "white", ""],
    ["?mode=whitebox", "white", ""],
    ["?mode=sandbox", "sandbox", ""],
    ["?gate=south", "white", "south"],
    ["?mode=whitebox&topic=axis", "white", "clock"],
    ["?mode=sandbox&place=library&angle=2", "sandbox", "library"],
    ["?mode=unknown", "white", ""],
  ] as const) {
    await enter(page, query, model);
    for (let i = 0; i < 2; i++) {
      if (i) await page.reload();
      await expect(world(page)).toHaveAttribute("data-model", model);
      await expect(world(page)).toHaveAttribute("data-place", place);
      await expect(page.locator(model === "white" ? "#white" : "#color")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      if (query.includes("mode=whitebox"))
        expect(new URL(page.url()).searchParams.get("mode")).toBe("whitebox");
      if (place === "library") await expect(page.locator("#angle")).toContainText("2 / 3");
      if (!place) {
        base ??= await pose(page);
        expect(await pose(page)).toBe(base);
      }
    }
  }
  expect(errors).toEqual([]);
});

for (const mobile of [false, true])
  test.describe(mobile ? "sky touch" : "sky desktop", () => {
    test.use({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: mobile ? 2 : 1,
    });
    test("each corner works in both modes and a model switch preserves the camera and save", async ({
      page,
    }) => {
      await enter(page, "?prefetch=0");
      const saves = () => page.evaluate(() => JSON.stringify(localStorage));
      const saved = await saves();
      const hit = (id: string) => (mobile ? page.locator(id).tap() : page.locator(id).click());
      const initial = await pose(page);
      for (const id of ["#color", "#white"]) {
        await clearCorners(page);
        const north = page.locator("#north");
        const angle = () => north.evaluate((n) => n.style.getPropertyValue("--north"));
        await hit("#north");
        await expect.poll(angle).toBe("0rad");
        const old = await pose(page);
        await hit("#pad-right");
        await expect.poll(() => pose(page)).not.toBe(old);
        const middle = await page.locator("#pad-center").boundingBox();
        const startX = middle!.x + middle!.width * 0.5,
          startY = middle!.y + middle!.height * 0.5;
        const afterTap = await pose(page);
        if (mobile) {
          const session = await page.context().newCDPSession(page);
          for (const [type, dy] of [
            ["touchStart", 0],
            ["touchMove", -27],
            ["touchMove", -39],
            ["touchEnd", 0],
          ] as const) {
            await session.send("Input.dispatchTouchEvent", {
              type,
              touchPoints: type === "touchEnd" ? [] : [{ x: startX, y: startY + dy }],
            });
            if (type === "touchMove") await page.waitForTimeout(80);
          }
          await session.detach();
        } else {
          await page.mouse.move(startX, startY);
          await page.mouse.down();
          await page.mouse.move(startX, startY - 42, { steps: 6 });
          await page.waitForTimeout(100);
          await page.mouse.up();
        }
        await expect.poll(() => pose(page)).not.toBe(afterTap);
        const p = await position(page);
        await hit("#plus");
        await expect.poll(async () => (await position(page))[5]!).toBeCloseTo(p[5]! / 1.5, 3);
        const atZoom = await pose(page);
        await hit(id);
        await expect(world(page)).toHaveAttribute(
          "data-model",
          id === "#white" ? "white" : "sandbox",
        );
        await expect(world(page)).toHaveAttribute("data-pose", atZoom!);
        expect(new URL(page.url()).searchParams.get("mode")).toBe(
          id === "#white" ? "whitebox" : "sandbox",
        );
        await hit("#sky-reset");
        await expect(world(page)).toHaveAttribute("data-pose", initial!);
        await hit("#plan");
        await expect.poll(async () => (await position(page))[4]!).toBeCloseTo(Math.PI / 2, 4);
        await hit("#pad-center");
        await expect(world(page)).toHaveAttribute("data-pose", initial!);
        await hit("#help");
        await expect(page.locator("#guide")).toBeVisible();
        await hit("#close-guide");
      }
      expect(await saves()).toBe(saved);
      await hit("#sky-more");
      await expect(page.locator("#topics")).toBeVisible();
      await page.locator("#topics").selectOption("axis");
      await expect(world(page)).toHaveAttribute("data-place", "clock");
      await expect(world(page)).toHaveAttribute("data-model", "white");
      await expect(page.locator("#sky-lists")).toBeHidden();
      await hit("#close");
      await hit("#browse");
      await page.locator("#search").fill("图书馆");
      await hit('[data-id="library"]');
      await hit("#next");
      await expect(page.locator("#angle")).toContainText("2 / 3");
      await expect(world(page)).toHaveAttribute("data-model", "white");
      await hit("#color");
      await expect(world(page)).toHaveAttribute("data-model", "sandbox");
      await expect(page.locator("#angle")).toContainText("2 / 3");
      await clearCorners(page);
      await page.reload();
      await expect(page.locator("#angle")).toContainText("2 / 3");
      expect(await saves()).toBe(saved);
    });
  });

test("phone, tablet and landscape keep all four corners reachable after resize", async ({
  page,
}) => {
  await enter(page, "?mode=sandbox", "sandbox");
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [844, 322],
    [568, 285],
    [768, 1024],
    [703, 542],
    [412, 915],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))),
        ),
    );
    await clearCorners(page);
    await page.locator("#gateBrowse").click();
    await page.locator('[data-id="south"]').click();
    await expect(page.locator("#enter")).toBeVisible();
    // The detail card opens during the click. Projected labels and data-place
    // update together on the next painted frame.
    await expect(world(page)).toHaveAttribute("data-place", "south");
    await clearCorners(page);
    await page.locator("#close").click();
    await expect(world(page)).toHaveAttribute("data-place", "");
  }
});

test("terrain is optional and district height samples are reused when locating a building", async ({
  page,
}) => {
  const files: string[] = [];
  page.on("request", (req) => files.push(new URL(req.url()).pathname));
  await enter(page, "?view=overview&prefetch=0");
  const layers = () => files.filter((n) => /\/(streets|urban-height|relief)-[\w-]+\.js$/.test(n));
  expect(layers()).toEqual([]);
  await page.locator("#levels").click();
  await expect(page.locator("#reading")).toContainText("高差 -1.6 米");
  await expect(page.locator("#survey-notes")).toContainText("42 个空地样本");
  await page.locator("#swap").click();
  await expect(page.locator("#reading")).toContainText("高差 +1.6 米");
  await page.locator("#to").selectOption("track");
  await expect(page.locator("#reading")).toContainText("69.9 米");
  expect(layers().some((n) => n.includes("urban-height"))).toBe(false);
  await page.locator("#heights").click();
  await expect(page.locator("#reading")).toContainText("模型楼高约");
  const first = await page.locator("#reading").innerText();
  await page.locator("#relief-map").click({ position: { x: 116, y: 72 } });
  await expect.poll(() => page.locator("#reading").innerText()).not.toBe(first);
  await page.locator("#inspect").click();
  await expect(world(page)).toHaveAttribute("data-district", "ready");
  expect(layers().filter((n) => n.includes("urban-height"))).toHaveLength(1);
  await page.locator("#district").click();
  await page.locator("#browse").click();
  await page.locator("#search").fill("鑫远熙山");
  await page.locator("#scenes button").first().click();
  await expect(page.locator("#name")).toHaveText("鑫远熙山");
  await expect(page.locator("#source")).toContainText("OSM");
  await page.locator("#browse").click();
  await page.locator("#search").fill("1号楼");
  await page.locator('[data-id="building-1"]').click();
  await expect(page.locator("#name")).toHaveText("1号楼");
  await page.locator("#enter").click();
  await expect(world(page)).toHaveAttribute("data-district", "ready");
  await expect(page.locator("#place")).toHaveText("1号楼");
});

for (const mode of ["whitebox", "sandbox"] as const) {
  test(`sky ${mode} restores the mini-map after rotation and canvas loss`, async ({ page }) => {
    // Safari can discard the contents of inactive drawing surfaces while a
    // photo or another tab is in front. Clear only the map's backing layers.
    await page.addInitScript(() => {
      const layers = new Set<HTMLCanvasElement>();
      const drawing = CanvasRenderingContext2D.prototype;
      drawing.drawImage = new Proxy(drawing.drawImage, {
        apply(draw, context: CanvasRenderingContext2D, args: unknown[]) {
          const layer = args[0];
          if (context.canvas.matches("#north canvas") && layer instanceof HTMLCanvasElement)
            layers.add(layer);
          return Reflect.apply(draw, context, args);
        },
      });
      window.addEventListener("discard-map-layers", () => {
        for (const layer of layers) layer.width = layer.width;
        layers.clear();
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await enter(page, "?mode=" + mode + "&prefetch=0", mode === "sandbox" ? "sandbox" : "white");
    const map = page.locator("#north canvas");
    const snapshot = () => map.evaluate((c: HTMLCanvasElement) => c.toDataURL());
    const arrival = await snapshot();
    const inspect = async (district = false) => {
      const reference = await snapshot();
      expect(reference.length).toBeGreaterThan(6500);
      await page.evaluate(() => window.dispatchEvent(new Event("discard-map-layers")));
      await page.setViewportSize({ width: 844, height: 390 });
      await page.locator("#north").click();
      await expect
        .poll(() => page.locator("#north").evaluate((n) => n.style.getPropertyValue("--north")))
        .toBe("0rad");
      await page.setViewportSize({ width: 390, height: 844 });
      await page.locator("#pad-center").click();
      await expect.poll(async () => (await snapshot()) === arrival).toBe(true);
      if (district) {
        await page.locator("#district").click();
        await expect.poll(async () => (await position(page))[5]!).toBeGreaterThan(1500);
      }
      await expect.poll(async () => (await snapshot()) === reference).toBe(true);
      const poseBefore = await pose(page);
      await map.evaluate((c: HTMLCanvasElement) => {
        c.width = c.width;
        c.dispatchEvent(new Event("contextrestored"));
      });
      await expect.poll(async () => (await snapshot()) === reference).toBe(true);
      expect(await pose(page)).toBe(poseBefore);
    };
    await inspect();
    await page.locator("#district").click();
    await expect(world(page)).toHaveAttribute("data-district", "ready");
    // Both frames have streets. Wait for the district camera before taking
    // its reference, even if the previous street request is already cached.
    await expect.poll(async () => (await position(page))[5]!).toBeGreaterThan(1500);
    await inspect(true);
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [844, 390],
  [320, 568],
] as const) {
  test(`sky arrival at ${width} keeps the gate below the clock with the district in view`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await enter(page, "");
    const atlas = page.locator("#atlas");
    await expect(atlas).toHaveAttribute("data-view", "arrival");
    await expect(world(page)).toHaveAttribute("data-district", "ready");
    expect(new URL(page.url()).search).toBe("");
    const initial = await pose(page);
    const [x, , z, yaw, pitch, span] = (await position(page)) as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    expect(initial).toBe("79.83258,0,-43.53431,2.15196,0.47407,245.0464");
    const reach = Math.min(width, height > 540 && width <= 700 ? height - 288 : height);
    const pixels = reach / span;
    const u = width / 2 + ((155 - x) * Math.cos(yaw) - (-34 - z) * Math.sin(yaw)) * pixels;
    const v =
      height / 2 +
      ((155 - x) * Math.sin(yaw) + (-34 - z) * Math.cos(yaw)) * Math.sin(pitch) * pixels;
    expect(u / width).toBeGreaterThan(0.27);
    expect(u / width).toBeLessThan(0.45);
    expect(v / height).toBeGreaterThan(0.54);
    expect(v / height).toBeLessThan(0.84);
    await clearCorners(page);
    const mark = (id: string) => page.locator('[data-mark="' + id + '"]');
    for (const id of ["gate", "clock", "shuxiang", "track"]) await expect(mark(id)).toBeVisible();
    const gate = (await mark("gate").boundingBox())!;
    const clock = (await mark("clock").boundingBox())!;
    const road = (await mark("shuxiang").boundingBox())!;
    expect(gate.y).toBeGreaterThan(clock.y);
    expect(road.y).toBeGreaterThan(gate.y);
    expect(gate.x + gate.width).toBeLessThan(u);
    expect(road.x).toBeGreaterThan(u);
    await mark("gate").click();
    await expect(world(page)).toHaveAttribute("data-place", "gate");
    await expect(world(page)).toHaveAttribute("data-district", "ready");
    await expect(page.locator("#note")).toContainText("东广场");
    await expect(page.locator("#enter")).toHaveAttribute("href", /gate=east/);
    await clearCorners(page);
    await page.locator("#close").click();
    await expect(world(page)).toHaveAttribute("data-pose", initial!);
    await page.locator("#overview").click();
    await expect(world(page)).toHaveAttribute("data-district", "off");
    expect(new URL(page.url()).searchParams.get("view")).toBe("overview");
    await page.reload();
    await expect(world(page)).toHaveAttribute("data-district", "off");
    await page.locator("#district").click();
    await expect(world(page)).toHaveAttribute("data-district", "ready");
    expect((await position(page))[5]).toBeGreaterThan(1500);
    await page.locator("#sky-reset").click();
    await expect(world(page)).toHaveAttribute("data-pose", initial!);
    expect(new URL(page.url()).search).toBe("");
    expect(await page.evaluate(() => localStorage.length)).toBe(0);
  });
}

test("a shared sky pose retains the surrounding streets, layers and camera on reload", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await enter(page, "?mode=sandbox&prefetch=0", "sandbox");
  const initial = await pose(page);
  await page.locator("#labels").click();
  await page.locator("#plus").click();
  await expect.poll(() => pose(page)).not.toBe(initial);
  await page.locator("#pad-right").click();
  await page.locator("#share").click();
  const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  expect(url.searchParams.get("view")).toBe("arrival");
  expect(url.searchParams.has("prefetch")).toBeFalsy();
  const final = await pose(page);
  expect(url.searchParams.get("pose")).toBe(final);
  await page.goto(url.href);
  await expect(world(page)).toHaveAttribute("data-pose", final!);
  await expect(world(page)).toHaveAttribute("data-district", "ready");
  await expect(page.locator("#labels")).toHaveAttribute("aria-pressed", "false");
  await page.locator("#sky-reset").click();
  await expect(world(page)).toHaveAttribute("data-pose", initial!);
});
