import { expect, test, type Page } from "@playwright/test";
import type { Down, Paddle } from "@libraries/xmu-multiplayer/protocol";

const craft = (p: Page, id: Paddle | "jet") => p.locator('[data-craft="' + id + '"]');
const water = (p: Page) => p.locator("#waterGear");
async function openWater(p: Page) {
  await water(p).click();
  await expect(craft(p, "kayak")).toBeVisible();
}
async function choose(p: Page, id: Paddle | "jet") {
  await craft(p, id).click();
  await expect(p.locator("#campusPanel")).toBeHidden();
}
async function begin(p: Page) {
  await p.goto("/?prefetch=0");
  await expect(p.locator("#onlineOpen.connected")).toBeVisible({ timeout: 25000 });
  await p.locator("#passportOpen").click();
  await p.locator(".cp-water-link").click();
  await expect(craft(p, "jet")).toHaveAttribute("aria-pressed", "true");
  await expect(craft(p, "sup")).toBeDisabled();
  await expect(craft(p, "kayak")).toBeDisabled();
  await p.getByRole("button", { name: "传送并打卡", exact: true }).click();
  await expect(p.locator("#stampNow")).toContainText("已打卡 · 水上运动中心", { timeout: 20000 });
  await expect(p.locator("#world")).toHaveAttribute("data-watersports", "ready");
}
async function launch(p: Page, id: Paddle) {
  await p.keyboard.down("w");
  try {
    await expect(p.locator("#world")).toHaveAttribute("data-watercraft", id);
    await p.waitForFunction(() => window.game.boating && window.game.speed > 1.85);
  } finally {
    await p.keyboard.up("w");
  }
  await p.waitForFunction(() => window.game.speed === 0);
}
function transfers(page: Page) {
  const requests: string[] = [];
  page.on("request", (r) => {
    const file = new URL(r.url()).pathname.split("/").at(-1)!;
    if (/^(kayak|sup)\.glb$/.test(file)) requests.push(file);
  });
  return requests;
}
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

test("打卡解锁，载具请求失败可重试，切换、存档、读档和上岸", async ({ page }, info) => {
  test.setTimeout(90000);
  const fetched = transfers(page);
  await begin(page);
  expect(fetched).toEqual([]);
  await openWater(page);
  await expect(craft(page, "kayak")).toBeEnabled();
  await page.route("**/assets/kayak.glb", (route) =>
    route.fulfill({ status: 503, body: "unavailable" }),
  );
  await craft(page, "kayak").click();
  await expect(page.locator("#campusPanel output")).toContainText("请重试");
  await expect(craft(page, "jet")).toHaveAttribute("aria-pressed", "true");
  await page.unroute("**/assets/kayak.glb");
  fetched.length = 0;
  await choose(page, "kayak");
  await launch(page, "kayak");
  const canvas = page.locator("#world");
  await expect(canvas).toHaveAttribute("data-pose", "Kayak");
  await expect(page.locator("#help")).toContainText("划桨");
  expect(fetched).toEqual(["kayak.glb"]);
  await page.screenshot({ path: info.outputPath("kayak.jpg") });
  await openWater(page);
  await choose(page, "sup");
  await expect(canvas).toHaveAttribute("data-pose", "SUP");
  expect(fetched).toEqual(["kayak.glb", "sup.glb"]);
  await page.keyboard.press("v");
  await expect(page.locator("#perspective")).toContainText("第三人称");
  await page.screenshot({ path: info.outputPath("standing-eye.jpg") });
  await page.keyboard.press("v");
  await page.locator("#pause").click();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("已保存");
  fetched.length = 0;
  await page.reload();
  await expect(canvas).toHaveAttribute("data-watercraft", "sup", { timeout: 20000 });
  await expect(water(page)).toBeVisible();
  expect(fetched).toEqual(["sup.glb"]);
  await openWater(page);
  await choose(page, "jet");
  await expect(canvas).toHaveAttribute("data-pose", "Surf");
  await openWater(page);
  await choose(page, "sup");
  await expect(canvas).toHaveAttribute("data-watercraft", "sup");
  expect(fetched).toEqual(["sup.glb"]);
  await page.keyboard.down("s");
  try {
    await expect(canvas).toHaveAttribute("data-travel", "walk");
  } finally {
    await page.keyboard.up("s");
  }
  await expect(canvas).toHaveAttribute("data-watercraft", "off");
  await expect(canvas).toHaveAttribute("data-pose", "Idle");
});

