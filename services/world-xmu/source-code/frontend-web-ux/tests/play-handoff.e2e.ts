import { test, expect, type Page } from "@playwright/test";
import type { Down } from "@libraries/xmu-multiplayer/protocol";
import { stored, seedLanyu } from "./local-progress";

const play = (page: Page) => page.goto("/?prefetch=0");
const active = (page: Page) => page.locator("#onlineOpen.connected");
const paused = (page: Page) => page.getByRole("dialog", { name: "本页已暂停" });
function watch(page: Page) {
  const errors: string[] = [];
  const frames: Down[] = [];
  const joins: number[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("websocket", (ws) => {
    if (new URL(ws.url()).pathname !== "/api/campus/live") return;
    const start = performance.now();
    ws.on("framereceived", ({ payload }) => {
      const message: Down = JSON.parse(String(payload));
      if (message.type === "hello") joins.push(Math.round(performance.now() - start));
      frames.push(message);
    });
  });
  return {
    frames,
    joins,
    errors,
    ids: () => frames.flatMap((m) => (m.type === "hello" ? [m.me.id] : [])),
    counts: () =>
      frames.flatMap((m) => (m.type === "hello" || m.type === "total" ? [m.count] : [])),
    actors: () => frames.flatMap((m) => (m.type === "peers" ? [m.actors.map((a) => a.id)] : [])),
  };
}

test("ordinary foreground logins reuse the seat and read only the most recent saved guest state", async ({
  browser,
  baseURL,
  page,
  context,
}) => {
  test.setTimeout(105000);
  const visitor = await browser.newPage({ baseURL });
  await visitor.addInitScript(() => localStorage.setItem("siming.nickname.v1", "场边同学"));
  const a = watch(page),
    spectator = watch(visitor);
  const uploads: string[] = [];
  const checkGuest = async (p: Page) => {
    p.on("request", (r) => {
      if (/\/api\/(?:save|account|progress)/.test(r.url())) uploads.push(r.method());
    });
    p.on("websocket", (ws) => {
      if (new URL(ws.url()).pathname !== "/api/campus/live") return;
      ws.on("framesent", ({ payload }) => {
        const msg = JSON.parse(String(payload));
        if (
          ("state" in msg && typeof msg.state === "object") ||
          "revision" in msg ||
          "visited" in msg
        )
          uploads.push(msg.type);
      });
    });
  };
  let next: Page | undefined;
  try {
    await seedLanyu(page, 1);
    await play(visitor);
    await expect(active(visitor)).toHaveText("1 在线", { timeout: 25000 });
    await page.bringToFront();
    await checkGuest(page);
    await play(page);
    await expect(active(page)).toHaveText("2 在线", { timeout: 25000 });
    const [id] = a.ids();
    await expect.poll(() => spectator.actors().at(-1)).toEqual([id]);
    await expect(active(visitor)).toHaveText("2 在线");
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    const saved = (await stored(page))!.state;
    await expect
      .poll(() => spectator.frames.some((m) => m.type === "peers" && m.actors[0]?.mode === "car"))
      .toBe(true);
    const start = spectator.frames.length;
    next = await context.newPage();
    const b = watch(next);
    await checkGuest(next);
    await next.bringToFront();
    await play(next);
    await expect(active(next)).toHaveText("2 在线", { timeout: 25000 });
    await expect(paused(page)).toBeVisible();
    await expect(page.locator("#save")).toBeDisabled();
    await expect(next.locator("#save")).toBeEnabled();
    expect(b.ids()).toEqual([id]);
    expect(await next.evaluate(() => window.game.snapshot())).toEqual(saved);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(paused(page)).toBeVisible();
    await next.keyboard.press("e");
    await expect.poll(async () => (await stored(next!))?.state?.driving).toBe(false);
    await next.locator("#chatOpen").click();
    await expect(next.locator(".cc-people")).toContainText("世界 · 发给 1 人");
    await next.getByLabel("聊天内容").fill("在大南门见");
    await next.getByRole("button", { name: "发送", exact: true }).click();
    await expect(visitor.locator("#chatFeed")).toContainText("在大南门见");
    await next.keyboard.press("Escape");
    const walking = (await stored(next))!.state;
    const started = performance.now();
    // Headless Chromium emulates foreground on every page, including after
    // bringToFront. Exercise the same lifecycle events without touching
    // the game, its connection or its storage.
    await page.bringToFront();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(active(page)).toHaveText("2 在线", { timeout: 15000 });
    await expect(paused(page)).toHaveCount(0);
    await expect(paused(next)).toBeVisible();
    expect(a.ids()).toEqual([id, id]);
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(walking);
    await expect(page.locator("#save")).toBeEnabled();
    await expect(next.locator("#save")).toBeDisabled();
    const elapsed = Math.round(performance.now() - started);
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    await next.bringToFront();
    await next.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await expect(active(next)).toHaveText("2 在线", { timeout: 15000 });
    await expect(paused(page)).toBeVisible();
    expect(await next.evaluate(() => window.game.driving)).toBe(true);
    expect(b.ids()).toEqual([id, id]);
    await page.close();
    await expect(active(next)).toHaveText("2 在线");
    const updates = spectator.frames.slice(start);
    expect(
      updates.every((m) => m.type !== "peers" || (m.actors.length === 1 && m.actors[0]?.id === id)),
    ).toBe(true);
    expect(updates.every((m) => m.type !== "total" || m.count === 2)).toBe(true);
    expect(spectator.joins).toHaveLength(1);
    expect(uploads).toEqual([]);
    console.log(
      JSON.stringify({
        elapsed,
        joins: [...a.joins, ...b.joins],
        counts: spectator.counts(),
        occupancy: spectator.actors().map((k) => k.length),
      }),
    );
    await visitor.close();
    await expect(active(next)).toHaveText("1 在线");
    expect([...a.errors, ...b.errors, ...spectator.errors]).toEqual([]);
  } finally {
    await visitor.close();
    await next?.close();
  }
});

for (const fail of [false, true]) {
  test(
    "only the current player can write before a " + (fail ? "failed" : "delayed") + " join",
    async ({ page, context }) => {
      test.setTimeout(60000);
      const next = await context.newPage();
      let release!: () => void;
      const hold = new Promise<void>((done) => (release = done));
      try {
        await play(page);
        await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
        await page.locator("#pause").click();
        await page.locator("#save").click();
        await page.locator("#resume").click();
        const original = await stored(page);
        expect(original!.state!.driving).toBe(false);
        await next.route("**/api/campus/session", async (r) => {
          if (fail) return r.fulfill({ status: 503, headers: { "Retry-After": "8" } });
          await hold;
          await r.continue();
        });
        const request = fail
          ? next.waitForResponse("**/api/campus/session")
          : next.waitForRequest("**/api/campus/session");
        await play(next);
        await request;
        await next.keyboard.press("e");
        // Cover both the drive-triggered write and the hidden-page flush.
        await next.evaluate(async (hide) => {
          const end = performance.now() + 650;
          while (performance.now() < end) await new Promise(requestAnimationFrame);
          if (!hide) return;
          Object.defineProperty(document, "hidden", { value: true, configurable: true });
          document.dispatchEvent(new Event("visibilitychange"));
          Reflect.deleteProperty(document, "hidden");
        }, fail);
        expect(await stored(next)).toEqual(original);
        await expect(page.locator("#save")).toBeEnabled();
        await expect(paused(page)).toHaveCount(0);
        await page.keyboard.press("e");
        await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
        if (!fail) {
          release();
          await expect(active(next)).toHaveText("1 在线", { timeout: 15000 });
          await expect(paused(page)).toBeVisible();
          await expect(next.locator("#save")).toBeEnabled();
          expect(await next.evaluate(() => window.game.driving)).toBe(true);
        }
      } finally {
        release();
        await next.close();
      }
    },
  );
}

test("if a new tab cannot load the social module, only the original page can save", async ({
  page,
  context,
}) => {
  test.setTimeout(70000);
  await play(page);
  await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(false);
  const original = await stored(page);
  const viewer = await context.newPage();
  let unhold!: () => void;
  const block = new Promise<void>((resolve) => (unhold = resolve));
  let denied = 0;
  const joins: string[] = [];
  viewer.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/campus/session") joins.push("session");
  });
  try {
    await viewer.route(/\/pages\/home\/campus-life\.ts(?:\?|$)/, async (route) => {
      denied++;
      await block;
      await route.abort("failed");
    });
    await play(viewer);
    await expect(viewer.locator("#hud")).toBeVisible({ timeout: 25000 });
    await expect.poll(() => denied).toBe(1);
    await expect(viewer.locator("#save")).toBeDisabled();
    await viewer.keyboard.press("e");
    await expect(viewer.locator("#vehicle")).toBeVisible();
    expect(await stored(page)).toEqual(original);
    unhold();
    await expect(viewer.locator("#saveStatus")).toContainText("暂不覆盖本机进度");
    await expect(viewer.locator("#save")).toBeDisabled();
    await expect(viewer.locator("#importSave")).toBeDisabled();
    await viewer.keyboard.press("e");
    await expect(viewer.locator("#vehicle")).toBeHidden();
    await viewer.keyboard.press("e");
    await expect(viewer.locator("#vehicle")).toBeVisible();
    await viewer.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    expect(joins).toEqual([]);
    expect(await stored(page)).toEqual(original);
    await expect(active(page)).toHaveText("1 在线");
    await expect(page.locator("#save")).toBeEnabled();
    await expect(paused(page)).toHaveCount(0);
    await viewer.close();
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    expect((await stored(page))!.revision).toBeGreaterThan(original!.revision);
  } finally {
    unhold();
    if (!viewer.isClosed()) await viewer.close();
  }
});

