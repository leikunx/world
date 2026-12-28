import { test, expect } from "@playwright/test";
const pose = "79.83258,0,-43.53431,2.15196,0.47407,245.0464";
test("bare and shared approaches, both path spellings and the original sandbox spelling agree", async ({
  page,
}) => {
  test.setTimeout(65000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const canvases = new Map<string, Buffer>();
  for (const [path, mode] of [
    ["/sky-view", "white"],
    ["/sky-view?view=arrival&mode=whitebox&pose=" + encodeURIComponent(pose), "white"],
    ["/sky_view", "white"],
    ["/sky-view?mode=whitebox", "white"],
    ["/sky_view?mode=sandsandbox", "sandbox"],
    ["/sky-view?mode=sandbox", "sandbox"],
  ] as const) {
    const res = await page.goto(path);
    expect(res?.status()).toEqual(200);
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-model", mode, { timeout: 16000 });
    await expect(world).toHaveAttribute("data-pose", pose);
    await expect(page.locator("#atlas")).toHaveAttribute("data-view", "arrival");
    await expect(world).toHaveAttribute("data-district", "ready");
    await expect(page.locator("#boot")).toHaveCount(0);
    await expect(world).toHaveAttribute("data-students", "visible");
    await page.evaluate(() => document.fonts.ready);
    const bitmap = await world.screenshot();
    if (canvases.has(mode)) expect(bitmap.equals(canvases.get(mode)!)).toBe(true);
    else canvases.set(mode, bitmap);
  }
  expect(canvases.get("white")!.equals(canvases.get("sandbox")!)).toBe(false);
});
test("a late student layer completes the arrival without blocking the campus", async ({ page }) => {
  const release = Promise.withResolvers<void>();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route(
    /\/entry-[\w-]+\.js$/,
    async (route) => {
      await release.promise;
      await route.continue();
    },
    { times: 1 },
  );
  const world = page.locator("#world");
  try {
    await page.goto("/sky_view?mode=sandsandbox", { waitUntil: "commit" });
    await expect(page.locator("#atlas")).toHaveAttribute("data-view", "arrival");
    await expect(page.locator("#boot")).toHaveCount(0);
    await expect(world).toHaveAttribute("data-district", "ready");
    await expect(world).toHaveAttribute("data-students", "pending");
    await expect(world).toHaveAttribute("data-pose", pose);
  } finally {
    release.resolve();
  }
  await expect(world).toHaveAttribute("data-students", "visible");
  await expect(world).toHaveAttribute("data-pose", pose);
});
test.describe("school sections", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("a searched landmark opens its own floors on demand and offers only reachable entrances", async ({
    page,
  }) => {
    test.setTimeout(45000);
    const loads: string[] = [];
    page.on("request", (req) => {
      if (
        /\/(relief|building-section|school-interior|urban-height)-[\w-]+\.(js|css)$/.test(req.url())
      )
        loads.push(req.url());
    });
    // The arrival view draws the surrounding blocks. Isolate the campus
    // to also catch district geometry requested by the floor panel.
    await page.goto("/sky-view?view=overview&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    await page.locator("#browse").tap();
    await page.locator("#search").fill("明德讲堂");
    await page.locator('#scenes [data-id="library"]').tap();
    await expect(page.locator("#name")).toHaveText("图书馆");
    await expect(page.locator("#note")).toContainText("黄兴图书馆");
    expect(loads).toEqual([]);
    const guide = page.getByRole("button", { name: "楼层与入口" });
    await guide.tap();
    const building = page.locator("#school-building");
    await expect(building).toHaveValue("library");
    await expect(page.locator("#campus-floors")).toHaveAttribute("aria-pressed", "true");
    const reading = page.locator("#reading");
    await expect(reading).toContainText(
      "一楼有北阅览室、学术报告厅，二楼有海洋图书馆，五楼有明德讲堂",
    );
    await expect(reading.locator("a")).toHaveText("首层模拟阅览区 ↗");
    await expect(reading.locator("a")).toHaveAttribute("href", "/?place=hall-library");
    await expect(reading.locator("button")).toHaveCount(0);
    expect(loads).toHaveLength(2);
    expect(loads[0]).toContain("/relief-");
    expect(loads[1]).toContain("/building-section-");
    await building.selectOption("sizhen");
    await expect(reading).toContainText("一楼会议室");
    await building.selectOption("dining");
    await expect(reading).toContainText("一楼大众套餐，二楼粉面、包点和盖码饭，三楼称重自助");
    await expect(reading).toContainText("仅一楼可进");
    await expect(reading.locator("button")).toHaveCount(0);
    await expect(reading.locator("a")).toHaveText([
      "学生食堂 ↗",
      "西侧餐区（示意） ↗",
      "窗边生日角 ↗",
      "沿廊去食堂 ↗",
    ]);
    await page.locator("#relief-close").tap();
    await expect(page.locator("#name")).toHaveText("图书馆");
    await guide.tap();
    await expect(building).toHaveValue("library");
    expect(loads).toHaveLength(2);
    await page.locator("#relief-close").tap();
    await page.locator("#close").tap();
    await expect(guide).toBeHidden();
  });
  test("a failed floor guide retries for the same building and is dismissed when deselected", async ({
    page,
  }) => {
    const module = /\/relief-[\w-]+\.js$/;
    await page.route(module, (route) => route.abort("failed"));
    await page.goto("/sky-view?place=dorm&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    const guide = page.locator("#building-guide");
    const retry = page.locator("#retry");
    await guide.tap();
    await expect(retry).toBeVisible();
    await page.locator("#close").tap();
    await expect(retry).toBeHidden();
    await expect(page.locator("#relief")).toHaveCount(0);

    await page.locator("#browse").tap();
    await page.locator("#search").fill("黄兴图书馆");
    await page.locator('#scenes [data-id="library"]').tap();
    await guide.tap();
    await expect(retry).toBeVisible();
    await page.unroute(module);
    await retry.tap();
    await expect(page.locator("#school-building")).toHaveValue("library");
    await expect(page.locator("#relief")).toHaveCSS("display", "grid");
    await page.locator("#relief-close").tap();
    await expect(retry).toBeHidden();
  });
  test("a delayed floor module cannot replace the newly selected destination", async ({ page }) => {
    const arrived = Promise.withResolvers<void>();
    const resume = Promise.withResolvers<void>();
    await page.route(/\/relief-[\w-]+\.js$/, async (route) => {
      arrived.resolve();
      await resume.promise;
      await route.continue();
    });
    await page.goto("/sky-view?place=dorm&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    try {
      await page.locator("#building-guide").tap();
      await arrived.promise;
      await page.locator("#close").tap();
      await page.locator("#browse").tap();
      await page.locator("#search").fill("library");
      await page.locator('#scenes [data-id="library"]').tap();
      await page.locator("#building-guide").tap();
    } finally {
      resume.resolve();
    }
    await expect(page.locator("#school-building")).toHaveValue("library");
    await expect(page.locator(".floor-links a")).toHaveAttribute("href", "/?place=hall-library");
    await expect(page.locator("#retry")).toBeHidden();
  });
  test("teaching floor picks keep the correct wing and never expose a closed level", async ({
    page,
  }) => {
    test.setTimeout(65000);
    await page.goto("/sky_view?mode=sandsandbox&place=chengde&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    await page.locator("#building-guide").tap();
    const building = page.locator("#school-building");
    await expect(building).toHaveValue("chengde");
    const floors = page.locator(".floor-choices button");
    const links = page.locator(".floor-links a");
    for (const [id, wings] of [
      ["clock", ["lecheng-north", "lecheng-middle", "lecheng-south"]],
      ["dacai", ["dacai"]],
      ["international", ["international"]],
      ["chengde", ["chengde-north", "chengde-south"]],
    ] as const) {
      await building.selectOption(id);
      await expect(floors).toHaveCount(5);
      await expect(links).toHaveCount(wings.length + Number(id === "international"));
      for (let level = 1; level <= 5; level++) {
        const chosen = floors.nth(level - 1);
        await chosen.tap();
        await expect(chosen).toHaveAttribute("aria-pressed", "true");
        const hasStaffStop = id === "international" && level === 1;
        await expect(links).toHaveCount(wings.length + Number(hasStaffStop));
        if (hasStaffStop) {
          await expect(links.last()).toHaveAttribute("href", "/?place=staff-dining");
        }
        expect((await chosen.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        for (const [index, wing] of wings.entries()) {
          const q = new URL((await links.nth(index).getAttribute("href"))!, page.url())
            .searchParams;
          expect([q.get("place"), q.get("wing"), Number(q.get("floor") || 1)]).toEqual([
            "stairs",
            wing,
            level,
          ]);
        }
      }
    }
    await building.selectOption("dorm");
    await expect(floors).toHaveCount(0);
    await expect(links).toHaveCount(3);
    await building.selectOption("chengde");
    await expect(floors.first()).toHaveAttribute("aria-pressed", "true");
    const diagram = page.locator("#relief-map");
    // Pin the canvas to the pixel grid for exact edge clicks. The regular
    // mobile layout below separately exercises scaled touches.
    const style = await page.addStyleTag({
      content:
        "#atlas #relief #relief-map { position: fixed; top: 0; left: 0; width: 280px; height: 188px; max-width: none; margin: 0; }",
    });
    for (const [pixel, expected] of [
      [171, 5],
      [351, 1],
      [393, 1],
      [216, 4],
      [348, 4],
      [306, 2],
    ] as const) {
      await diagram.dispatchEvent("click", { clientX: 228, clientY: pixel / 3 });
      await expect(floors.nth(expected - 1)).toHaveAttribute("aria-pressed", "true");
    }
    await style.evaluate((el) => {
      el.parentNode?.removeChild(el);
    });
    const r = (await diagram.boundingBox())!;
    await diagram.tap({ position: { x: (685 * r.width) / 840, y: (193 * r.height) / 564 } });
    await expect(floors.last()).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "成德楼南翼 5 层楼梯口" }).tap();
    const world = page.locator("#world");
    await expect(world).toHaveAttribute("data-room", "stairs", { timeout: 18000 });
    await expect(world).toHaveAttribute("data-level", "5");
    await expect(world).toHaveAttribute("data-rise", "14.600");
    const point = await world.getAttribute("data-position");
    await page.reload();
    await expect(world).toHaveAttribute("data-position", point!, { timeout: 18000 });
    await expect(world).toHaveAttribute("data-level", "5");
  });
  test("short screens keep the mode controls clear of the entrances and the teaching floor choices in reach", async ({
    page,
  }) => {
    await page.goto("/sky-view?place=dorm&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    const reachable = (selector: string) =>
      page.locator(selector).evaluateAll((nodes) => {
        return nodes
          .filter((node) => {
            const r = node.getBoundingClientRect();
            const under = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !under || !node.contains(under);
          })
          .map((n) => n.id || n.textContent);
      });
    for (const [width, height] of [
      [360, 540],
      [320, 500],
      [320, 568],
      [568, 285],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.locator("#building-guide")).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          reachable(
            "#building-guide, #enter, #sky-modes button, #hallDoor, #middleDorm, #southDorm",
          ),
        )
        .toEqual([]);
      await page.locator("#building-guide").tap();
      const building = page.locator("#school-building");
      await expect(building).toHaveValue("dorm");
      await building.selectOption("clock");
      await expect(page.locator(".floor-choices button")).toHaveCount(5);
      await expect(page.locator(".floor-links a").last()).toBeInViewport({ ratio: 1 });
      await expect
        .poll(() =>
          reachable(
            "#school-building, #relief-close, #relief nav button, .floor-choices button, .floor-links a",
          ),
        )
        .toEqual([]);
      await page.locator(".floor-choices button").last().tap();
      await expect(page.locator(".floor-links a").last()).toHaveAttribute(
        "href",
        "/?place=stairs&wing=lecheng-south&floor=5",
      );
      await page.locator("#relief-close").tap();
    }
  });
  test("twelve buildings distinguish model access from raster heights and retain tap targets in the sports section", async ({
    page,
  }) => {
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    await page.goto("/sky_view?view=overview&prefetch=0");
    await expect(page.locator("#boot")).toHaveCount(0, { timeout: 16000 });
    const tap = (key: string) => page.locator(key).tap();
    await tap("#levels");
    expect(
      requests.filter((url) => /building-section|field-section|urban-height/.test(url)),
    ).toEqual([]);
    const floorTab = page.locator("#campus-floors");
    const tabBounds = await floorTab.boundingBox();
    expect(tabBounds!.height).toBeGreaterThanOrEqual(44);
    await tap("#campus-floors");
    const select = page.locator("#school-building"),
      text = page.locator("#reading");
    await expect(select.locator("option")).toHaveCount(12);
    for (const id of [
      "clock",
      "international",
      "dacai",
      "chengde",
      "library",
      "arts",
      "dorm",
      "podium",
      "sizhen",
      "dining",
      "gym",
      "staff",
    ]) {
      await select.selectOption(id);
      await expect(text).toContainText((await select.locator("option:checked").textContent())!);
      await expect(page.locator("#survey-notes")).toContainText("CNBH");
      await expect(text.locator("a").first()).toHaveAttribute("href", /^\/\?place=/);
    }
    await expect(text).toContainText("休息楼四层");
    await select.selectOption("dorm");
    await expect(text.locator("a")).toHaveCount(3);
    await expect(text).toContainText("三栋各六层");
    await expect(floorTab).toHaveAttribute("aria-pressed", "true");
    expect(await floorTab.boundingBox()).toEqual(tabBounds);
    await tap("#field-profile");
    await expect(text).toContainText("低约 3.0 米");
    expect(await floorTab.boundingBox()).toEqual(tabBounds);
    await tap("#campus-floors");
    await expect(select).toBeVisible();
    await page.setViewportSize({ width: 320, height: 568 });
    await tap("#field-profile");
    await expect(text).toContainText("低约 3.0 米");
    await expect(page.locator("#survey-notes")).toContainText("篮球场 70.5 米");
    await expect(select).toBeHidden();
    expect(
      await page.locator("#relief").evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await tap("#profile");
    await expect(text).toContainText("高差");
    await tap("#field-profile");
    await tap("#reading a");
    await expect(page.locator("#world")).toHaveAttribute("data-surface", "-2.845", {
      timeout: 18000,
    });
  });
});
