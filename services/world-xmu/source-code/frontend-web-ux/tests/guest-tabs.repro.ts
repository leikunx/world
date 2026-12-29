import { expect, test, type Page } from "@playwright/test";
import type { Down } from "@libraries/xmu-multiplayer/protocol";
import { guestWindow } from "./native-guest";

function observe(page: Page) {
  let hellos = 0;
  let joined = false;
  let role: string | undefined;
  const totals: number[] = [],
    actors: boolean[] = [];
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("websocket", (socket) => {
    if (new URL(socket.url()).pathname !== "/api/campus/live") return;
    socket.on("framereceived", ({ payload }) => {
      const message: Down = JSON.parse(String(payload));
      if (message.type === "hello") hellos++;
      if (message.type === "hello" || message.type === "total") {
        if (message.count === 2) joined = true;
        if (joined) totals.push(message.count);
      }
      if (message.type === "peers" && joined) {
        role ??= message.actors[0]?.id;
        actors.push(message.actors.length === 1 && message.actors[0]?.id === role);
      }
    });
  });
  return {
    ready: () => totals.at(-1) === 2 && actors.at(-1) === true,
    check: () => {
      expect.soft(hellos, "observer connection changed").toBe(1);
      expect
        .soft(
          totals.every((count) => count === 2),
          "observer totals " + JSON.stringify(totals),
        )
        .toBe(true);
      expect
        .soft(actors.every(Boolean), "observer lost the original actor or saw an extra one")
        .toBe(true);
      expect.soft(errors).toEqual([]);
    },
  };
}

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
test("native tab changes keep the same guest present and the final tab playing", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(170000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1") throw Error("Local test only");
  const observer = observe(page);
  await page.goto("/?prefetch=0");
  await expect(page.locator("#onlineOpen.connected")).toHaveText("1 在线", { timeout: 30000 });
  const { a, b, dispose } = await guestWindow(browser, baseURL);
  try {
    await a.start();
    await a.play();
    await expect.poll(observer.ready, { timeout: 12000 }).toBe(true);
    const first = await a.drive();
    await b.start();
    const entered = await b.play();
    expect(entered.restored && first.bytes === entered.bytes, "B loaded a different save").toBe(
      true,
    );
    await expect
      .poll(async () => (await a.read()).visible)
      .toMatchObject({ hidden: true, paused: true, writable: false });
    const second = await b.drive();
    await a.activate();
    const back = await a.play();
    expect(
      back.restored && back.bytes === second.bytes,
      "A failed to resume the last saved progress",
    ).toBe(true);
    await expect
      .poll(async () => (await b.read()).visible)
      .toMatchObject({ hidden: true, paused: true, writable: false });

    // Keep the observer running through every switch and after the last focus
    // event. A successful hello can precede a late close on that same tab.
    for (const [gap, turns] of [
      [400, 2],
      [250, 4],
      [150, 4],
      [100, 8],
      [50, 8],
      [0, 8],
      [0, 8],
      [100, 2],
      [150, 2],
      [250, 2],
      [400, 2],
    ] as const) {
      await test.step(turns + " switches, " + gap + " ms hold", async () => {
        const before = (await a.read()).visible.changes.length;
        const started = Date.now();
        for (let i = 0; i < turns; i++) {
          if (i && gap) await sleep(gap);
          const here = i % 2 ? a : b;
          await here.activate();
          await expect
            .poll(
              async () => {
                const { visible } = await here.read();
                return !visible.hidden && visible.focused;
              },
              { timeout: 2500, intervals: [5, 10, 20] },
            )
            .toBe(true);
        }
        const elapsed = Date.now() - started;
        await sleep(1600);
        const last = await a.read(),
          inactive = await b.read();
        console.log({
          gap,
          turns,
          elapsed,
          active: last.visible.online,
          paused: last.visible.paused,
          revision: last.revision,
        });
        observer.check();
        expect
          .soft(last.visible.changes.slice(before))
          .toEqual(Array.from({ length: turns }, (_, i) => i % 2 === 0));
        expect
          .soft(
            last.restored && last.bytes === second.bytes && inactive.bytes === second.bytes,
            "unexpected save while switching",
          )
          .toBe(true);
        await expect
          .poll(async () => (await a.read()).visible, { timeout: 10000 })
          .toMatchObject({
            hidden: false,
            focused: true,
            online: true,
            paused: false,
            writable: true,
          });
        await expect
          .poll(async () => (await b.read()).visible)
          .toMatchObject({ hidden: true, focused: false, writable: false, paused: true });
        await expect.poll(observer.ready).toBe(true);
      });
    }
    const next = await a.drive();
    expect(next.revision).toBeGreaterThan(second.revision);
    observer.check();
  } finally {
    await dispose();
  }
});

test("returning before the original close arrives must not strand both tabs", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(100000);
  if (!baseURL || new URL(baseURL).hostname !== "127.0.0.1") throw Error("Local test only");
  const observer = observe(page);
  await page.goto("/?prefetch=0");
  await expect(page.locator("#onlineOpen.connected")).toHaveText("1 在线", { timeout: 30000 });
  const { a, b, dispose } = await guestWindow(browser, baseURL);
  try {
    await a.start("close");
    await a.play();
    await expect.poll(observer.ready, { timeout: 12000 }).toBe(true);
    const save = await a.drive();
    await b.start("hello");
    await expect
      .poll(async () => (await a.waiting()) && (await b.waiting()), { timeout: 30000 })
      .toBe(true);
    expect((await a.read()).visible.hidden).toBe(true);
    expect((await b.read()).visible).toMatchObject({
      hidden: false,
      focused: true,
      writable: false,
    });
    await a.activate();
    await expect
      .poll(async () => (await a.read()).visible)
      .toMatchObject({ hidden: false, focused: true });
    await expect.poll(async () => (await b.read()).visible.hidden).toBe(true);
    await b.deliver();
    // A prior implementation only recovered closes in the first 1500 ms.
    // Keep A in the foreground with no user gesture before checking recovery.
    await sleep(2100);
    expect((await b.read()).visible).toMatchObject({
      hidden: true,
      writable: false,
      online: false,
    });
    await a.deliver();
    await sleep(1500);
    observer.check();
    await expect
      .poll(
        async () => {
          const front = await a.read(),
            background = await b.read();
          return {
            front: front.visible,
            background: background.visible,
            preserved:
              front.restored && front.bytes === save.bytes && background.bytes === save.bytes,
          };
        },
        { timeout: 10000 },
      )
      .toMatchObject({
        front: { hidden: false, focused: true, writable: true, online: true, paused: false },
        background: { hidden: true, writable: false, online: false },
        preserved: true,
      });
    const next = await a.drive();
    expect(next.revision).toBeGreaterThan(save.revision);
    observer.check();
  } finally {
    await dispose();
  }
});
