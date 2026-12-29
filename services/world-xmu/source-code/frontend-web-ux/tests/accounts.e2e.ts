import { test, expect, type Page } from "@playwright/test";
import { stored } from "./local-progress";
import type { Account } from "../../backend-service/accounts";
import { loginKey } from "../src/pages/home/account-state";

const action = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const credentials = () => ({
  username: "鹭岛" + crypto.randomUUID().slice(0, 8),
  password: crypto.randomUUID(),
});
async function menu(page: Page) {
  await page.locator("#mapButton").click();
  await expect(page.locator("#menu")).toBeVisible();
  await page.locator("#accountOpen").click();
  await expect(page.locator("#accountPanel")).toBeVisible();
}
async function ready(page: Page) {
  await expect(page.locator("#welcome")).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator("#accountOpen")).toBeEnabled();
}
async function account(page: Page): Promise<Account> {
  const result = await page.request.get("/api/account");
  expect(result.ok()).toBe(true);
  return result.json();
}
async function signIn(page: Page, details: ReturnType<typeof credentials>, first = false) {
  const panel = page.locator("#accountPanel");
  if (first) await panel.locator(".ac-switch").click();
  await panel.getByLabel("账号", { exact: true }).fill(details.username);
  await panel.getByLabel("密码", { exact: true }).fill(details.password);
  if (first) await panel.getByLabel("确认密码", { exact: true }).fill(details.password);
  await Promise.all([
    page.waitForEvent("framenavigated", { predicate: (frame) => frame === page.mainFrame() }),
    action(page, first ? "注册并保存当前进度" : "登录并继续").click(),
  ]);
  await ready(page);
  await expect(page.locator("#saveStatus")).toContainText(/云端|同步/);
}
async function leave(page: Page) {
  await Promise.all([
    page.waitForEvent("framenavigated", { predicate: (frame) => frame === page.mainFrame() }),
    action(page, "退出登录，回到游客模式").click(),
  ]);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), loginKey)).toBeNull();
}
async function publicId(page: Page) {
  await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
  return page.evaluate((key) => {
    const context = localStorage.getItem(key);
    return JSON.parse(localStorage.getItem("siming.campus.v1" + (context ? "." + context : ""))!).me
      .id;
  }, loginKey);
}
async function guest(page: Page) {
  await page.goto("/?prefetch=0");
  await ready(page);
  return publicId(page);
}
test.describe("触屏账号键盘", () => {
  test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });
  test("点输入框后才打开键盘，横竖屏按可视高度滚动", async ({ page }) => {
    test.setTimeout(90000);
    await guest(page);
    await menu(page);
    const panel = page.locator("#accountPanel");
    const username = panel.getByLabel("账号", { exact: true });
    await expect(username).not.toBeFocused();
    await action(page, "没有账号？注册新账号").tap();
    await expect(username).not.toBeFocused();
    const field = panel.getByLabel("确认密码", { exact: true });
    await field.tap();
    await expect(field).toBeFocused();
    const keyboard = async (top: number, height: number) => {
      await page.evaluate(
        ({ top, height }) => {
          const view = window.visualViewport!;
          Object.defineProperties(view, {
            offsetTop: { configurable: true, value: top },
            height: { configurable: true, value: height },
          });
          view.dispatchEvent(new Event("resize"));
          view.dispatchEvent(new Event("scroll"));
        },
        { top, height },
      );
    };
    const inside = (element: typeof panel) =>
      element.evaluate((el) => {
        const view = window.visualViewport!,
          b = el.getBoundingClientRect();
        const onTop = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return (
          b.top >= view.offsetTop &&
          b.bottom <= view.offsetTop + view.height &&
          b.left >= 0 &&
          b.right <= innerWidth &&
          !!onTop &&
          el.contains(onTop)
        );
      });
    await keyboard(83, 314);
    await expect.poll(() => inside(field)).toBe(true);
    await page.setViewportSize({ width: 844, height: 280 });
    await keyboard(61, 96);
    await expect.poll(() => inside(field)).toBe(true);
    await username.focus();
    await expect.poll(() => inside(username)).toBe(true);
    await keyboard(0, 280);
    await page.setViewportSize({ width: 390, height: 664 });
    await keyboard(0, 664);
    await action(page, "已有账号？返回登录").tap();
    await expect(username).not.toBeFocused();
    await action(page, "关闭账号面板").tap();
    await expect(panel).toHaveCount(0);
    await page.locator("#accountOpen").tap();
    await expect(username).not.toBeFocused();
    expect(await page.pageErrors()).toEqual([]);
  });
});
async function holdAdmission(page: Page) {
  const admission = Promise.withResolvers<void>();
  const waiting = page.waitForRequest("**/api/account/play");
  await page.route(
    "**/api/account/play",
    async (route) => {
      await admission.promise;
      await route.continue();
    },
    { times: 1 },
  );
  return { waiting, admission };
}
for (const [scene, district, prompt] of [
  ["apartment-market", "market", "点一份手抓饼"],
  ["dingaozai", "cats", "按下护猫爪印"],
] as const) {
  test(
    "街头续玩 · 异机恢复位置和朝向，只在本次保留互动 · " + prompt,
    async ({ page, browser, baseURL }) => {
      test.setTimeout(120000);
      const details = credentials();
      await guest(page);
      await menu(page);
      await signIn(page, details, true);
      const { waiting, admission } = await holdAdmission(page);
      const enterStreet = async () => {
        await page.goto("/?scene=" + scene + "&angle=2&prefetch=0");
        await action(page, "在此步行").click({ timeout: 45000 });
        await expect(page.locator("#streetAction")).toContainText(prompt, { timeout: 30000 });
        const { player, view } = await page.evaluate(() => window.game.snapshot());

        await page.keyboard.press("e");
        if (district === "market") {
          await action(page, "加个蛋").click();
          await expect(page.locator("#streetMeal h2")).toHaveText("手抓饼 · 加个蛋");
        } else {
          await expect(page.locator("#streetAction")).toContainText("本次 1");
        }
        await waiting;
        await expect(page.locator("#save")).toBeDisabled();
        return { player, view, driving: false };
      };
      const saved = await enterStreet().finally(() => admission.resolve());
      await expect
        .poll(async () => (await account(page)).state, { timeout: 15000 })
        .toMatchObject(saved);
      const phone = await browser.newPage({
        baseURL,
        hasTouch: true,
        isMobile: true,
        viewport: { width: 390, height: 844 },
        storageState: { cookies: [], origins: [] },
      });
      try {
        await phone.goto("/?prefetch=0");
        await phone.locator("#welcomeLogin").tap();
        await signIn(phone, details);
        await expect(phone.locator("#world")).toHaveAttribute("data-street", district, {
          timeout: 30000,
        });
        const hint = phone.locator("#streetAction");
        await expect(hint).toContainText(prompt);
        expect(await phone.evaluate(() => window.game.snapshot())).toMatchObject(saved);
        expect(await stored(phone)).toBeNull();
        await expect(phone.locator("#streetMeal")).toHaveCount(0);
        await expect(hint).not.toContainText("本次");
        await hint.tap();
        if (district === "market") {
          await action(phone, "加脆饼").tap();
          await expect(phone.locator("#streetMeal h2")).toHaveText("手抓饼 · 加脆饼");
          await expect(page.locator("#streetMeal h2")).toHaveText("手抓饼 · 加个蛋");
        } else {
          await expect(hint).toContainText("本次 1");
          await hint.tap();
          await expect(hint).toContainText("本次 2");
          await expect(page.locator("#streetAction")).toContainText("本次 1");
        }
        expect(await phone.pageErrors()).toEqual([]);
        expect(await page.pageErrors()).toEqual([]);
      } finally {
        await phone.close();
      }
    },
  );
}