test("a hidden handshake keeps one real seat and a queued close cannot lock both pages", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  test.setTimeout(95000);
  const visitor = await browser.newPage({ baseURL });
  const other = await context.newPage();
  const spectator = watch(visitor);
  const visible = async (page: Page, show: boolean) => {
    if (show) await page.bringToFront();
    await page.evaluate((hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, !show);
  };
  let releaseClose: (() => void) | undefined, releaseHello: (() => void) | undefined;
  const closes: number[] = [];
  let releaseOldView: (() => void) | undefined;
  // Use the real server, delaying only delivery of an older acknowledgment,
  // an incoming hello and the close that belongs to the first connection.
  let first = true;
  await page.routeWebSocket("**/api/campus/live*", (client) => {
    const upstream = client.connectToServer();
    if (!first) return;
    first = false;
    upstream.onMessage((frame) => {
      if (JSON.parse(String(frame)).type === "foreground")
        releaseOldView = () => client.send(frame);
      else client.send(frame);
    });
    upstream.onClose((code, reason) => {
      if (code === 4002) releaseClose = () => void client.close({ code, reason });
      else void client.close({ code, reason });
    });
  });
  await other.routeWebSocket("**/api/campus/live*", (client) => {
    const upstream = client.connectToServer();
    upstream.onMessage((frame) => {
      if (JSON.parse(String(frame)).type === "hello") releaseHello = () => client.send(frame);
      else client.send(frame);
    });
    client.onClose((code, reason) => {
      closes.push(code ?? 0);
      void upstream.close({ code, reason });
    });
  });
  try {
    await play(visitor);
    await expect(active(visitor)).toHaveText("1 在线", { timeout: 25000 });
    await play(page);
    await expect(active(page)).toHaveText("2 在线", { timeout: 25000 });
    await expect.poll(() => spectator.actors().at(-1)?.length).toBe(1);
    const [id] = spectator.actors().at(-1)!;
    const start = spectator.frames.length;
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    await visible(page, false);
    await visible(page, true);
    await expect.poll(() => !!releaseOldView).toBe(true);
    await visible(page, false);
    await play(other);
    await expect.poll(() => !!releaseHello && !!releaseClose, { timeout: 20000 }).toBe(true);
    await visible(other, false);
    releaseHello!();
    // The observer receives a membership update within one second if a
    // premature client close has actually removed this player.
    await expect(other.locator("#save")).toBeDisabled();
    await page.waitForTimeout(1250);
    expect(closes).toEqual([]);
    await expect(active(visitor)).toHaveText("2 在线");
    await visible(page, true);
    // The old acknowledgment must not cancel the newer return. Hold the
    // actual close beyond the former time-based recovery window.
    releaseOldView!();
    await page.waitForTimeout(2100);
    releaseClose!();
    await expect(paused(other)).toBeVisible();
    await expect(active(page)).toHaveText("2 在线");
    await expect(paused(page)).toHaveCount(0);
    await expect(page.locator("#save")).toBeEnabled();
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(false);
    for (const frame of spectator.frames.slice(start)) {
      if (frame.type === "total") expect(frame.count).toBe(2);
      if (frame.type === "peers") expect(frame.actors.map((a) => a.id)).toEqual([id]);
    }
    await other.close();
    await expect(active(visitor)).toHaveText("2 在线");
    await page.close();
    await expect(active(visitor)).toHaveText("1 在线");
    expect(spectator.errors).toEqual([]);
  } finally {
    if (!other.isClosed()) await other.close();
    await visitor.close();
  }
});

