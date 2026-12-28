import { expect, test, type Page } from "@playwright/test";
const saveKey = "world-changsha-mingde.walk.v1";
const buildings = [
  ["clock", 164],
  ["library", 162],
  ["gym", 175],
  ["arts", 181],
  ["sizhen", 159],
  ["international", 170],
  ["dacai", 176],
  ["chengde", 177],
  ["podium", 173],
  ["dining", 178],
  ["dorm", 182],
  ["staff", 183],
] as const;
const topics = [
  { id: "axis", name: "东门与钟楼" },
  { id: "courts", name: "教学楼与内院" },
  { id: "bridge", name: "太白桥与楚辞亭" },
  { id: "sports", name: "运动场与看台" },
  { id: "south", name: "南门与生活区" },
];
const world = (page: Page) => page.locator("#world");
const pose = (page: Page) => world(page).getAttribute("data-pose");
const view = (page: Page) => world(page).evaluate((el) => el.dataset.pose!.split(",").map(Number));
const tag = (page: Page, id: string) => page.locator(`[data-mark="${id}"]`);
async function visit(page: Page, path = "/campus", mode = "white") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(path);
  await expect(world(page)).toHaveAttribute("data-model", mode);
  await expect(page.locator("#boot")).toHaveCount(0);
}
async function verifyLayout(page: Page) {
  const report = await page.evaluate(() => {
    const items = [
      ...document.querySelectorAll<HTMLElement>(
        "#tools button,#tools select,#rail button,#zoom button,#summary,#detail,header button,header a,h1,#markers button",
      ),
    ].filter((n) => n.offsetWidth);
    const issues: string[] = [];
    const label = (e: HTMLElement) => e.id || e.dataset.mark || e.tagName;
    for (const [i, a] of items.entries()) {
      const r = a.getBoundingClientRect();
      if (r.x < -0.1 || r.y < -0.1 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5)
        issues.push("clipped " + label(a));
      for (const b of items.slice(i + 1)) {
        const s = b.getBoundingClientRect();
        if (
          s.left + 0.5 < r.right &&
          s.right > r.left + 0.5 &&
          s.top + 0.5 < r.bottom &&
          s.bottom > r.top + 0.5
        )
          issues.push(label(a) + "/" + label(b));
      }
    }
    const detail = document.getElementById("detail")!;
    if (
      !detail.hidden &&
      (detail.scrollHeight > detail.clientHeight + 1 || detail.scrollWidth > detail.clientWidth + 1)
    )
      issues.push("detail overflow");
    if (document.documentElement.scrollWidth > innerWidth) issues.push("page overflow");
    return issues;
  });
  expect(report).toEqual([]);
}

test("default massing and colored campus keep the same camera, state, north and scale", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await visit(page);
  await expect(page.locator("#white")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#count")).toContainText("12 个建筑轮廓");
  await expect(page.locator("#markers button:visible")).toHaveCount(0);
  const start = (await pose(page))!;
  await page.locator("#plan").click();
  await expect.poll(async () => (await view(page))[4]).toBeCloseTo(Math.PI / 2, 4);
  const plan = (await pose(page))!;
  await page.locator("#plus").click();
  await expect.poll(async () => (await view(page))[5]).toBeCloseTo(+plan.split(",")[5]! / 1.5, 3);
  const enlarged = await pose(page);
  await page.locator("#color").click();
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
  await expect(page).toHaveURL(/mode=sandbox/);
  expect(await pose(page)).toBe(enlarged);
  await expect(page.locator("#count")).toContainText("255 个取景机位");
  await page.keyboard.press("Home");
  await expect.poll(() => pose(page)).toBe(start);
  const box = (await world(page).boundingBox())!;
  const x = box.width * 0.55,
    y = box.y + box.height * 0.53;
  await page.locator("#labels").click();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 75, y + 26, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => pose(page)).not.toBe(start);
  await expect(page.locator("#detail")).toBeHidden();
  const rotated = await view(page);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(x + 145, y + 35, { steps: 4 });
  await page.mouse.up({ button: "right" });
  await expect.poll(async () => (await view(page))[0]).not.toBe(rotated[0]);
  expect((await view(page))[3]).toBe(rotated[3]);
  await page.locator("#north").click();
  await expect
    .poll(() => page.locator("#north").evaluate((n) => n.style.getPropertyValue("--north")))
    .toBe("0rad");
  for (const id of ["trees", "perimeter"]) {
    const before = await world(page).screenshot();
    await page.locator("#" + id).click();
    await expect(page.locator("#" + id)).toHaveAttribute("aria-pressed", "false");
    await expect.poll(async () => before.equals(await world(page).screenshot())).toBe(false);
  }
  const changed = await pose(page);
  await page.locator("#white").click();
  await expect(world(page)).toHaveAttribute("data-model", "white");
  expect(new URL(page.url()).searchParams.has("mode")).toBe(false);
  await page.reload();
  await expect(world(page)).toHaveAttribute("data-pose", changed!);
  await expect(page.locator("#trees")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#perimeter")).toBeHidden();
  expect(errors).toEqual([]);
});