test("游客在电脑注册，另一台手机直接登录续玩，两台设备各自的游客身份与进度完整保留", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(120000);
  const credentialsA = credentials();
  const phone = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    storageState: { cookies: [], origins: [] },
  });
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/account")) calls.push(req.method());
  });
  try {
    const anonymousId = await guest(page);
    await page.locator("#stampNow").click();
    await expect(page.locator("#stampNow")).toContainText("已打卡");
    await page.locator("#changeCar").click();
    await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
    await expect.poll(async () => (await stored(page))?.state?.carModel).toBe("electric");
    const before = await stored(page);
    expect(calls).toEqual([]);
    await menu(page);
    await page.locator("#accountPanel").screenshot({ path: info.outputPath("guest-panel.png") });
    await signIn(page, credentialsA, true);
    const member = await publicId(page);
    expect(member).not.toBe(anonymousId);
    const initial = await account(page);
    expect(initial.state.carModel).toBe("electric");
    expect(initial.passport.marks.length).toBeGreaterThan(0);
    expect(initial.nickname).toBe("厦园同学");
    expect(await page.evaluate(() => document.cookie)).not.toContain("siming_member");
    await page.locator("#enter").click();
    await expect(page.locator("#world")).toHaveAttribute("data-travel", "car");
    await expect.poll(async () => (await account(page)).state.driving).toBe(true);
    await menu(page);
    await leave(page);
    await ready(page);
    expect(await publicId(page)).toBe(anonymousId);
    expect((await stored(page))?.state).toEqual(before?.state);
    await expect(page.locator("#world")).not.toHaveAttribute("data-travel", "car");
    await phone.goto("/?prefetch=0");
    await phone.locator("#welcomeLogin").tap();
    await expect(phone.locator("#accountPanel")).toBeVisible();
    await phone.screenshot({ path: info.outputPath("phone-login.png") });
    await signIn(phone, credentialsA);
    expect(await publicId(phone)).toBe(member);
    await expect(phone.locator("#world")).toHaveAttribute("data-car-model", "electric");
    await expect(phone.locator("#world")).toHaveAttribute("data-travel", "car");
    await expect(phone.locator("#stampNow")).toContainText("已打卡");
    expect(await stored(phone)).toBeNull();
    await phone.locator("#enter").tap();
    await expect.poll(async () => (await account(phone)).state.driving).toBe(false);
    await menu(phone);
    await expect(phone.locator("#acTitle")).toHaveText("我的账号");
    await expect(action(phone, "退出登录，回到游客模式")).toBeInViewport();
    await phone.screenshot({ path: info.outputPath("phone-account.png") });
    await leave(phone);
    await expect(phone.locator("#nickname")).toBeEditable();
    expect(await stored(phone)).toBeNull();
    expect((await phone.request.get("/api/account")).status()).toBe(401);
    expect(await page.pageErrors()).toEqual([]);
    expect(await phone.pageErrors()).toEqual([]);
  } finally {
    await phone.close();
  }
});