test("a refused or pending login cannot gain write access via solo or reload", async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  await play(page);
  await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
  const before = await stored(page);
  const b = await context.newPage();
  let attempts = 0;
  let resolve!: () => void;
  const held = new Promise<void>((finish) => (resolve = finish));
  await b.route("**/api/campus/session", async (route) => {
    if (++attempts === 2) await held;
    await route.fulfill({ status: 503, headers: { "Retry-After": "15" } });
  });
  const connection = watch(b);
  try {
    for (const failure of ["refused", "pending"]) {
      const contacted =
        failure === "refused"
          ? b.waitForResponse("**/api/campus/session")
          : b.waitForRequest("**/api/campus/session");
      if (failure === "refused") await play(b);
      else await b.reload();
      await contacted;
      await expect(b.locator("#save")).toBeDisabled();
      await b.locator("#onlineOpen").click();
      await b.getByRole("button", { name: "切换单人", exact: true }).click();
      await b.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
      await expect(b.locator("#onlineOpen")).toHaveText("单人");
      await expect(b.locator("#save")).toBeDisabled();
      await expect(b.locator("#saveStatus")).toContainText("临时单人");
      if (failure === "pending") resolve();
      await b.keyboard.press("e");
      await expect(b.locator("#vehicle")).toBeHidden();
      await b.evaluate(() => window.dispatchEvent(new Event("pagehide")));
      expect(await stored(b)).toEqual(before);
      expect(connection.ids()).toEqual([]);
      await expect(active(page)).toHaveText("1 在线");
      await expect(page.locator("#save")).toBeEnabled();
    }
    expect(attempts).toBe(2);
    await b.close();
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(false);
    expect((await stored(page))!.revision).toBeGreaterThan(before!.revision);
  } finally {
    resolve();
    if (!b.isClosed()) await b.close();
  }
});

