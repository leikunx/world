import { test, expect, type Page } from "@playwright/test";
import { saveKey } from "../src/progress";
const roomKey = "world-xmu-malaysia.v1.room.072";
async function ready(page: Page) {
  await expect(page.locator("body")).toHaveAttribute("data-ready", "yes", { timeout: 32000 });
}
async function enter(page: Page) {
  await page.goto("/sky-view?prefetch=0&mode=whitebox");
  await ready(page);
  await page.getByRole("searchbox", { name: "查找地点或楼号" }).click();
  await page.getByRole("button", { name: "楼层导览", exact: true }).click();
}
const canvas = (page: Page) => page.locator("#inside canvas");
const visit = (page: Page) => page.getByRole("button", { name: "室内漫游", exact: true });
const modal = (page: Page) => page.locator("#inside[data-ready=yes]");
const position = (page: Page) =>
  page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? "null"), roomKey);
const campus = (page: Page) =>
  page.evaluate(
    (key) => [
      localStorage.getItem(key),
      document.body.dataset.panel,
      document.body.dataset.zoom,
      document.body.dataset.turn,
    ],
    saveKey,
  );
async function opening(page: Page, id = "072") {
  await expect(modal(page)).toHaveAttribute("data-room", id, { timeout: 32000 });
  await expect(canvas(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp("#room=" + id + "$"));
}

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));
test("a room code finds the correct classroom and leaves other rooms unloaded", async ({
  page,
}) => {
  await enter(page);
  await visit(page).click();
  const query = page.getByRole("searchbox", { name: "搜索可漫游地点" });
  await query.fill("ｂ１ ３０９");
  const hits = page.locator(".room-results button");
  await expect(hits).toHaveCount(1);
  await expect(hits).toContainText("B1-309");
  await hits.first().click();
  await opening(page, "103");
  const scripts = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((p) => new URL(p.name).pathname),
  );
  expect(scripts.some((p) => p.includes("/classrooms-"))).toBeTruthy();
  expect(scripts.some((p) => /\/(?:commons|upper|study|exhibition|carrels)-/.test(p))).toBeFalsy();
  await page.getByRole("button", { name: "换视角" }).click();
  await expect(page.locator("#inside .inside-note")).toBeVisible();
  await page.getByRole("button", { name: "退出室内漫游" }).click();
  await expect(query).toHaveValue("ｂ１ ３０９");
  await query.fill("B1-302");
  await expect(hits).toHaveCount(1);
  await query.press("Enter");
  await opening(page, "102");
  await expect(page.locator("#inside-title")).toHaveText("B1-302 智慧教室");
  await page.keyboard.press("Escape");
  await expect(query).toBeVisible();
});
test("room catalogue, one scene and its renderer arrive on demand and reuse the browser cache", async ({
  page,
}) => {
  const assets = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map(
          (p) => [new URL(p.name).pathname, (p as PerformanceResourceTiming).transferSize] as const,
        ),
    );
  const loaded = async () => (await assets()).map((i) => i[0]).join(" ");
  await enter(page);
  await expect(visit(page)).toBeVisible();
  expect(await loaded()).toContain("/finder-");
  expect(await loaded()).not.toMatch(/\/(?:visits|carrels|commons|exhibition|walk-[\w-]{8}\.js)-?/);
  await visit(page).click();
  const query = page.getByRole("searchbox", { name: "搜索可漫游地点" });
  await query.fill("不存在的楼层");
  await expect(page.locator(".room-results")).toHaveText(/没有可漫游/);
  expect(await loaded()).toContain("/visits-");
  expect(await loaded()).not.toMatch(/\/(?:carrels|commons|exhibition|walk-[\w-]{8}\.js)-?/);
  await query.fill("静 音 自 习");
  await expect(page.locator(".room-results button")).toHaveCount(1);
  const before = await campus(page);
  await query.press("Enter");
  await opening(page);
  const first = await assets();
  const files = first.filter((i) => /\/(?:carrels|walk)-[\w-]{8}\.js$/.test(i[0]));
  expect(files).toHaveLength(2);
  expect(files.every(([, bytes]) => bytes > 0)).toBe(true);
  expect(await loaded()).not.toMatch(
    /\/(?:commons-|innovation-|exhibition-|screening-|dataset|本机原图|[^/]*(?:\.blend|\.webp\?vt))/,
  );
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(modal(page)).toHaveCount(0);
  expect(await campus(page)).toEqual(before);
  await expect(query).toHaveValue("静 音 自 习");
  await query.fill("０７２");
  await query.press("Enter");
  await opening(page);
  expect((await assets()).filter((i) => files.some((f) => f[0] === i[0]))).toHaveLength(2);
  await page.reload();
  await opening(page);
  const second = (await assets()).filter((i) => files.some((f) => f[0] === i[0]));
  expect(second).toHaveLength(files.length);
  expect(second.every(([, bytes]) => bytes === 0)).toBe(true);
  console.log("Room and renderer transferred bytes", files, second);
  await page.getByRole("button", { name: "退出室内漫游" }).click();
  await expect(page).not.toHaveURL(/#room=/);
  await page.locator("#campus-floors .switch-rooms").click();
  await expect(page.getByRole("searchbox", { name: "搜索室内地点" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#campus-floors")).toHaveCount(0);
});

test("an idle room stops drawing and a hidden tab releases held movement before resuming", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let count = 0;
    const gl = WebGL2RenderingContext.prototype;
    Object.defineProperty(window, "indoorDraws", { get: () => count });
    gl.drawElementsInstanced = new Proxy(gl.drawElementsInstanced, {
      apply(draw, ctx, args) {
        if (ctx.canvas.closest("#inside")) count++;
        return Reflect.apply(draw, ctx, args);
      },
    });
  });
  const draws = () => page.evaluate(() => Reflect.get(window, "indoorDraws") as number);
  await page.goto("/sky-view?prefetch=0#room=072");
  await opening(page);
  await expect.poll(draws).toBeGreaterThan(0);
  async function idle() {
    await expect
      .poll(async () => {
        const start = await draws();
        await new Promise((resolve) => setTimeout(resolve, 440));
        return (await draws()) - start;
      })
      .toBe(0);
  }
  await idle();
  const old = await draws();
  await page.keyboard.down("ArrowRight");
  await expect.poll(draws).toBeGreaterThan(old + 1);
  // Chrome driven by Playwright may keep all its headless pages in the
  // foreground. As in power.e2e, deliver the Page Visibility API event
  // while still allowing frames. No compositor throttling can mask a leak.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  const hidden = await draws();
  await new Promise((resolve) => setTimeout(resolve, 520));
  expect(await draws()).toBe(hidden);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(draws).toBeGreaterThan(hidden);
  await idle();
  await page.keyboard.up("ArrowRight");
  expect((await position(page)).id).toBe("072");
  await page.keyboard.press("Escape");
  await expect(modal(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "进入静音自习室" })).toBeVisible();
});