const currentPlayer = (page: Page) => page.locator("#onlineOpen.connected");
const stopped = (page: Page) => page.getByRole("dialog", { name: "本页已暂停" });
async function returnTo(page: Page) {
  // In headless Chromium all contexts can retain focus. Use the actual
  // keyboard path, without dispatching synthetic storage or socket events.
  await page.bringToFront();
  await page.keyboard.press("ArrowLeft");
  await expect(currentPlayer(page)).toHaveText("1 在线", { timeout: 22000 });
  await expect(stopped(page)).toHaveCount(0);
  await expect(page.locator("#save")).toBeEnabled();
}

test("账号在同浏览器或异地进入，只用最近一次云端进度，切回后可写，离线操作恢复后同步", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(145000);
  const details = credentials();
  const other = await browser.newPage({ baseURL });
  let second: Page | undefined;
  try {
    await guest(page);
    await menu(page);
    await signIn(page, details, true);
    const id = await publicId(page);
    await page.locator("#changeCar").click();
    await expect.poll(async () => (await account(page)).state.carModel).toBe("electric");
    await guest(other);
    await menu(other);
    await signIn(other, details);
    await expect(stopped(page)).toBeVisible();
    await expect(page.locator("#save")).toBeDisabled();
    expect(await publicId(other)).toBe(id);
    await expect(other.locator("#world")).toHaveAttribute("data-car-model", "electric");
    await other.context().setOffline(true);
    try {
      await other.locator("#enter").click();
      await expect(other.locator("#saveStatus")).toContainText("暂存在本机");
      expect((await account(page)).state.driving).toBe(false);
    } finally {
      await other.context().setOffline(false);
    }
    await expect.poll(async () => (await account(page)).state.driving).toBe(true);
    await expect(currentPlayer(other)).toHaveText("1 在线");
    const car = await account(page);
    await returnTo(page);
    await expect(stopped(other)).toBeVisible();
    await expect(page.locator("#vehicle")).toBeVisible();
    expect((await account(page)).revision).toBe(car.revision);
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(car.state);
    await page.keyboard.press("e");
    await expect.poll(async () => (await account(page)).state.driving).toBe(false);
    const before = await account(page);
    second = await page.context().newPage();
    await second.goto("/?prefetch=0");
    await ready(second);
    await expect(stopped(page)).toBeVisible();
    expect(await publicId(second)).toBe(id);
    expect(await second.evaluate(() => window.game.snapshot())).toEqual(before.state);
    await second.locator("#changeCar").click();
    await expect.poll(async () => (await account(page)).state.carModel).toBe("gt3");
    const after = await account(page);
    await returnTo(page);
    await expect(stopped(second)).toBeVisible();
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(after.state);
    await second.close();
    await page.locator("#enter").click();
    await expect.poll(async () => (await account(page)).state.driving).toBe(true);
    await returnTo(other);
    await expect(stopped(page)).toBeVisible();
    expect(await other.evaluate(() => window.game.carModel)).toBe("gt3");
    expect(await other.evaluate(() => window.game.driving)).toBe(true);
    expect(await page.pageErrors()).toEqual([]);
    expect(await other.pageErrors()).toEqual([]);
  } finally {
    if (second && !second.isClosed()) await second.close();
    await other.close();
  }
});