test("an admitted player can choose solo, save, reload and rejoin with the same identity", async ({
  page,
}) => {
  test.setTimeout(76000);
  const connections = watch(page);
  await play(page);
  await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
  const id = connections.ids()[0];
  const choose = async (name: string) => {
    await page.locator("#onlineOpen").click();
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("button", { name: "关闭厦园同行", exact: true }).click();
  };
  await choose("切换单人");
  await expect(page.locator("#save")).toBeEnabled();
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
  const saved = await stored(page);
  await page.reload();
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 25000 });
  await expect(page.locator("#save")).toBeEnabled();
  expect(await stored(page)).toEqual(saved);
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(false);
  await choose("加入联机");
  await expect(active(page)).toHaveText("1 在线");
  expect(connections.ids()).toEqual([id, id]);
  await page.keyboard.press("e");
  await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
});

test("after a long disconnection only returning to play can reclaim a seat", async ({
  page,
  context,
}) => {
  test.setTimeout(72000);
  const next = await context.newPage();
  const first = watch(page);
  const second = watch(next);
  try {
    await play(page);
    await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
    const [id] = first.ids();
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
    // A tab that lost the original socket will not receive its 4002 close.
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: false, configurable: true });
      window.dispatchEvent(new Event("offline"));
    });
    await expect(active(page)).toHaveCount(0);
    await play(next);
    await expect(active(next)).toHaveText("1 在线", { timeout: 25000 });
    await next.keyboard.press("e");
    await expect.poll(async () => (await stored(next))?.state?.driving).toBe(false);
    await page.evaluate(() => {
      Reflect.deleteProperty(navigator, "onLine");
      window.dispatchEvent(new Event("online"));
    });
    await expect(paused(page)).toBeVisible({ timeout: 12000 });
    await expect(active(next)).toHaveText("1 在线");
    expect(first.ids()).toEqual([id]);
    const latest = (await stored(next))!;
    // Two visible windows may not receive visibilitychange or a focus event.
    await page.mouse.click(30, 30);
    await expect(active(page)).toHaveText("1 在线", { timeout: 12000 });
    await expect(paused(next)).toBeVisible();
    await expect(page.locator("#save")).toBeEnabled();
    expect(await page.evaluate(() => window.game.snapshot())).toEqual(latest.state);
    expect(first.ids()).toEqual([id, id]);
    expect(second.ids()).toEqual([id]);
    await next.keyboard.press("ArrowUp");
    await expect(active(next)).toHaveText("1 在线", { timeout: 12000 });
    await expect(paused(page)).toBeVisible();
    await expect(next.locator("#save")).toBeEnabled();
    expect([...first.errors, ...second.errors]).toEqual([]);
  } finally {
    await next.close();
  }
});

