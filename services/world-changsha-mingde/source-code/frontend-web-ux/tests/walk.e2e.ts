import { test, expect, type Page } from "@playwright/test";
const ids = ["clock", "library", "lake", "walk", "garden", "track", "gym", "arts", "sizhen"];
const saveKey = "world-changsha-mingde.walk.v1";

async function ready(page: Page, url = "/") {
  await page.goto(url);
  await expect(page.locator("#boot")).toHaveCount(0, { timeout: 14000 });
  await expect(page.locator("#world")).toHaveAttribute("data-mode", /bird|walk|flight/);
}
async function front(page: Page) {
  return page.locator("#world").evaluate((el) => el.dataset.position!.split(",").map(Number)[0]!);
}
async function go(page: Page, id: string) {
  await page.locator("#map").click();
  await page.locator('.stations [data-id="' + id + '"]').click();
  await page.locator("#jump").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", id);
}
test("enter through the real gate, restore a local save, run and interrupt the guided walk", async ({
  page,
}) => {
  const traffic: string[] = [];
  page.on("request", (r) => traffic.push(r.url()));
  await ready(page, "/?prefetch=0");
  const world = page.locator("#world");
  await expect(page.locator("#place")).toHaveText("东门");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await expect.poll(() => front(page), { timeout: 9000 }).toBeLessThan(152);
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await expect(page.locator("#progress")).toHaveText("1/10");
  const x = await front(page);
  await page.keyboard.press("l");
  await expect(world).toHaveAttribute("data-time", "dusk");
  await page.goto("about:blank");
  await ready(page, "/?prefetch=0");
  expect(Math.abs((await front(page)) - x)).toBeLessThan(1);
  await expect(world).toHaveAttribute("data-time", "dusk");
  await page.keyboard.press("g");
  await expect(world).toHaveAttribute("data-mode", "guided");
  await expect.poll(() => front(page)).toBeLessThan(x - 1);
  await page.keyboard.press("s");
  await expect(world).toHaveAttribute("data-mode", "walk");
  expect(traffic.filter((u) => u.includes("/api/save"))).toEqual([]);
  const saved = await page.evaluate((k) => localStorage.getItem(k), saveKey);
  expect(JSON.parse(saved!).visited).toContain("gate");
});
test("the map, all ten landmarks, flight, landing and photo download work together", async ({
  page,
}) => {
  test.setTimeout(60000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page, "/?prefetch=0");
  for (const id of ids) await go(page, id);
  await page.locator("#flight").click();
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "flight");
  await page.keyboard.down("e");
  await page.waitForTimeout(410);
  await page.keyboard.up("e");
  await expect
    .poll(() => page.locator("#world").evaluate((el) => Number(el.dataset.position!.split(",")[2])))
    .toBeGreaterThan(12);
  await page.locator("#flight").click();
  await expect(page.locator("#world")).toHaveAttribute("data-mode", "walk");
  await page.locator("#photo").click();
  const download = page.waitForEvent("download");
  await page.locator("#download").click();
  expect((await download).suggestedFilename()).toContain("明德中学");
  await page.locator("#resume").click();
  await page.locator("#help").click();
  await page.locator("#home").click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
  expect(errors).toEqual([]);
});
test("both aerial views use real WebGL canvases and the colored labels land in the walk", async ({
  page,
}) => {
  await ready(page, "/?view=bird");
  const world = page.locator("#world");
  await expect(world).toHaveAttribute("data-mode", "bird");
  await page.keyboard.press("p");
  await expect(page.locator("#dialog small")).toContainText("校园鸟瞰");
  await expect(page.locator("#download")).toHaveAttribute("download", "明德中学-校园鸟瞰.jpg");
  await page.locator("#resume").click();
  await page.locator("#labels").click();
  await expect(page.locator("#markers button:visible")).toHaveCount(0);
  await page.locator("#labels").click();
  const before = await page.locator("#markers button").first().boundingBox();
  await page.mouse.move(610, 415);
  await page.mouse.down();
  await page.mouse.move(695, 424, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => (await page.locator("#markers button").first().boundingBox())?.x)
    .not.toBe(before?.x);
  await page.locator("#markers button").filter({ hasText: "东门" }).click();
  await expect(world).toHaveAttribute("data-mode", "walk");
  await page.locator("#bird").click();
  await page.locator(".aerial a").click();
  await expect(page).toHaveURL(/white.html/);
  await expect(page.locator("#status")).toHaveCount(0);
  const white = page.locator("canvas");
  await expect(white).toBeVisible();
  await expect(page.locator(".tag")).toHaveCount(6);
  await page.locator("#top").click();
  await expect(page.locator("#top")).toHaveClass("on");
  await page.locator("#labels").click();
  await expect(page.locator(".tag:visible")).toHaveCount(0);
  await page.locator("#home").click();
  await expect(page.locator("#home")).toHaveClass("on");
  await page.getByRole("link", { name: /进入漫游/ }).click();
  await expect(page.locator("#world")).toHaveAttribute("data-place", "gate");
});
test("touch navigation and compact landscape layout", async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  try {
    await ready(page, "/?prefetch=0");
    const session = await ctx.newCDPSession(page);
    const box = (await page.locator("#stick").boundingBox())!;
    const x = box.x + box.width * 0.5,
      y = box.y + box.height * 0.5;
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y - 42 }],
    });
    await expect.poll(() => front(page), { timeout: 7000 }).toBeLessThan(165);
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.locator("#flight").tap();
    await expect(page.locator("#elevation")).toBeVisible();
    await page.locator("#bird").tap();
    await expect(page.locator("#elevation")).toBeHidden();
    await expect(page.locator("#back")).toHaveAccessibleName("返回飞行");
    await page.locator("#back").tap();
    await expect(page.locator("#world")).toHaveAttribute("data-mode", "flight");
    await page.locator("#map").tap();
    await page.locator('.stations [data-id="library"]').tap();
    await page.locator("#study").tap();
    await expect(page.locator(".sheet img")).toBeVisible();
    await page.locator("#jump").tap();
    await expect(page.locator("#place")).toHaveText("图书馆");
    await page.setViewportSize({ width: 844, height: 328 });
    await page.locator("#bird").tap();
    await expect(page.locator("#back")).toBeVisible();
    await page.locator("#back").tap();
    await page.locator("#help").tap();
    await expect(page.locator("#home")).toBeInViewport({ ratio: 1 });
    await page.locator("#home").tap();
    await expect(page.locator("#place")).toHaveText("东门");
  } finally {
    await ctx.close();
  }
});