test("旧页正在保存时新页也能立即进入，晚到的请求不能修改同版本云存档", async ({
  page,
  context,
}) => {
  test.setTimeout(105000);
  const details = credentials();
  await guest(page);
  await menu(page);
  await signIn(page, details, true);
  await expect(currentPlayer(page)).toHaveText("1 在线");
  const prior = await account(page);
  const next = await context.newPage();
  let unlock!: () => void;
  const hold = new Promise<void>((resolve) => (unlock = resolve));
  try {
    await page.route(
      "**/api/account/save",
      async (route) => {
        await hold;
        await route.continue();
      },
      { times: 1 },
    );
    const incoming = page.waitForRequest("**/api/account/save");
    await page.locator("#changeCar").click();
    await incoming;
    await next.goto("/?prefetch=0");
    await ready(next);
    await expect(stopped(page)).toBeVisible();
    await expect(currentPlayer(next)).toHaveText("1 在线");
    expect(await next.evaluate(() => window.game.carModel)).toBe(prior.state.carModel);
    expect((await account(next)).revision).toBe(prior.revision);
    const done = page.waitForResponse("**/api/account/save");
    unlock();
    expect((await done).status()).toBe(409);
    expect((await account(next)).state).toEqual(prior.state);
    await next.keyboard.press("e");
    await expect.poll(async () => (await account(next)).state.driving).toBe(true);
    await returnTo(page);
    expect(await page.evaluate(() => window.game.driving)).toBe(true);
    expect(await page.evaluate(() => window.game.carModel)).toBe(prior.state.carModel);
  } finally {
    unlock();
    await next.close();
  }
});