test("simultaneous first visits agree on one identity and leave one playable tab", async ({
  page,
  context,
}) => {
  test.setTimeout(65000);
  const other = await context.newPage();
  const a = watch(page),
    b = watch(other);
  try {
    await Promise.all([play(page), play(other)]);
    await expect.poll(() => a.ids().length + b.ids().length, { timeout: 30000 }).toBe(2);
    expect(a.ids()).toEqual(b.ids());
    expect(new Set([...a.counts(), ...b.counts()])).toEqual(new Set([1]));
    await expect
      .poll(async () => (await paused(page).count()) + (await paused(other).count()))
      .toBe(1);
    const playing = (await paused(page).count()) ? other : page;
    await expect(active(playing)).toHaveText("1 在线");
    await expect(playing.locator("#save")).toBeEnabled();
    expect([...a.errors, ...b.errors]).toEqual([]);
  } finally {
    await other.close();
  }
});

test("an album does not displace a player, and a failed start leaves the first tab in control", async ({
  page,
  context,
}) => {
  test.setTimeout(70000);
  await play(page);
  await expect(active(page)).toHaveText("1 在线", { timeout: 25000 });
  const viewer = await context.newPage();
  try {
    await viewer.goto("/?story=graduation");
    await expect(viewer.locator("#album[open]")).toBeVisible({ timeout: 25000 });
    await expect(viewer.locator("#onlineOpen")).toBeAttached();
    await expect(active(page)).toHaveText("1 在线");
    await expect(paused(page)).toHaveCount(0);
    await viewer.route("**/api/campus/session", (route) =>
      route.fulfill({ status: 503, headers: { "Retry-After": "8" } }),
    );
    const failed = viewer.waitForResponse("**/api/campus/session");
    await viewer.locator("#album").getByLabel("返回漫游", { exact: true }).click();
    expect((await failed).status()).toBe(503);
    await expect(active(page)).toHaveText("1 在线");
    await expect(paused(page)).toHaveCount(0);
    await page.keyboard.press("e");
    await expect.poll(async () => (await stored(page))?.state?.driving).toBe(true);
  } finally {
    await viewer.close();
  }
});

test.describe("compact phone social controls", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 640, height: 360 } });
  test("the count itself stays visible in short and narrow windows", async ({ page }) => {
    await play(page);
    const button = active(page);
    await expect(button).toHaveText("1 在线", { timeout: 25000 });
    for (const [width, height] of [
      [640, 361],
      [640, 360],
      [568, 320],
      [320, 320],
      [320, 568],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(button.locator(":scope > span")).toBeVisible();
      expect(await button.innerText()).toContain("1");
      const fits = await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const text = el.querySelector("span")!.getBoundingClientRect();
        const chat = document.querySelector("#chatOpen")!.getBoundingClientRect();
        return (
          text.left >= r.left &&
          text.right <= r.right &&
          r.right <= chat.left &&
          r.width >= 36 &&
          el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        );
      });
      expect(fits, width + "x" + height).toBe(true);
    }
    await page.setViewportSize({ width: 568, height: 320 });
    await button.tap();
    await expect(page.locator(".cp-total")).toHaveText("1 人在线");
  });
});
