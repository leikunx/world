import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { dongyuanCourt, dongyuanPoint } from "../src/pages/home/dongyuan-court";
import { Game, type Point } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";

const viewport = { width: 1280, height: 780 };
const court = (page: Page) => page.getByRole("region", { name: "东苑网球场" });
const action = (page: Page, id: string) => court(page).locator(`[data-tennis="${id}"]`);
const status = (page: Page) => court(page).getByRole("status");
const timing = (page: Page) => court(page).getByRole("progressbar", { name: "接球时机" });
const score = (page: Page) => court(page).locator(".dongyuan-tennis-score");
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);

async function startAt(page: Page, foot: Point, facing: Point, nickname = "球场验收") {
  const yaw = bearing(foot, facing);
  await seedSave(page, {
    ...new Game().snapshot(),
    player: { ...foot, yaw },
    view: yaw,
    pitch: 0.12,
  });
  await page.addInitScript((nickname) => {
    if (localStorage.getItem("siming.nickname.v1") === null)
      localStorage.setItem("siming.nickname.v1", nickname);
    localStorage.setItem("siming.campus.v1", JSON.stringify({ enabled: false }));
  }, nickname);
  await page.goto("/?prefetch=0&quality=balanced");
  await expect(page.locator("#world")).toHaveAttribute("data-buildings", "ready", {
    timeout: 45000,
  });
  await expect(page.locator("#onlineOpen")).toHaveText("单人");
  await expect(action(page, "practice")).toBeVisible({ timeout: 12000 });
  const loaded = await player(page);
  expect(distance(loaded, foot)).toBeLessThan(0.5);
  expect(loaded.ground).toBe(true);
  return loaded;
}

function player(page: Page) {
  return page.evaluate(() => {
    const game = window.game;
    return {
      ...game.player,
      view: game.view,
      pitch: game.pitch,
      height: game.height,
      ground: game.walkingOnGround,
      relocations: game.relocations,
    };
  });
}

function progress(page: Page) {
  return page.evaluate(() => {
    const { car, character, outfit, visited, experiences } = window.game.snapshot();
    const passport = localStorage.getItem("siming.passport.v1");
    return { car, character, outfit, visited, experiences, passport };
  });
}

async function turn(page: Page, yaw: number, pitch?: number) {
  const before = await player(page);
  const delta = yaw - before.view;
  const dx = -Math.round(Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.0075);
  const dy = pitch === undefined ? 0 : Math.round((pitch - before.pitch) / 0.005);
  if (Math.hypot(dx, dy) < 4) return;
  const x = viewport.width / 2;
  const y = viewport.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  try {
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
  } finally {
    await page.mouse.up();
  }
}

async function walkTo(page: Page, point: Point) {
  await turn(page, bearing(await player(page), point));
  await page.keyboard.down("w");
  try {
    await page.waitForFunction(
      ({ x, z }) => Math.hypot(window.game.player.x - x, window.game.player.z - z) < 0.42,
      point,
      { timeout: 12000 },
    );
  } finally {
    await page.keyboard.up("w");
  }
  await page.waitForFunction(() => window.game.speed === 0);
  expect(distance(await player(page), point)).toBeLessThan(0.65);
}

// The window is shorter than the default polling interval after a slow assertion.
async function returnWhenReady(page: Page) {
  await page.waitForFunction(
    () => {
      const swing = document.querySelector<HTMLButtonElement>('[data-tennis="strike"]');
      return swing && !swing.disabled && swing.classList.contains("sweet");
    },
    undefined,
    { timeout: 9000 },
  );
  await page.keyboard.press("q");
}

function shot(page: Page, info: TestInfo, name: string) {
  return page.screenshot({ path: info.outputPath(name + ".png"), scale: "css" });
}

async function ringPixels(page: Page, point: Point, y: number) {
  const projected = await page.waitForFunction(
    ({ point, y }) => {
      const camera = window.walkCamera;
      const position = camera.position.clone().set(point.x, y, point.z).project(camera);
      const x = Math.round(((position.x + 1) * innerWidth) / 2);
      const centerY = Math.round(((1 - position.y) * innerHeight) / 2);
      if (
        Math.abs(position.z) < 1 &&
        x >= 66 &&
        x <= innerWidth - 66 &&
        centerY >= 38 &&
        centerY <= innerHeight - 38
      ) {
        return { x: x - 66, y: centerY - 38, width: 132, height: 76 };
      }
    },
    { point, y },
    { timeout: 5000 },
  );
  const clip = (await projected.jsonValue())!;
  await projected.dispose();
  const image = await page.screenshot({ clip, scale: "css" });
  return page.evaluate(async (encoded) => {
    const bytes = Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    bitmap.close();
    let yellow = 0;
    for (let i = 0; i < data.length; i += 4) {
      const red = data[i]!,
        green = data[i + 1]!,
        blue = data[i + 2]!;
      if (red > 150 && green > 115 && red - blue > 45 && green - blue > 25) yellow++;
    }
    return yellow;
  }, image.toString("base64"));
}