test("ray picking on a real building, keyboard actions, share and aerial export", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1400, height: 850 });
  await visit(page, "/campus?view=plan");
  await page.locator("#labels").click();
  const pin = tag(page, "library");
  await expect(pin).toBeVisible();
  const r = (await pin.boundingBox())!;
  await page.locator("#labels").click();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height + 13);
  await expect(page.locator("#name")).toHaveText("图书馆");
  await expect(page.locator("#source")).toContainText("470178162");
  await expect(page.locator("#source")).toContainText("约 19 m");
  await page.locator("#color").click();
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
  await page.keyboard.press("]");
  await expect(page.locator("#angle")).toContainText("2 / 3");
  await expect(page.locator("#enter")).toHaveAttribute("href", /place=library&angle=2/);
  // The second preset changes the card before the camera paints. Wait for both
  // the new preset and the subsequent ten-degree orbit before testing sharing.
  await expect.poll(async () => (await view(page))[4]).toBeCloseTo(0.8, 4);
  const yaw = (await view(page))[3]!;
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await view(page))[3]).toBeCloseTo(yaw + Math.PI / 18, 4);
  const p = (await pose(page))!;
  await page.locator("#share").click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).pathname).toBe("/sky-view");
  expect(new URL(link).searchParams.get("mode")).toBe("sandbox");
  expect(new URL(link).searchParams.get("pose")).toBe(p);
  await page.goto(link);
  await expect(world(page)).toHaveAttribute("data-pose", p);
  await expect(page.locator("#name")).toHaveText("图书馆");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#capture").click(),
  ]);
  expect(file.suggestedFilename()).toBe("明德中学-图书馆-全景沙盘.png");
  const stream = await file.createReadStream();
  let size = 0;
  for await (const bytes of stream) size += bytes.length;
  expect(size).toBeGreaterThan(35000);
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail")).toBeHidden();
  await page.keyboard.press("h");
  await expect(page.locator("#show")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#sky-tools")).toBeVisible();
  await expect(page.locator("#sky-pad")).toBeVisible();
});

test("080 locates the three annex wings as one site, with five distinct rendered elevations", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await visit(page, "/sky-view?mode=sandbox&place=080&elevation=front", "sandbox");
  await expect(page.locator("#study-heading")).toHaveText("田径场南弯道附楼 · 五视图");
  const screen = page.locator("#study-body canvas");
  const views = new Set<string>();
  for (const side of ["正面", "背面", "左侧", "右侧", "俯视"]) {
    await page.locator(".study-tabs").getByRole("button", { name: side }).click();
    await expect(screen).toHaveAttribute("aria-label", "田径场南弯道附楼 · " + side);
    const render = await screen.evaluate((canvas: HTMLCanvasElement) => {
      const tile = document.createElement("canvas");
      tile.width = 96;
      tile.height = 54;
      const ctx = tile.getContext("2d")!;
      ctx.drawImage(canvas, 0, 0, 96, 54);
      const pixels = ctx.getImageData(0, 0, 96, 54).data;
      let body = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] === 255 && Math.abs(pixels[i]! - pixels[0]!) > 20) body++;
      return { body, signature: tile.toDataURL() };
    });
    expect(render.body, side).toBeGreaterThan(250);
    views.add(render.signature);
  }
  expect(views.size).toBe(5);
  await page.locator("#close-study").click();
  await expect(page.locator("#name")).toHaveText("田径场南弯道附楼");
  await expect(page.locator("#source")).toBeHidden();
  await verifyLayout(page);
  await page.locator("#enter").click();
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 15000 });
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
  const before = await world(page).getAttribute("data-position");
  await page.keyboard.down("w");
  await expect.poll(() => world(page).getAttribute("data-position")).not.toBe(before);
  await page.keyboard.up("w");
  expect(errors).toEqual([]);
});