test("云存档只由新地标等关键操作触发，连续移动不轮询，切后台只补变化", async ({ page }) => {
  test.setTimeout(125000);
  const details = credentials();
  await guest(page);
  await menu(page);
  await signIn(page, details, true);
  await expect(currentPlayer(page)).toHaveText("1 在线");
  const saved = await account(page);
  const posts: { driving: boolean; sites: number; revision: number }[] = [];
  let reads = 0;
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path === "/api/account" && r.method() === "GET") reads++;
    if (path !== "/api/account/save") return;
    const body = r.postDataJSON();
    posts.push({
      driving: body.state.driving,
      sites: body.state.visited.length,
      revision: body.revision,
    });
  });
  // Input, rendering and the network remain real. Hold the camera in motion
  // across multiple former three-second save intervals, without new sites.
  const moveCamera = async (ms: number, offset = 0) => {
    await page.evaluate(
      async ({ duration, offset }) => {
        const initial = window.game.view;
        const end = performance.now() + duration;
        while (performance.now() < end) {
          window.game.view = initial + 0.1 * Math.sin((end - performance.now()) / 500);
          await new Promise(requestAnimationFrame);
        }
        window.game.view = initial + offset;
      },
      { duration: ms, offset },
    );
  };
  await moveCamera(7100);
  expect(posts).toEqual([]);
  expect(reads).toBe(0);
  expect((await account(page)).revision).toBe(saved.revision);
  // Drive through the gate with the real input path used by persistence.e2e.
  // Save the change of transport first so the next discovery stands alone.
  await page.keyboard.press("e");
  await expect.poll(async () => (await account(page)).state.driving).toBe(true);
  expect(posts).toHaveLength(1);
  expect(posts[0]?.sites).toBe(0);
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(() => window.game.visited.has(0), undefined, { timeout: 18000 });
  } finally {
    await page.keyboard.up("w");
  }
  await expect.poll(() => posts.length).toBe(2);
  await expect.poll(async () => (await account(page)).state.visited).toContain(0);
  await moveCamera(6800, 0.2);
  expect(posts).toHaveLength(2);
  // Sending identical lifecycle notifications must not create revisions.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("pagehide"));
  });
  await expect.poll(async () => (await account(page)).revision).toBe(saved.revision + 3);
  expect(posts).toHaveLength(3);
  console.log(JSON.stringify({ cameraSeconds: 13.9, idleCloudReads: reads, checkpoints: posts }));
});

test("短时间换车和上车只写一次，重复同步不写，恢复后的新进度清除同页离线副本", async ({ page }) => {
  test.setTimeout(95000);
  await guest(page);
  await menu(page);
  await signIn(page, credentials(), true);
  await expect(currentPlayer(page)).toHaveText("1 在线");
  const before = await account(page);
  const changes: { driving: boolean; model: string }[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname !== "/api/account/save") return;
    const data = request.postDataJSON();
    changes.push({ driving: data.state.driving, model: data.state.carModel });
  });
  // Trigger the second action as soon as the first is visible, before
  // waiting on the test runner or any network round trip.
  await page.evaluate(() => {
    const world = document.getElementById("world")!;
    const observer = new MutationObserver(() => {
      if (world.dataset.carModel !== "electric") return;
      observer.disconnect();
      document.getElementById("enter")!.click();
    });
    observer.observe(world, { attributes: true, attributeFilter: ["data-car-model"] });
    document.getElementById("changeCar")!.click();
  });
  await expect.poll(async () => (await account(page)).state.driving).toBe(true);
  expect(changes).toEqual([{ driving: true, model: "electric" }]);
  const together = await account(page);
  expect(together.revision).toBe(before.revision + 1);
  await menu(page);
  for (let i = 0; i < 2; i++) {
    const checked = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/account" && r.request().method() === "GET",
    );
    await action(page, "同步当前进度").click();
    await checked;
    await expect(page.locator("#accountPanel .ac-detail")).toContainText("已同步到云端");
  }
  expect(changes).toHaveLength(1);
  await action(page, "关闭账号面板").click();
  await page.locator("#resume").click();
  await page.route("**/api/account/save", (route) => route.abort("internetdisconnected"), {
    times: 1,
  });
  await page.keyboard.press("e");
  await expect(page.locator("#saveStatus")).toContainText("暂存在本机");
  const pending = () =>
    page.evaluate(
      (scope) => localStorage.getItem("world-xmu:pending:" + scope) !== null,
      before.scope,
    );
  expect(await pending()).toBe(true);
  expect((await account(page)).revision).toBe(together.revision);
  await page.locator("#changeCar").click();
  await expect.poll(async () => (await account(page)).revision).toBe(together.revision + 1);
  await expect.poll(pending).toBe(false);
  expect((await account(page)).state.driving).toBe(false);
  expect(changes).toHaveLength(3);
  expect(await page.pageErrors()).toEqual([]);
});