function network(page: Page) {
  const calls: {
    method: string;
    query: string;
    body: Record<string, unknown>;
    headers: Promise<Record<string, string>>;
  }[] = [];
  const unrelated: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/tennis") {
      calls.push({
        method: request.method(),
        query: url.search,
        body: request.postDataJSON(),
        headers: request.allHeaders(),
      });
    }
    if (/^\/api\/(?:save|campus)(?:\/|$)/.test(url.pathname)) unrelated.push(url.pathname);
  });
  page.on("websocket", (socket) => {
    if (new URL(socket.url()).pathname === "/api/campus/live") unrelated.push("campus-live");
  });
  return { calls, unrelated };
}

type Transport = ReturnType<typeof network>;
const messages = (traffic: Transport, action: string) =>
  traffic.calls.filter((call) => call.body.action === action).map((call) => call.body);

async function privateRequests(traffic: Transport) {
  const fields = {
    join: ["action", "consent", "position", "token"],
    poll: ["action", "since", "token"],
    stroke: ["action", "id", "stroke", "token"],
    leave: ["action", "token"],
  };
  for (const { method, body, query, headers } of traffic.calls) {
    expect(method).toBe("POST");
    expect(query).toBe("");
    expect(Object.keys(body).sort()).toEqual(fields[body.action as keyof typeof fields]);
    expect(body.token).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i);
    const sent = await headers;
    expect(sent.cookie).toBeUndefined();
    expect(sent.authorization).toBeUndefined();
    if (body.action === "join") {
      expect(body.consent).toBe(true);
      expect(Object.keys(body.position as Point).sort()).toEqual(["x", "z"]);
    }
  }
  expect(traffic.unrelated).toEqual([]);
}

test.use({ viewport });

