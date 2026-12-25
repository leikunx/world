import { test, expect, type Page } from "@playwright/test";
import type { Down, Up } from "../../backend-service/social-protocol";
import { boardNames } from "../../backend-service/social-protocol";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const close = (p: Page) => button(p, "关闭厦园同行").click();
function history(p: Page) {
  const sent: Up[] = [],
    received: Down[] = [],
    errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("websocket", (ws) => {
    if (!ws.url().endsWith("/api/campus/live")) return;
    ws.on("framesent", ({ payload }) => sent.push(JSON.parse(String(payload))));
    ws.on("framereceived", ({ payload }) => received.push(JSON.parse(String(payload))));
  });
  return { sent, received, errors };
}
async function start(p: Page, link = "/?prefetch=0") {
  await p.goto(link);
  await expect(p.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
  await expect(p.locator("#stampNow")).toContainText("大南校门");
}
async function jump(p: Page, name: string) {
  await p.locator("#tour").click();
  await button(p, "传送到" + name).click();
  await expect(p.locator("#stampSuccess")).toContainText("你已成功打卡" + name, { timeout: 20000 });
}
test("invited visitors can find, select, follow and photograph one another without sharing saves", async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(100000);
  const guest = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const a = history(page),
    b = history(guest);
  try {
    await start(page);
    expect(a.sent.some((m) => m.type === "stamp")).toBe(false);
    await page.locator("#onlineOpen").click();
    const id = (await page.locator(".cp-id").innerText()).split(" ").at(-1)!;
    await page.getByLabel("玩家昵称").fill("新同学");
    await button(page, "改名").click();
    await expect(page.locator("#campusPanel output")).toContainText("已更新");
    await close(page);
    await start(guest, "/?meet=" + id + "&prefetch=0");
    await expect(guest.locator(".friend-tag")).toHaveText("新同学");
    await expect(page.locator("#onlineOpen")).toContainText("2 在线");
    await guest.locator("#onlineOpen").tap();
    const search = guest.getByLabel("查找玩家");
    await search.fill(id.slice(-7));
    await expect(guest.locator(".cp-directory")).toContainText("新同学");
    await button(guest, "固定").tap();
    await close(guest);
    await guest.reload();
    await expect(guest.locator(".friend-tag")).toHaveText("新同学", { timeout: 18000 });
    await guest.locator("#onlineOpen").tap();
    await expect(button(guest, "取消固定")).toBeVisible();
    await close(guest);
    const moves = a.sent.filter((m) => m.type === "move").length;
    await page.waitForTimeout(650);
    expect(a.sent.filter((m) => m.type === "move")).toHaveLength(moves);
    await page.keyboard.down("w");
    await expect
      .poll(() => b.received.some((m) => m.type === "steps" && m.updates[0]?.[5]))
      .toBe(true);
    await page.keyboard.up("w");
    await page.keyboard.press("t");
    await expect
      .poll(() =>
        b.received.some((m) => m.type === "peers" && m.actors.some((actor) => actor.skin === 1)),
      )
      .toBe(true);
    await page.locator("#stampNow").click();
    await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡大南校门");
    await expect(page.locator("#stampNow")).toContainText("已打卡");
    await page.locator("#stampNow").click();
    await expect(page.locator(".cp-stats")).toContainText("新同学");
    await button(page, "邀请合影").click();
    await button(guest, "加入合影").tap();
    await button(page, "开始合影").click();
    await expect(guest.locator("#stampParty")).toContainText("准备合影");
    for (const p of [guest, page]) {
      const photo = p.locator(".cp-card img").first();
      await expect(photo).toBeVisible({ timeout: 20000 });
      await expect(photo).toHaveAttribute("alt", /大南校门.*同行合影/);
      await expect
        .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(250);
      await close(p);
    }
    const picture = (m: Down) => (m.type === "picture" ? [m.shot.token] : []);
    expect(a.received.flatMap(picture)).toEqual(b.received.flatMap(picture));
    await jump(page, "芙蓉湖");
    await guest.locator("#onlineOpen").tap();
    await button(guest, "去找 TA").tap();
    await expect(guest.locator("#stampSuccess")).toContainText("芙蓉湖", { timeout: 15000 });
    await guest.locator("#onlineOpen").tap();
    await button(guest, "隐藏").tap();
    await close(guest);
    await expect(guest.locator(".friend-tag")).toHaveCount(0);
    await guest.locator("#passportOpen").tap();
    await expect(guest.getByRole("progressbar")).toHaveJSProperty("value", 2);
    await button(guest, "相册").tap();
    const download = guest.waitForEvent("download");
    await guest.getByRole("link", { name: "下载" }).click();
    expect((await download).suggestedFilename()).toContain("大南校门");
    expect(a.errors).toEqual([]);
    expect(b.errors).toEqual([]);
  } finally {
    await guest.close();
  }
});