test("较慢的载具下载不会覆盖后来选择的皮划艇", async ({ page }, info) => {
  test.setTimeout(65000);
  await begin(page);
  await openWater(page);
  const hold = Promise.withResolvers<void>();
  await page.route("**/assets/sup.glb", async (route) => {
    await hold.promise;
    await route.continue();
  });
  const pending = page.waitForRequest("**/assets/sup.glb");
  const finished = page.waitForResponse("**/assets/sup.glb");
  try {
    await craft(page, "sup").click();
    await pending;
    await expect(craft(page, "sup")).toHaveAttribute("aria-busy", "true");
    await choose(page, "kayak");
    await launch(page, "kayak");
    await page.keyboard.press("v");
    await expect(page.locator("#perspective")).toContainText("第三人称");
    await page.screenshot({ path: info.outputPath("seated-eye.jpg") });
    await page.keyboard.press("v");
    await openWater(page);
  } finally {
    hold.resolve();
  }
  expect((await finished).ok()).toBe(true);
  await expect(page.locator("#world")).toHaveAttribute("data-watercraft", "kayak");
  await expect(craft(page, "kayak")).toHaveAttribute("aria-pressed", "true");
  await choose(page, "sup");
  await expect(page.locator("#world")).toHaveAttribute("data-watercraft", "sup");
});

test("两位玩家在浮台重连，静止换乘也更新同伴模型", async ({ page, browser, baseURL }, info) => {
  test.setTimeout(100000);
  const guest = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  });
  let peer = "";
  guest.on("websocket", (socket) => {
    if (new URL(socket.url()).pathname !== "/api/campus/live") return;
    socket.on("framereceived", ({ payload }) => {
      const msg = JSON.parse(String(payload)) as Down;
      if (msg.type === "peers") {
        const actor = msg.actors[0];
        peer = actor?.paddle ?? actor?.mode ?? "";
      }
    });
  });
  const observed = transfers(guest);
  try {
    await begin(page);
    await guest.goto("/?scene=water-centre&angle=3&prefetch=0");
    await expect(guest.locator("#sceneName")).toHaveText("沿浮台出发", { timeout: 20000 });
    await guest.locator("#visitSite").tap();
    await expect(guest.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
    await expect(water(guest)).toBeVisible();
    await expect.poll(() => peer).toBe("foot");
    await openWater(page);
    await choose(page, "kayak");
    await launch(page, "kayak");
    await expect.poll(() => peer).toBe("kayak");
    await expect.poll(() => observed).toContain("kayak.glb");
    await openWater(page);
    await choose(page, "sup");
    await expect.poll(() => peer).toBe("sup");
    await expect.poll(() => observed).toContain("sup.glb");
    await guest.screenshot({ path: info.outputPath("watch-sup.jpg") });
    await guest.reload();
    await expect(guest.locator("#sceneName")).toHaveText("沿浮台出发", { timeout: 20000 });
    await guest.locator("#visitSite").tap();
    await expect(guest.locator(".friend-tag")).toBeVisible({ timeout: 20000 });
    await openWater(page);
    await choose(page, "jet");
    await expect.poll(() => peer).toBe("boat");
    expect(await guest.pageErrors()).toEqual([]);
  } finally {
    await guest.close();
  }
});

test.describe("手机摇杆", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("触控划行、横屏换乘，再转回竖屏", async ({ page }, info) => {
    test.setTimeout(65000);
    await begin(page);
    await water(page).tap();
    await craft(page, "kayak").tap();
    await expect(page.locator("#campusPanel")).toBeHidden();
    const stick = (await page.locator("#stick").boundingBox())!;
    const hand = { id: 1, x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
    const session = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: (typeof hand)[]) =>
      session.send("Input.dispatchTouchEvent", { type, touchPoints });
    const canvas = page.locator("#world");
    const start = await page.evaluate(() => ({ ...window.game.player }));
    await send("touchStart", [hand]);
    try {
      await send("touchMove", [{ ...hand, y: hand.y - 45 }]);
      await expect(canvas).toHaveAttribute("data-watercraft", "kayak");
      await page.waitForFunction(
        ({ x, z }) => Math.hypot(x - window.game.player.x, z - window.game.player.z) > 6,
        start,
      );
      await send("touchMove", [{ ...hand, y: hand.y - 29, x: hand.x + 36 }]);
      await page.waitForFunction((yaw) => Math.abs(window.game.player.yaw - yaw) > 0.35, start.yaw);
    } finally {
      await send("touchEnd", []);
    }
    await page.waitForFunction(() => window.game.speed === 0);
    await page.setViewportSize({ width: 874, height: 292 });
    await water(page).tap();
    for (const id of ["jet", "kayak", "sup"] as const)
      await expect(craft(page, id)).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath("picker.jpg") });
    await craft(page, "sup").tap();
    await expect(canvas).toHaveAttribute("data-pose", "SUP");
    await page.screenshot({ path: info.outputPath("sup-landscape.jpg") });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(water(page)).toBeInViewport({ ratio: 1 });
    await expect(canvas).toHaveAttribute("data-watercraft", "sup");
    await page.screenshot({ path: info.outputPath("sup-portrait.jpg") });
  });
});