test.describe("touch and orientation", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
  test("turn, walk by stick, reload and navigate back to the floor plan", async ({ page }) => {
    await enter(page);
    await visit(page).tap();
    const search = page.getByRole("searchbox", { name: "搜索可漫游地点" });
    await search.fill("072");
    await page.getByRole("button", { name: "进入静音自习室" }).tap();
    await opening(page);
    const restart = page.getByRole("button", { name: "回到起点" });
    await restart.tap();
    await expect.poll(() => position(page)).toBeTruthy();
    const start = await position(page);
    expect(start.yaw).toBeLessThan(-0.55);
    expect(start.pitch).toBeLessThan(-0.24);
    const session = await page.context().newCDPSession(page);
    async function swipe(x: number, y: number, dx: number, dy: number) {
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x, y }],
      });
      for (let i = 1; i <= 8; i++)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }],
        });
      await new Promise((resolve) => setTimeout(resolve, 220));
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    const box = (await page.locator(".inside-move").boundingBox())!;
    await swipe(box.x + box.width / 2, box.y + box.height / 2, 0, -30);
    await expect
      .poll(async () => {
        const p = await position(page);
        return Math.hypot(p.x - start.x, p.z - start.z);
      })
      .toBeGreaterThan(0.12);
    await swipe(290, 310, -140, 52);
    await expect
      .poll(async () => Math.abs((await position(page)).yaw - start.yaw))
      .toBeGreaterThan(0.5);
    const there = await position(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(restart).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".inside-move")).toBeInViewport({ ratio: 1 });
    await expect
      .poll(() => canvas(page).evaluate((el: HTMLCanvasElement) => el.width / el.height))
      .toBeCloseTo(844 / 390, 1);
    await page.reload();
    await opening(page);
    expect(await position(page)).toEqual(there);
    await page.getByRole("button", { name: "退出室内漫游" }).tap();
    await expect(search).toBeVisible();
    await page.locator(".switch-rooms").tap();
    await expect(page.getByRole("searchbox", { name: "搜索室内地点" })).toBeVisible();
  });
  test("a missing room provides an exit, and a stale position in furniture is discarded", async ({
    page,
  }) => {
    await page.goto("/sky-view?prefetch=0#room=999");
    await expect(page.getByText("此地点暂未开放室内漫游。")).toBeVisible({ timeout: 32000 });
    await page.getByRole("button", { name: "关闭楼层导览" }).tap();
    await expect(page).not.toHaveURL(/#room=/);
    await page.evaluate(
      (key) =>
        sessionStorage.setItem(
          key,
          JSON.stringify({ id: "072", floor: 0, x: 1.15, z: 0, yaw: 1, pitch: 0 }),
        ),
      roomKey,
    );
    await page.goto("/sky-view?prefetch=0&mode=sandbox#room=072");
    await opening(page);
    await page.keyboard.press("ArrowRight", { delay: 180 });
    await expect.poll(async () => (await position(page)).x).toBeCloseTo(-0.13, 3);
  });
});