test("切回读取云端后，手动同步不生成新版本，退出后慢页面不能恢复旧登录", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const details = credentials();
  const device = await browser.newContext({ baseURL });
  const other = await device.newPage();
  try {
    await guest(page);
    await menu(page);
    await signIn(page, details, true);
    await guest(other);
    await menu(other);
    await signIn(other, details);
    await expect(stopped(page)).toBeVisible();
    await returnTo(page);
    await page.locator("#changeCar").click();
    await expect.poll(async () => (await account(page)).state.carModel).toBe("electric");
    const latest = await account(page);
    await returnTo(other);
    await expect(other.locator("#world")).toHaveAttribute("data-car-model", "electric");
    await menu(other);
    await action(other, "同步当前进度").click();
    await expect(other.locator("#accountPanel .ac-detail")).toContainText("已同步到云端");
    expect((await account(other)).revision).toBe(latest.revision);
    await action(other, "关闭账号面板").click();
    await other.locator("#resume").click();
    // Delay the read in one tab while another signs out of the same browser.
    const delayed = await other.context().newPage();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let resolveRead!: () => void;
    const reading = new Promise<void>((resolve) => (resolveRead = resolve));
    await delayed.route(
      "**/api/account",
      async (route) => {
        const response = await route.fetch();
        resolveRead();
        await gate;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await delayed.goto("/?prefetch=0", { waitUntil: "commit" });
    await reading;
    try {
      await menu(other);
      await leave(other);
    } finally {
      release();
    }
    await ready(delayed);
    expect(await delayed.evaluate((key) => localStorage.getItem(key), loginKey)).toBeNull();
    await expect(delayed.locator("#accountOpen")).toContainText("登录 / 注册");
    expect((await account(page)).state.carModel).toBe("electric");
  } finally {
    await device.close();
  }
});

test("未同步的本机副本不自动覆盖云端，确认后恢复，湖上试玩不写账号，登录到期后重新登录可继续", async ({
  page,
}) => {
  test.setTimeout(120000);
  const details = credentials();
  await guest(page);
  await menu(page);
  await signIn(page, details, true);
  const initial = await account(page);
  const pendingKey = "world-xmu:pending:" + initial.scope;
  await page.route("**/api/account/save", (route) => route.abort("internetdisconnected"));
  await page.locator("#changeCar").click();
  await expect(page.locator("#saveStatus")).toContainText("暂存在本机");
  expect((await account(page)).revision).toBe(initial.revision);
  expect(await page.evaluate((key) => !!localStorage.getItem(key), pendingKey)).toBe(true);
  await page.reload();
  await page.unroute("**/api/account/save");
  await ready(page);
  expect((await account(page)).revision).toBe(initial.revision);
  expect(await page.evaluate(() => window.game.carModel)).toBe(initial.state.carModel);
  await menu(page);
  await action(page, "恢复本机未同步进度").click();
  await Promise.all([
    page.waitForEvent("framenavigated", { predicate: (f) => f === page.mainFrame() }),
    action(page, "确认恢复本机进度").click(),
  ]);
  await ready(page);
  await expect.poll(async () => (await account(page)).state.carModel).toBe("electric");
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), pendingKey)).toBeNull();
  const saved = await account(page);
  await page.goto("/?flight=furong&prefetch=0");
  await expect(page.locator("#welcome")).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator("#accountOpen")).toBeHidden();
  await page.keyboard.down("w");
  await page.waitForTimeout(250);
  await page.keyboard.up("w");
  await page.locator("#mapButton").click();
  await page.locator("#save").click();
  await expect(page.locator("#saveStatus")).toContainText("此标签页");
  expect((await account(page)).revision).toBe(saved.revision);
  await page.context().clearCookies({ name: "siming_member" });
  await page.goto("/?prefetch=0");
  await ready(page);
  await expect(page.locator("#accountOpen")).toContainText("登录 / 注册");
  expect(await page.evaluate((key) => localStorage.getItem(key), loginKey)).toBeNull();
  await menu(page);
  await signIn(page, details);
  await expect(page.locator("#world")).toHaveAttribute("data-car-model", "electric");
  expect((await account(page)).scope).toBe(saved.scope);
  expect(await page.pageErrors()).toEqual([]);
});