test("stamps persist separately from legacy stops, routes unlock a finish, and solo mode saves a local postcard", async ({
  page,
}) => {
  test.setTimeout(70000);
  const trace = history(page);
  await start(page);
  for (const name of ["芙蓉湖", "建南大会堂", "上弦场", "芙蓉湖"]) await jump(page, name);
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 3);
  await button(page, "路线").click();
  await button(page, "穿上木棉红").click();
  await close(page);
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "木棉红");
  await page.reload();
  await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "木棉红");
  await page.locator("#passportOpen").click();
  await expect(page.locator(".cp-ticket.visited").first()).toBeVisible();
  await button(page, "排行").click();
  for (const value of Object.keys(boardNames)) {
    await page.getByLabel("排行榜", { exact: true }).selectOption(value);
    await expect
      .poll(() => trace.received.some((m) => m.type === "ranking" && m.board === value))
      .toBe(true);
    await expect(page.locator(".cp-ranking")).not.toContainText("正在读榜");
  }
  await button(page, "玩家").click();
  await button(page, "切换单人").click();
  await close(page);
  await jump(page, "大南校门");
  await expect(page.locator("#stampSuccess")).toContainText("仅本机");
  await page.locator("#passportOpen").click();
  await button(page, "相册").click();
  await button(page, "拍明信片").click();
  await page.locator("#snapCard").click();
  await expect(page.locator(".cp-card img")).toBeVisible({ timeout: 12000 });
  await close(page);
  await page.reload();
  await expect(page.locator("#onlineOpen")).toHaveText("单人", { timeout: 18000 });
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 4);
  await button(page, "相册").click();
  await expect(page.locator(".cp-card img")).toHaveAttribute("alt", /大南校门/);
  expect(trace.errors).toEqual([]);
});
for (const [key, mode] of [
  ["w", "foot"],
  ["b", "bike"],
  ["e", "car"],
  ["f", "flight"],
] as const) {
  test("natural arrival on " + mode + " needs an explicit stamp", async ({ page }) => {
    const trace = history(page);
    await start(page);
    if (key === "w") {
      await page.keyboard.down(key);
      await page.waitForFunction(() => window.game.speed > 0);
      await page.keyboard.up(key);
    } else await page.keyboard.press(key);
    await expect
      .poll(() => trace.sent.some((m) => m.type === "move" && m.pose.mode === mode))
      .toBe(true);
    expect(trace.sent.some((m) => m.type === "stamp")).toBe(false);
    await page.locator("#stampNow").click();
    await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡大南校门");
    await expect.poll(() => trace.received.filter((m) => m.type === "mark").length).toBe(1);
    expect(trace.errors).toEqual([]);
  });
}

test("after a network interruption, local stamps stay private until the player chooses to stamp online", async ({
  page,
  context,
}) => {
  test.setTimeout(65000);
  const trace = history(page);
  await start(page);
  const ids = () => trace.received.flatMap((m) => (m.type === "hello" ? [m.me.id] : []));
  const id = ids()[0]!;
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 0);
  await close(page);
  await context.setOffline(true);
  try {
    await expect(page.locator("#onlineOpen.connected")).toHaveCount(0);
    await page.locator("#stampNow").click();
    await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡大南校门 · 仅本机");
    await expect(page.locator("#stampNow")).toContainText("已打卡");
  } finally {
    await context.setOffline(false);
  }
  await expect(page.locator("#onlineOpen.connected")).toBeVisible({ timeout: 22000 });
  expect(ids()).toEqual([id, id]);
  await expect(page.locator("#stampNow")).not.toContainText("已打卡");
  expect(trace.sent.some((m) => m.type === "stamp")).toBe(false);
  await page.locator("#stampNow").click();
  await expect.poll(() => trace.received.filter((m) => m.type === "mark")).toHaveLength(1);
  await expect(page.locator("#stampSuccess")).not.toContainText("仅本机");
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 1);
  await close(page);
  expect(trace.errors).toEqual([]);
});

test("passport search, safe teleport and return preserve one public mark per place", async ({
  page,
}) => {
  test.setTimeout(55000);
  const trace = history(page);
  await start(page);
  await page.locator("#passportOpen").click();
  await page.locator(".cp-tickets").waitFor();
  await page.locator("#campusPanel input").fill("建南大会堂");
  await page.locator(".cp-tickets .cp-ticket").filter({ hasText: "建南大会堂" }).first().click();
  await button(page, "传送并打卡").click();
  await expect(page.locator("#stampSuccess")).toContainText("你已成功打卡建南大会堂", {
    timeout: 20000,
  });
  await expect(page.locator("#stampNow")).toContainText("已打卡 · 建南大会堂");
  await page.locator("#stampNow").click();
  await button(page, "再盖一枚").click();
  await expect
    .poll(() => trace.received.flatMap((m) => (m.type === "mark" ? [m.first] : [])))
    .toEqual([true, false]);
  await expect(page.locator(".cp-stats")).toContainText("近 24 小时来过");
  await expect(page.locator(".cp-stats")).toContainText("人打过卡");
  await button(page, "护照").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 1);
  expect(trace.errors).toEqual([]);
});