test("A3 seats keep the player's aisle position separate from the table camera", async ({
  page,
}) => {
  for (const [id, room] of [
    ["190", "824"],
    ["191", "827"],
  ] as const) {
    await page.goto("/sky-view?prefetch=0#room=" + id);
    await opening(page, id);
    await expect(page.locator("#inside-title")).toContainText(room);
    const saved = () =>
      page.evaluate(
        (key) => JSON.parse(sessionStorage.getItem(key) ?? "null"),
        "world-xmu-malaysia.v1.room." + id,
      );
    const desk = page.getByRole("button", { name: "桌面视角", exact: true });
    const aisle = page.getByRole("button", { name: "返回步行", exact: true });
    await expect(desk).toHaveAttribute("aria-pressed", "false");
    await page.getByRole("button", { name: "回到起点" }).click();
    await expect.poll(saved).toMatchObject({ id });
    const start = await saved();
    await page.keyboard.press("ArrowLeft", { delay: 180 });
    await expect.poll(async () => Math.abs((await saved()).yaw - start.yaw)).toBeGreaterThan(0.04);
    const before = await saved();
    await desk.click();
    await expect(aisle).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ArrowRight", { delay: 200 });
    expect(await saved()).toEqual(before);
    await page.reload();
    await opening(page, id);
    await expect(desk).toHaveAttribute("aria-pressed", "false");
    expect(await saved()).toEqual(before);
    await desk.click();
    await expect(aisle).toBeVisible();
    await page.keyboard.press("KeyA", { delay: 230 });
    await expect(desk).toHaveAttribute("aria-pressed", "false");
    await expect
      .poll(async () => {
        const p = await saved();
        return Math.hypot(p.x - before.x, p.z - before.z);
      })
      .toBeGreaterThan(0.06);
    const moved = await saved();
    expect(Math.hypot(moved.x - before.x, moved.z - before.z)).toBeLessThan(2);
    await page.keyboard.press("Escape");
    await expect(modal(page)).toHaveCount(0);
  }
});