test("音乐厅换座后在手机续玩，回到入座前的四楼过道和步行视角", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const details = credentials();
  await guest(page);
  await menu(page);
  await signIn(page, details, true);
  // Delay initial save admission until after seating. The front page may
  // finish loading the tour and accept input before the handshake ends.
  const { waiting, admission } = await holdAdmission(page);
  const enterHall = async () => {
    await page.goto("/?college=art&angle=34&prefetch=0");
    await expect(page.locator("#visitSite")).toBeVisible({ timeout: 45000 });
    await page.locator("#visitSite").click();
    await expect(page.locator("#sit")).toBeVisible({ timeout: 15000 });
    if (!(await page.evaluate(() => window.game.roomView))) await page.keyboard.press("v");
    await expect.poll(() => page.evaluate(() => window.game.roomView)).toBe(true);
    const aisle = await page.evaluate(() => window.game.snapshot());
    expect(aisle.walkLevel).toBe(4);
    await page.keyboard.press("e");
    await page.locator("#pickSeat").click();
    await page.selectOption("#seatRow", { label: "左区 1 排" });
    await page.locator('[aria-label="左区 1 排 3 座"]').click();
    await expect(page.locator("#chairName")).toHaveText("左区 1 排 3 座");
    await waiting;
    await expect(page.locator("#save")).toBeDisabled();
    return { player: aisle.player, walkLevel: 4, roomView: true, driving: false };
  };
  const saved = await enterHall().finally(() => admission.resolve());
  await expect
    .poll(async () => (await account(page)).state, { timeout: 15000 })
    .toMatchObject(saved);
  const phone = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    storageState: { cookies: [], origins: [] },
  });
  try {
    await phone.goto("/?prefetch=0");
    await phone.locator("#welcomeLogin").tap();
    await signIn(phone, details);
    await expect(phone.locator("#sit")).toBeVisible({ timeout: 30000 });
    expect(await phone.evaluate(() => window.game.snapshot())).toMatchObject(saved);
    expect(await phone.evaluate(() => window.game.seated)).toBe(false);
    expect(await stored(phone)).toBeNull();
    await phone.locator("#sit").tap();
    await expect(phone.locator("#recital")).toBeVisible();
    await expect(page.locator("#chairName")).toHaveText("左区 1 排 3 座");
    expect(await phone.pageErrors()).toEqual([]);
    expect(await page.pageErrors()).toEqual([]);
  } finally {
    await phone.close();
  }
});

test("注册后更换水上载具随护照保存，异机切回摩托艇不会恢复旧偏好", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120000);
  const details = credentials();
  await guest(page);
  await menu(page);
  await signIn(page, details, true);
  await publicId(page);
  await page.locator("#passportOpen").click();
  await page.locator(".cp-water-link").click();
  await expect(page.locator('[data-craft="sup"]')).toBeDisabled();
  await action(page, "传送并打卡").click();
  await expect(page.locator("#stampNow")).toContainText("已打卡 · 水上运动中心", {
    timeout: 20000,
  });
  await page.locator("#waterGear").click();
  await page.locator('[data-craft="sup"]').click();
  await expect(page.locator("#campusPanel")).toBeHidden();
  await expect
    .poll(async () => (await account(page)).passport.paddle, { timeout: 15000 })
    .toBe("sup");
  const other = await browser.newPage({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    await other.goto("/?prefetch=0");
    await other.locator("#welcomeLogin").click();
    await signIn(other, details);
    await publicId(other);
    await other.locator("#waterGear").click();
    await expect(other.locator('[data-craft="sup"]')).toHaveAttribute("aria-pressed", "true");
    await other.locator('[data-craft="jet"]').click();
    await expect(other.locator("#campusPanel")).toBeHidden();
    await expect
      .poll(async () => (await account(other)).passport.paddle, { timeout: 15000 })
      .toBeUndefined();
    await expect(stopped(page)).toBeVisible();
    await returnTo(page);
    await page.locator("#waterGear").click();
    await expect(page.locator('[data-craft="jet"]')).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('[data-craft="sup"]')).toBeEnabled();
    expect(await stored(other)).toBeNull();
    expect(await page.pageErrors()).toEqual([]);
    expect(await other.pageErrors()).toEqual([]);
  } finally {
    await other.close();
  }
});