test("directory filters, alias search, gate cycling and all camera links", async ({ page }) => {
  await visit(page);
  await page.keyboard.press("/");
  const entries = page.locator("#scenes button");
  await expect(entries).toHaveCount(85);
  await page.locator("#area").selectOption("南区");
  await page.locator("#category").selectOption("生活");
  // The ten living facilities now straddle two districts. 037 moved north.
  await expect(entries).toHaveCount(9);
  await expect(entries.filter({ hasText: "教师食堂" })).toHaveCount(0);
  await page.locator("#area").selectOption("教学区");
  await expect(entries.filter({ hasText: "教师食堂" })).toHaveCount(1);
  await page.locator("#area").selectOption("南区");
  await page.locator("#search").fill("不存在的地名");
  await expect(entries).toHaveCount(0);
  await page.locator("#results button").click();
  await expect(entries).toHaveCount(85);
  await page.locator("#search").fill("钟楼");
  await page.locator("#search").press("Enter");
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
  await expect(page.locator("#name")).toHaveText("乐诚堂");
  for (const [id, suffix] of buildings) {
    await page.locator("#places").selectOption(id);
    await expect(world(page)).toHaveAttribute("data-place", id);
    await expect(page.locator("#source")).toContainText("470178" + suffix);
    for (let i = 1; i <= 3; i++) {
      await expect(page.locator("#angle")).toContainText(i + " / 3");
      await page.locator("#next").click();
    }
  }
  for (const topic of topics) {
    await page.locator("#topics").selectOption(topic.id);
    await expect(page.locator("#name")).toHaveText(topic.name);
    await expect(page.locator("#angles")).toBeHidden();
    expect(new URL(page.url()).searchParams.get("topic")).toBe(topic.id);
  }
  await page.locator("#gateBrowse").click();
  await expect(entries).toHaveCount(2);
  await page.locator("#search").fill("主入口");
  await expect(entries).toHaveCount(1);
  await entries.first().click();
  await expect(page.locator("#enter")).toHaveAttribute("href", /gate=east/);
  await page.locator("#next").click();
  await page.locator("#gateAngle").selectOption("2");
  await expect(page.locator("#name")).toHaveText("南门");
  await expect(page.locator("#enter")).toHaveAttribute("href", /gate=south&angle=3/);
  await page.reload();
  await expect(page.locator("#name")).toHaveText("南门");
  await expect(page.locator("#gateAngle")).toHaveValue("2");
  await page.locator("#enter").click();
  await expect(world(page)).toHaveAttribute("data-mode", "walk");
  await expect(page.locator("#place")).toHaveText("南门");
  await expect(world(page)).toHaveAttribute("data-position", "-24.60,101.10,0.00");
  await page.locator("#sandbox").click();
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
});