test("find new shared interiors without downloading unrelated room groups", async ({ page }) => {
  await enter(page);
  const panel = await campus(page);
  await visit(page).click();
  const query = page.getByRole("searchbox", { name: "搜索可漫游地点" });
  const files = () =>
    page.evaluate(() =>
      performance.getEntriesByType("resource").map(({ name }) => new URL(name).pathname),
    );
  const flats = async () => (await files()).filter((s) => /\/lingyun-flat-[\w-]+\.js$/.test(s));
  expect(await flats()).toEqual([]);
  for (const id of ["199", "200", "201", "202"]) {
    await query.fill(id);
    const result = page.locator(".room-results button");
    await expect(result).toHaveCount(1);
    await expect(result).toHaveAttribute("data-room", id);
    await result.click();
    await opening(page, id);
    await expect(page.locator("#inside-title")).toContainText("凌云一号楼");
    if (id === "201") {
      await page.getByRole("button", { name: "换视角" }).click();
      await expect(page.locator(".inside-note")).toContainText("2 / 2");
    }
    await page.getByRole("button", { name: "退出室内漫游" }).click();
    await expect(query).toHaveValue(id);
  }
  expect(await flats()).toHaveLength(1);
  expect((await files()).join(" ")).not.toMatch(
    /\/(?:baixin-board|help-desk|activity-deck|dorm-laundry|shops)-/,
  );
  await query.fill("Ｂ１ １０７");
  await page.getByRole("button", { name: /进入学生服务处/ }).click();
  await opening(page, "204");
  await expect(page.locator(".inside-camera, .inside-next")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(query).toHaveValue("Ｂ１ １０７");
  expect(await campus(page)).toEqual(panel);
});

test("same-tab links replace a room, preserve the guide and handle Back", async ({ page }) => {
  const url = "/sky-view?prefetch=0&mode=whitebox";
  await page.goto(url);
  await ready(page);
  const start = await campus(page);
  await page.goto(url + "#room=072");
  await opening(page);
  await page.goto(url + "#room=190");
  await opening(page, "190");
  await page.goBack();
  await opening(page);
  await page.goBack();
  await expect(modal(page)).toHaveCount(0);
  await expect(page.locator(".room-index")).toBeVisible();
  await page
    .locator("#campus-floors")
    .getByRole("button", { name: "楼层导览", exact: true })
    .click();
  await expect(page.locator(".floors-content")).toBeVisible();
  await page.goto(url + "#room=999");
  await expect(page.locator(".room-index [role=status]")).toContainText("暂未开放");
  await page.goto(url + "#room=191");
  await opening(page, "191");
  await expect(canvas(page)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(modal(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("#campus-floors")).toHaveCount(0);
  expect(await campus(page)).toEqual(start);
});

test("a slow scene cannot reopen after a different room link", async ({ page }) => {
  const url = "/sky-view?prefetch=0&mode=whitebox";
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const asset = /\/carrels-[\w-]+\.js$/;
  await page.route(asset, async (route) => {
    await gate;
    await route.continue();
  });
  const request = page.waitForRequest(asset);
  await page.goto(url + "#room=072");
  await request;
  try {
    await page.goto(url + "#room=191");
    await opening(page, "191");
    const downloaded = page.waitForResponse(asset);
    release();
    await (await downloaded).finished();
    await page.keyboard.press("Escape");
    await expect(modal(page)).toHaveCount(0);
    await expect(page.locator(".room-index")).not.toHaveAttribute("aria-busy");
    await page.goto(url + "#room=072");
    await opening(page);
  } finally {
    release();
  }
});