test("12-B 东苑网球场沿地面圈入位发球，定向接球后退出", async ({ page }, info) => {
  test.setTimeout(100000);
  const traffic = network(page);
  const start = await startAt(page, { x: -390.54, z: -226.95 }, dongyuanCourt.center);
  const persistent = await progress(page);
  await expect(page.locator("#location")).toContainText("东苑球场");
  await expect(action(page, "practice")).toBeInViewport();
  await shot(page, info, "dongyuan-court-and-net");

  const serve = dongyuanCourt.players[1];
  await turn(page, bearing(start, serve) - 0.22, 0.25);
  const ringHeight = dongyuanCourt.floor(0, 7) + 0.09;
  const before = await ringPixels(page, serve, ringHeight);
  await action(page, "practice").click();
  await expect(status(page)).toContainText("发球点");
  await expect(action(page, "strike")).toBeDisabled();
  await page.keyboard.press("q");
  await expect(score(page)).toHaveText("连击 0 · 最高 0");
  await expect.poll(() => ringPixels(page, serve, ringHeight)).toBeGreaterThan(before + 8);
  await shot(page, info, "dongyuan-ground-ring");
  await walkTo(page, serve);
  const atServe = await player(page);
  expect(distance(atServe, start)).toBeGreaterThan(2.5);
  expect(atServe.relocations).toBe(start.relocations);
  await turn(page, bearing(atServe, dongyuanCourt.center), 0.07);
  await expect(status(page)).toHaveText("面向球网发球");
  await expect(action(page, "strike")).toBeEnabled();
  await page.keyboard.press("3");
  await expect(court(page).getByRole("button", { name: "右侧落点" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("q");
  await expect(score(page)).toHaveText("连击 1 · 最高 1");

  // The practice partner's first reply to this serve lands on the +u side.
  await walkTo(page, dongyuanPoint(2.62, 7));
  await expect(timing(page)).toBeVisible();
  await returnWhenReady(page);
  await expect(score(page)).toHaveText("连击 3 · 最高 3");
  const afterReturn = await player(page);
  await turn(page, bearing(afterReturn, dongyuanCourt.center), 0.07);
  await shot(page, info, "dongyuan-practice-rally");
  const beforeExit = await player(page);
  await page.keyboard.press("Shift+q");
  await expect(action(page, "practice")).toBeVisible();
  await expect(action(page, "strike")).toBeHidden();
  expect(await player(page)).toEqual(beforeExit);
  expect(await progress(page)).toEqual(persistent);
  expect(traffic.calls).toEqual([]);
  await privateRequests(traffic);
  await expect
    .poll(async () => {
      const save = (await stored(page))?.state?.player;
      return save ? distance(save, beforeExit) : Infinity;
    })
    .toBeLessThan(0.5);
  expect(await page.pageErrors()).toEqual([]);
});

test("12-B 两位球友各自同意，跨网发球回球，退出后恢复", async ({ browser, baseURL }, info) => {
  test.setTimeout(125000);
  const north = await browser.newContext({ baseURL, viewport });
  const south = await browser.newContext({ baseURL, viewport });
  try {
    const host = await north.newPage();
    const guest = await south.newPage();
    const a = network(host);
    const b = network(guest);
    const [fromA, fromB] = await Promise.all([
      startAt(host, dongyuanPoint(0, -10.2), dongyuanCourt.players[0], "球场验收甲"),
      startAt(guest, dongyuanPoint(0, 10.2), dongyuanCourt.players[1], "球场验收乙"),
    ]);
    const [savedA, savedB] = await Promise.all([progress(host), progress(guest)]);
    await walkTo(host, dongyuanCourt.players[0]);
    await walkTo(guest, dongyuanCourt.players[1]);
    const [onA, onB] = await Promise.all([player(host), player(guest)]);
    expect(distance(onA, fromA)).toBeGreaterThan(2.5);
    expect(distance(onB, fromB)).toBeGreaterThan(2.5);
    expect(onA.relocations).toBe(fromA.relocations);
    expect(onB.relocations).toBe(fromB.relocations);
    expect(await host.evaluate(() => document.visibilityState)).toBe("visible");
    expect(await guest.evaluate(() => document.visibilityState)).toBe("visible");
    expect(a.calls).toHaveLength(0);
    expect(b.calls).toHaveLength(0);

    await action(host, "pair").click();
    await expect(status(host)).toHaveText("等待同场球友加入");
    await expect.poll(() => messages(a, "join").length).toBe(1);
    expect(b.calls).toHaveLength(0);
    await expect(action(guest, "pair")).toBeVisible();
    await action(guest, "pair").click();
    await expect(status(guest)).toHaveText("对方发球", { timeout: 12000 });
    await expect(status(host)).toHaveText("面向球网发球", { timeout: 12000 });
    await expect(score(host)).toHaveText("你 0 : 0 对方");
    await expect(action(guest, "strike")).toBeDisabled();
    await shot(host, info, "dongyuan-pair-ready");

    await host.keyboard.press("q");
    await expect(timing(guest)).toBeVisible();
    await returnWhenReady(guest);
    await expect(status(host)).toHaveText(/等球弹起|挥拍接球|现在挥拍/);
    await expect.poll(() => messages(b, "stroke").length).toBe(1);
    const [serve] = messages(a, "stroke");
    const [returned] = messages(b, "stroke");
    expect(serve).toMatchObject({ stroke: { point: 0, index: 0, side: -1, aim: "center", at: 0 } });
    expect(returned).toMatchObject({ stroke: { point: 0, index: 1, side: 1, aim: "center" } });
    expect(returned?.id).toBe(serve?.id);
    await shot(host, info, "dongyuan-pair-return");

    await action(host, "exit").click();
    await expect(action(host, "practice")).toBeVisible();
    await expect(action(guest, "pair")).toBeVisible({ timeout: 15000 });
    await expect(status(guest)).toContainText("已结束");
    expect(await player(host)).toEqual(onA);
    expect(await player(guest)).toEqual(onB);
    expect(await progress(host)).toEqual(savedA);
    expect(await progress(guest)).toEqual(savedB);
    const [firstHost] = messages(a, "join");
    const [firstGuest] = messages(b, "join");
    expect(firstHost?.token).not.toBe(firstGuest?.token);
    expect(firstHost?.position).toEqual({ x: onA.x, z: onA.z });
    expect(firstGuest?.position).toEqual({ x: onB.x, z: onB.z });
    await action(guest, "pair").click();
    await expect(status(guest)).toHaveText("等待同场球友加入");
    await expect.poll(() => messages(b, "join").length).toBe(2);
    expect(messages(b, "join")[1]?.token).not.toBe(firstGuest?.token);
    await action(guest, "exit").click();
    await expect(action(guest, "practice")).toBeVisible();
    await privateRequests(a);
    await privateRequests(b);
    expect(await host.pageErrors()).toEqual([]);
    expect(await guest.pageErrors()).toEqual([]);
  } finally {
    await Promise.all([north.close(), south.close()]);
  }
});