test("inspection never overwrites a walk, returning restores it, entering is explicit", async ({
  page,
}) => {
  await page.goto("/?place=track&time=dusk");
  await expect(world(page)).toHaveAttribute("data-place", "track");
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), saveKey)).not.toBeNull();
  const saved = await page.evaluate((k) => localStorage.getItem(k), saveKey);
  await visit(page, "/campus?mode=sandbox&place=clock&angle=3", "sandbox");
  await page.locator("#white").click();
  await expect(world(page)).toHaveAttribute("data-model", "white");
  await expect(page.locator("#angle")).toContainText("3 / 3");
  await page.locator("#sheet").click();
  await expect(page.locator("#paper img")).toBeVisible();
  await expect(page.locator("#sculta")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#seedream").click();
  await expect(page.locator("#paper img")).toHaveAttribute("alt", /即梦/);
  await page.locator("#paper img").click();
  await expect(page.locator("#paper")).toHaveClass(/zoom/);
  await page.keyboard.press("Escape");
  expect(await page.evaluate((k) => localStorage.getItem(k), saveKey)).toBe(saved);
  await page.locator("#return").click();
  await expect(world(page)).toHaveAttribute("data-place", "track");
  await expect(world(page)).toHaveAttribute("data-time", "dusk");
  await page.goto("/campus?gate=east");
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
  await page.locator("#enter").click();
  await expect(world(page)).toHaveAttribute("data-place", "gate");
  await expect(world(page)).toHaveAttribute("data-time", "dusk");
});

test("late model completion cannot switch views, retry and explicit priority reuse cached GLBs", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  let release!: () => void;
  const hold = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/architecture-.*\.glb$/, async (route) => {
    await hold;
    await route.continue();
  });
  await visit(page, "/campus?prefetch=0");
  const waiting = page.waitForRequest(/\/architecture-.*\.glb$/);
  await page.locator("#color").click();
  await waiting;
  await page.locator("#white").click();
  await page.locator("#plan").click();
  release();
  await page.waitForTimeout(720);
  await expect(world(page)).toHaveAttribute("data-model", "white");
  await expect(page.locator("#plan")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#color").click();
  await expect(world(page)).toHaveAttribute("data-model", "sandbox");
  expect(requests.filter((r) => /\/architecture-.*\.glb$/.test(r))).toHaveLength(1);
  expect(requests.some((r) => /\/lakeside-|\.bin$/.test(r))).toBe(false);
  await page.route(/\/lakeside-.*\.glb$/, (route) => route.fulfill({ status: 503 }), { times: 1 });
  await page.locator("#lake").click();
  await expect(page.locator("#retry")).toBeVisible();
  await page.locator("#retry").click();
  await expect(world(page)).toHaveAttribute("data-zones", /north/);
  await expect(page.locator("#retry")).toBeHidden();
});

test("touch pinch, pan, real landmark tap and responsive controls in both orientations", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await visit(page, "/campus?mode=sandbox&prefetch=0", "sandbox");
    const st = await view(page);
    const session = await context.newCDPSession(page);
    const fingers = (radius: number, dx = 0) => [
      { x: 190 - radius + dx, y: 375, id: 1 },
      { x: 190 + radius + dx, y: 375, id: 2 },
    ];
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: fingers(39),
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(78) });
    await expect.poll(async () => (await view(page))[5]).toBeCloseTo(st[5]! / 2, 3);
    const panned = await view(page);
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: fingers(78, 45),
    });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => (await view(page))[0]).not.toBe(panned[0]);
    expect((await view(page))[5]).toBeCloseTo(panned[5]!, 3);
    await expect(page.locator("#detail")).toBeHidden();
    await page.locator("#overview").tap();
    await tag(page, "clock").tap();
    await expect(page.locator("#name")).toHaveText("乐诚堂");
    for (const [width, height] of [
      [320, 568],
      [375, 667],
      [844, 322],
      [568, 320],
      [740, 390],
      [390, 844],
      [768, 1024],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done())),
          ),
      );
      await verifyLayout(page);
    }
    await page.locator("#enter").tap();
    await expect(world(page)).toHaveAttribute("data-mode", "walk");
    await expect(world(page)).toHaveAttribute("data-place", "clock");
  } finally {
    await context.close();
  }
});

test("the two gate lions are selectable on their own bases and retain the chosen side on foot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  for (const [z, yaw, angle, position] of [
    [-43.83, 1.39, "1", "162.45,-43.25,0.00"],
    [-24.17, 1.76, "3", "162.55,-24.79,0.00"],
  ] as const) {
    await visit(
      page,
      `/sky-view?mode=sandbox&prefetch=0&pose=159.25,1.3,${z},${yaw},0.28,5.75`,
      "sandbox",
    );
    await expect(page.locator("#detail")).toBeHidden();
    await expect.poll(async () => (await view(page))[2]).toBeCloseTo(z, 3);
    await world(page).click({ position: { x: 640, y: 360 } });
    await expect(page.locator("#name")).toHaveText("东门石狮");
    await expect(page.locator("#angle")).toContainText(angle + " / 3");
    if (angle === "3") {
      await tag(page, "gate-lions").click();
      await expect(page.locator("#enter")).toHaveAttribute(
        "href",
        /place=gate-lions&angle=3&view=first/,
      );
      await page.reload();
      await expect(page.locator("#angle")).toContainText("3 / 3");
    }
    await page.locator("#enter").click();
    await expect(world(page)).toHaveAttribute("data-position", position);
    await expect(world(page)).toHaveAttribute("data-view", "first");
    await expect(page.locator("#place")).toHaveText("东门石狮");
  }
});

test("forecourt lettering is painted in reading order and the three historic rocks have separate links", async ({
  page,
}) => {
  type Glyph = [string, number, number];
  type Instrumented = Window & { strokes?: Record<string, Glyph[]> };
  await page.addInitScript(() => {
    const strokes: Record<string, Glyph[]> = {};
    (window as Instrumented).strokes = strokes;
    const proto = CanvasRenderingContext2D.prototype;
    const orig = proto.fillText;
    proto.fillText = function (...args: Parameters<typeof orig>) {
      const ink = String(this.fillStyle);
      if (["#c72d2b", "#bc3449", "#393634"].includes(ink) && this.font.includes("Kaiti"))
        (strokes[ink] ??= []).push([args[0], args[1], args[2]]);
      return orig.apply(this, args);
    };
  });
  await visit(page, "/sky-view?mode=sandbox&prefetch=0&place=motto-stone", "sandbox");
  const read = (ink: string) =>
    page.evaluate((key) => (window as Instrumented).strokes?.[key] ?? [], ink);
  expect((await read("#c72d2b")).map(([ch]) => ch).join("")).toBe("堅苦真誠");
  // Each face is painted on first sight. Verify the actual layout of its
  // characters when visiting that stone, including the two vertical columns.
  for (const [alias, id, ink, text] of [
    ["校训题石", "motto-stone", "#c72d2b", "堅苦真誠"],
    ["明德方兴", "history-stone", "#bc3449", "時務雖倒而明德方興"],
    ["止於至善", "virtue-stone", "#393634", "止於至善"],
  ] as const) {
    await page.keyboard.press("/");
    await page.locator("#search").fill(alias);
    await page.locator("#search").press("Enter");
    await expect(world(page)).toHaveAttribute("data-place", id);
    await expect.poll(async () => (await read(ink)).map(([ch]) => ch).join("")).toBe(text);
    const glyphs = await read(ink);
    for (let i = 1; i < glyphs.length; i++) {
      const [, x, y] = glyphs[i]!;
      const [, previousX, previousY] = glyphs[i - 1]!;
      if (id !== "history-stone") {
        expect(x).toBeLessThan(previousX);
        expect(y).toBe(previousY);
      } else if (i === 4) {
        expect(x).toBeLessThan(previousX);
        expect(y).toBeLessThan(previousY);
      } else {
        expect(x).toBe(previousX);
        expect(y).toBeGreaterThan(previousY);
      }
    }
    for (let i = 1; i <= 3; i++) {
      const addr = new URL(await page.locator("#enter").evaluate((e: HTMLAnchorElement) => e.href));
      expect(addr.searchParams.get("place")).toBe(id);
      expect(addr.searchParams.get("view")).toBe("first");
      expect(addr.searchParams.get("angle") ?? "1").toBe(String(i));
      await page.locator("#next").click();
    }
  }
});
