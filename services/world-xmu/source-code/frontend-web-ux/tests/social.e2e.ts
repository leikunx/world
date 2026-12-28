import { test, expect, type Page } from "@playwright/test";
import type { Down, Up } from "@libraries/xmu-multiplayer/protocol";
import { boardNames } from "@libraries/xmu-multiplayer/protocol";
import { Game } from "../src/pages/home/game";
import { seedSave, stored } from "./local-progress";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const close = (p: Page) => button(p, "关闭厦园同行").click();
// Both foreground joins and retries add query parameters to the same live path.
const isLive = (url: URL) => url.pathname === "/api/campus/live";
function history(p: Page) {
  const sent: Up[] = [],
    received: Down[] = [],
    errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("websocket", (ws) => {
    // Network retries add ?retry=1 but still carry the full live protocol.
    if (new URL(ws.url()).pathname !== "/api/campus/live") return;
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
    await page.locator("#pause").click();
    await page.locator("#wardrobeOpen").click();
    const wardrobe = page.locator("#wardrobe");
    await wardrobe.locator("button[data-skin='1']").click();
    await expect(wardrobe).toHaveAttribute("data-state", "ready");
    await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
    await wardrobe.locator("#wardrobeUse").click();
    await expect(page.locator("#world")).toHaveAttribute("data-outfit", "极光蓝");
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
  await seedSave(page, { ...new Game().snapshot(), experiences: ["lake", "field"] });
  const trace = history(page);
  await start(page);
  const kapok = button(page, "预览木棉红");
  await page.locator("#passportOpen").click();
  await button(page, "路线").click();
  // The passport can open the fitting room even before the paint is earned.
  // Only wearing it is gated. Cancelling the preview must keep the pilot.
  const wardrobe = page.locator("#wardrobe");
  await kapok.click();
  await expect(wardrobe).toHaveAttribute("data-state", "ready", { timeout: 15000 });
  await expect(wardrobe.locator("button[data-skin='3']")).toHaveAttribute("aria-pressed", "true");
  await expect(wardrobe.locator(".lookConfirm")).toContainText("木棉红需集齐 3 枚护照印章");
  await expect(wardrobe.locator("#wardrobeUse")).toBeDisabled();
  await wardrobe.locator("#wardrobeClose").click();
  await expect(page.locator("#menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeHidden();
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
  for (const name of ["芙蓉湖", "建南大会堂", "上弦场", "芙蓉湖"]) await jump(page, name);
  await page.locator("#passportOpen").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 3);
  await button(page, "路线").click();
  await expect(kapok).toBeEnabled();
  await kapok.click();
  await expect(wardrobe).toHaveAttribute("data-state", "ready");
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "海盐橙");
  await expect(wardrobe.locator("button[data-skin='3']")).toContainText("木棉红");
  await wardrobe.locator("#wardrobeUse").click();
  await expect(page.locator("#world")).toHaveAttribute("data-outfit", "木棉红");
  await expect.poll(async () => (await stored(page))?.state?.character).toBe("changfeng");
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

test("Siming world chat works across campus without pinning or opening the recipient's chat", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const far = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const writer = history(page),
    reader = history(far);
  try {
    await start(page);
    await start(far);
    await expect(page.locator(".friend-tag")).toHaveCount(1);
    await jump(page, "上弦场");
    await expect
      .poll(() => writer.received.filter((m) => m.type === "peers").at(-1)?.actors.length)
      .toBe(0);
    await expect
      .poll(() => reader.received.filter((m) => m.type === "peers").at(-1)?.actors.length)
      .toBe(0);
    await page.locator("#chatOpen").click();
    await expect(page.locator(".cc-people")).toContainText("世界 · 发给 1 人");
    await expect(page.getByRole("button", { name: "世界", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^私聊 / })).toHaveCount(0);
    await page.getByLabel("聊天内容").fill("我在上弦场，你在大南门吗？");
    await button(page, "发送").click();
    await expect(far.locator("#chatFeed")).toContainText("世界");
    await expect(far.locator("#chatFeed")).toContainText("我在上弦场");
    await chatClearsControls(far);
    await expect(far.locator("#chatOpen b")).toHaveText("1");
    await far.locator("#chatOpen").tap();
    await expect(far.locator(".cc-people")).toContainText("世界 · 发给 1 人");
    await far.getByLabel("聊天内容").fill("是的，在大南门。");
    await button(far, "发送").tap();
    await expect(page.locator(".cc-log")).toContainText("是的，在大南门。");
    expect(writer.sent.filter((m) => m.type === "chat")).toMatchObject([{ world: true }]);
    expect(reader.received.filter((m) => m.type === "chat" && !m.sent)).toHaveLength(1);
    expect([...writer.errors, ...reader.errors]).toEqual([]);
  } finally {
    await far.close();
  }
});

test("mutual chat works with touch and Chinese input while movement keys stay in the text field", async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(70000);
  const guest = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const a = history(page),
    b = history(guest);
  const input = (p: Page) => p.getByLabel("聊天内容");
  const log = (p: Page) => p.getByRole("log", { name: "聊天消息" });
  const note = "芙蓉湖见！🌿 <b>好呀</b>";
  // Force a fast reply before the server has confirmed who can read it.
  let hold = true;
  const queue: (() => void)[] = [];
  await guest.routeWebSocket(isLive, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (hold && (queue.length || JSON.parse(String(data)).type === "audience"))
        queue.push(() => ws.send(data));
      else ws.send(data);
    });
  });
  try {
    await start(page);
    await start(guest);
    await expect(page.locator(".friend-tag")).toHaveCount(1);
    await expect(guest.locator(".friend-tag")).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(input(page)).toBeFocused();
    await expect(page.locator(".cc-people")).toContainText("发给 1 人");
    const id = a.received.find((m) => m.type === "hello")!.me.id;
    const before = a.sent.filter((m) => m.type === "move").length;
    await page.keyboard.type("wasd fth me");
    await expect(input(page)).toHaveValue("wasd fth me");
    await input(page).fill(note);
    await input(page).dispatchEvent("compositionstart");
    await page.keyboard.press("Enter");
    expect(a.sent.filter((m) => m.type === "chat")).toHaveLength(0);
    await input(page).dispatchEvent("compositionend");
    await page.keyboard.press("Enter");
    await expect(log(page)).toContainText("已发给 1 人");
    await expect(input(page)).toHaveValue("");
    expect(a.sent.filter((m) => m.type === "move")).toHaveLength(before);
    await expect(guest.locator("#chatOpen b")).toHaveText("1");
    await guest.locator("#chatOpen").tap();
    await expect(guest.locator("#chatOpen b")).toBeHidden();
    await expect(log(guest)).toContainText(note);
    await expect(log(guest).locator("b")).toHaveCount(0);
    await expect(log(guest)).toContainText(id.slice(-4));
    await input(guest).fill("字".repeat(121));
    await expect(button(guest, "发送")).toBeDisabled();
    await input(guest).fill("我在湖边等你 🏝️");
    await expect(guest.locator(".cc-people")).toContainText("正在确认接收人");
    await expect(button(guest, "发送")).toBeDisabled();
    await expect.poll(() => queue.length).toBeGreaterThan(0);
    hold = false;
    for (const deliver of queue.splice(0)) deliver();
    await expect(guest.locator(".cc-people")).toContainText("发给 1 人");
    await button(guest, "发送").tap();
    await expect(log(page)).toContainText("我在湖边等你 🏝️");
    await expect(input(guest)).toHaveValue("");
    await button(guest, "静音").tap();
    await expect(input(guest)).toBeDisabled();
    await expect(page.locator(".cc-people")).toHaveText("世界 · 暂无可接收消息的玩家");
    await input(page).fill("这句留作草稿");
    await expect(button(page, "发送")).toBeDisabled();
    await button(guest, "恢复聊天").tap();
    await expect(page.locator(".cc-people")).toContainText("请选择接收人");
    await expect(button(page, "发送")).toBeDisabled();
    await page.locator(".cc-include").click();
    await expect(button(page, "发送")).toBeEnabled();
    await page.context().setOffline(true);
    await expect(input(page)).toBeDisabled();
    await expect(input(page)).toHaveValue("这句留作草稿");
    await page.context().setOffline(false);
    await expect(button(page, "发送")).toBeEnabled({ timeout: 20000 });
    expect(a.sent.filter((m) => m.type === "chat")).toHaveLength(1);
    await page.keyboard.press("Escape");
    await expect(page.locator("#campusChat")).toBeHidden();
    await button(guest, "关闭聊天").tap();
    await guest.locator("#onlineOpen").tap();
    await button(guest, "隐藏").first().tap();
    await close(guest);
    await page.locator("#chatOpen").click();
    await expect(page.locator(".cc-people")).toHaveText("世界 · 暂无可接收消息的玩家");
    await expect(button(page, "发送")).toBeDisabled();
    await expect(log(page)).toContainText(note);
    for (const p of [page, guest]) {
      const saved = await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
      expect(saved).not.toContain("芙蓉湖见");
      expect(saved).not.toContain("我在湖边等你");
    }
    await page.reload();
    await page.locator("#chatOpen").click({ timeout: 20000 });
    await expect(log(page)).not.toContainText(note);
    expect(a.errors).toEqual([]);
    expect(b.errors).toEqual([]);
  } finally {
    await guest.close();
  }
});

test("a newcomer cannot receive an in-progress draft unless the writer explicitly includes them", async ({
  browser,
  page,
  baseURL,
}) => {
  test.setTimeout(100000);
  const first = await browser.newPage({ baseURL });
  const late = await browser.newPage({ baseURL });
  const trace = history(late);
  try {
    await start(page);
    await start(first);
    await page.locator("#chatOpen").click();
    const field = page.getByLabel("聊天内容");
    const group = page.locator(".cc-people");
    const include = page.locator(".cc-include");
    await expect(group).toContainText("发给 1 人");
    await field.fill("在湖边等你");
    await start(late);
    await expect(include).toBeVisible();
    await expect(group).toContainText("发给 1 人");
    await button(page, "发送").click();
    await expect(first.locator("#chatOpen b")).toHaveText("1");
    await expect(group).toContainText("发给 2 人");
    await expect(include).toBeHidden();
    await expect(late.locator("#chatOpen b")).toBeHidden();
    await late.locator("#chatOpen").click();
    await button(late, "静音").click();
    await expect(group).toContainText("发给 1 人");
    await field.fill("一起去拍合影吧");
    await button(late, "恢复聊天").click();
    await include.click();
    await expect(group).toContainText("发给 2 人");
    await button(page, "发送").click();
    await expect(late.getByRole("log")).toContainText("一起去拍合影吧");
    expect(trace.received.flatMap((m) => (m.type === "chat" ? [m.text] : []))).toEqual([
      "一起去拍合影吧",
    ]);
    expect(trace.errors).toEqual([]);
    await field.fill("切换到单人时清空草稿");
    await button(page, "关闭聊天").click();
    await page.locator("#onlineOpen").click();
    await button(page, "切换单人").click();
    await close(page);
    await page.locator("#chatOpen").click();
    await expect(field).toHaveValue("");
    await expect(field).toBeDisabled();
    await expect(page.locator(".cc-line")).toHaveCount(0);
  } finally {
    await first.close();
    await late.close();
  }
});

async function chatClearsControls(p: Page) {
  const covered = await p
    .locator("#chatFeed section")
    .last()
    .evaluate((card) => {
      const rect = card.getBoundingClientRect();
      const controls = document.querySelectorAll<HTMLElement>(
        "#stick, #actions button, #target, #changeCar, #onlineDock button, #stampDock button",
      );
      return [...controls]
        .filter((node) => {
          const button = node.getBoundingClientRect();
          return (
            button.width > 0 &&
            button.height > 0 &&
            button.left < rect.right &&
            button.right > rect.left &&
            button.bottom > rect.top &&
            button.top < rect.bottom
          );
        })
        .map((node) => node.id);
    });
  expect(covered).toEqual([]);
}

test("desktop resized after entry keeps world and private cards off the controls", async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(75000);
  const sender = await browser.newPage({ baseURL });
  const checkCard = async (kind: string) => {
    const card = page.locator("#chatFeed section").last();
    await expect(card).toContainText(kind);
    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [390, 640],
      [720, 540],
      [520, 410],
      [568, 375],
      [568, 320],
      [1024, 720],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(page.locator("body")).not.toHaveClass(/mobile/);
      await expect(card).toBeInViewport({ ratio: 1 });
      await chatClearsControls(page);
    }
  };
  try {
    await start(page);
    await start(sender);
    await expect(sender.locator(".friend-tag")).toHaveCount(1);
    await sender.locator("#chatOpen").click();
    await sender.getByLabel("聊天内容").fill("在校门口等你，一起去海边看看吧。");
    await button(sender, "发送").click();
    await checkCard("世界");
    await button(sender, "关闭聊天").click();
    await sender.locator(".friend-tag").click();
    await expect(sender.locator(".cc-people")).toContainText("仅私聊");
    await sender.getByLabel("聊天内容").fill("想去海韵听音乐会吗？我在大南校门等你。");
    await button(sender, "发送").click();
    await checkCard("私聊");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#chatFeed").getByText("回复", { exact: true }).click();
    await expect(page.locator(".cc-people")).toContainText("仅私聊");
  } finally {
    await sender.close();
  }
});

test("private greeting waves, receipts and replies stay between two of three people", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(90000);
  const phone = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const other = await browser.newPage({ baseURL });
  const a = history(page),
    b = history(phone),
    c = history(other);
  const deferred: (() => void)[] = [];
  let hold = true;
  await phone.routeWebSocket(isLive, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((data) => {
      if (hold && JSON.parse(String(data)).type === "receipt")
        deferred.push(() => server.send(data));
      else server.send(data);
    });
  });
  const input = page.getByLabel("聊天内容");
  const field = phone.getByLabel("聊天内容");
  const status = page.locator(".cc-receipt");
  const closeChat = async (p: Page) => button(p, "关闭聊天").click();
  const intro = "从芙蓉湖飞去看双子塔吗？";
  try {
    await start(page);
    await start(phone);
    await start(other);
    const me = a.received.find((m) => m.type === "hello")!.me.id;
    const target = b.received.find((m) => m.type === "hello")!.me.id;
    const sign = phone.locator('.friend-tag[data-player="' + me + '"]');
    await expect(page.locator(".friend-tag")).toHaveCount(2);
    await expect(phone.locator("#chatFeed")).toHaveCount(0);
    await page.locator('.friend-tag[data-player="' + target + '"]').click();
    await expect(page.locator(".cc-people")).toContainText("仅私聊");
    await input.fill(intro);
    await page.locator(".cc-wave").click();
    await expect(status).toHaveText("✓ 已发送");
    await expect(phone.locator("#chatFeed")).toContainText(intro);
    await expect(sign).toHaveAttribute("data-waving", "");
    await expect(sign).not.toHaveAttribute("data-speech", /.+/);
    await chatClearsControls(phone);
    // Sample the raised arm between the two eased transitions.
    await phone.waitForTimeout(690);
    await phone.screenshot({ path: info.outputPath("greeting-phone.png") });
    await expect.poll(() => deferred.length).toBe(1);
    expect(await status.innerText()).toContain("已发送");
    hold = false;
    deferred.shift()!();
    await expect(status).toContainText("已送达");
    await expect(phone.locator("#campusChat[open]")).toHaveCount(0);
    await phone.locator("#chatFeed").getByText("好呀！").tap();
    await expect(page.locator(".cc-log")).toContainText("好呀！");
    await expect(phone.locator("#chatFeed")).toContainText("已回复");
    await expect(phone.locator("#campusChat[open]")).toHaveCount(0);
    await phone.locator("#chatOpen").tap();
    await expect(phone.locator(".cc-log")).toContainText(intro);
    await expect(phone.locator(".cc-people")).toContainText("仅私聊");
    await button(phone, "聊天设置").tap();
    const views = button(phone, "发送已查看回执");
    await expect(views).toHaveAttribute("aria-pressed", "false");
    await views.tap();
    await expect(views).toHaveAttribute("aria-pressed", "true");
    const chime = button(phone, "消息提示音");
    await chime.tap();
    await expect(chime).toHaveAttribute("aria-pressed", "true");
    await chime.tap();
    await expect(chime).toHaveAttribute("aria-pressed", "false");
    await button(phone, "聊天设置").tap();
    await field.fill("这句只给你");
    await phone.locator(".cc-channels button").first().tap();
    await expect(field).toHaveValue("");
    await expect(phone.locator(".cc-log")).not.toContainText(intro);
    await field.fill("给大家的草稿");
    await input.fill("在湖边等你");
    await button(page, "发送").click();
    await expect(status.last()).toContainText("已送达");
    await expect(phone.locator(".cc-channels b")).toHaveText("1");
    await expect(phone.locator(".cc-log")).not.toContainText("在湖边等你");
    await expect(sign).not.toHaveAttribute("data-waving", "");
    await phone.locator('.cc-channels button[aria-label$="' + me.slice(-4) + '"]').tap();
    await expect(field).toHaveValue("这句只给你");
    await expect(status.last()).toContainText("已查看");
    await expect(status.first()).toContainText("已送达");
    await page.screenshot({ path: info.outputPath("private-desktop.png") });
    await phone.locator(".cc-channels button").first().tap();
    await expect(field).toHaveValue("给大家的草稿");
    await closeChat(phone);
    expect(c.received.filter((m) => m.type === "chat" || m.type === "receipt")).toEqual([]);
    await expect(other.locator("#chatOpen b")).toBeHidden();
    await expect(other.locator("[data-waving]")).toHaveCount(0);
    await phone.locator("#flight").tap();
    await expect(phone.locator("#flight")).toContainText("降落");
    await input.fill("一起飞吧");
    await button(page, "发送").click();
    await expect(phone.locator("#chatFeed")).toContainText("一起飞吧");
    await expect(status.last()).toContainText("已送达");
    await chatClearsControls(phone);
    await phone.screenshot({ path: info.outputPath("flight-phone.png") });
    await phone.setViewportSize({ width: 844, height: 390 });
    await chatClearsControls(phone);
    await phone.screenshot({ path: info.outputPath("flight-wide.png") });
    await phone.locator("#chatFeed").getByText("等我一下").tap();
    await expect(page.locator(".cc-log")).toContainText("等我一下");
    await expect(phone.locator("#flight")).toContainText("降落");
    await expect(status.last()).toContainText("已送达");
    await expect(phone.locator("#campusChat[open]")).toHaveCount(0);
    await expect(other.locator("#chatOpen b")).toBeHidden();
    expect(c.received.filter((m) => m.type === "chat" || m.type === "receipt")).toEqual([]);
    await closeChat(page);
    await phone.reload();
    await expect(phone.locator("#onlineOpen.connected")).toBeVisible({ timeout: 20000 });
    await phone.locator("#chatOpen").tap();
    await button(phone, "聊天设置").tap();
    await expect(views).toHaveAttribute("aria-pressed", "true");
    await expect(chime).toHaveAttribute("aria-pressed", "false");
    await expect(phone.locator(".cc-log")).not.toContainText(intro);
    expect([...a.errors, ...b.errors, ...c.errors]).toEqual([]);
  } finally {
    await phone.close();
    await other.close();
  }
});

test("nearby speech expires without losing unread and a private draft never falls back to the group", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(70000);
  const friend = await browser.newPage({ baseURL, viewport: { width: 1024, height: 600 } });
  const a = history(page),
    b = history(friend);
  try {
    await start(page);
    await start(friend);
    await page.keyboard.press("Enter");
    const input = page.getByLabel("聊天内容");
    // Only compose after the server confirms both players can see one another.
    // The separate newcomer case covers a draft that predates this audience.
    await expect(page.locator(".cc-people")).toContainText("发给 1 人");
    for (const text of ["大家好", "一起去上弦场吗？"]) {
      await input.fill(text);
      await button(page, "发送").click();
      await expect(friend.locator(".friend-tag")).toHaveAttribute("data-speech", text);
    }
    await expect(friend.locator("#chatFeed section")).toHaveCount(1);
    await expect(friend.locator("#chatFeed")).toContainText("2 条");
    await expect(page.locator(".cc-receipt").last()).toHaveText("已送达 1 人");
    await friend.screenshot({ path: info.outputPath("nearby.png") });
    await expect(friend.locator(".friend-tag")).not.toHaveAttribute("data-speech", /.+/, {
      timeout: 8000,
    });
    await expect(friend.locator("#chatFeed section")).toHaveCount(0, { timeout: 4000 });
    await expect(friend.locator("#chatOpen b")).toHaveText("2");
    await friend.locator("#chatOpen").click();
    await button(friend, "聊天设置").click();
    await button(friend, "发送已查看回执").click();
    await button(friend, "聊天设置").click();
    await input.fill("看见了吗？");
    await button(page, "发送").click();
    await expect(page.locator(".cc-receipt").last()).toHaveText("已送达 1 人 · 已查看 1 人");
    await expect(page.locator(".cc-receipt").first()).toHaveText("已送达 1 人");
    await button(friend, "关闭聊天").click();
    await expect(friend.locator("#chatOpen b")).toBeHidden();
    await button(page, "关闭聊天").click();
    await page.locator("#onlineOpen").click();
    await page.locator(".cp-chat-name").click();
    await expect(page.locator(".cc-people")).toContainText("仅私聊");
    await input.fill("私聊草稿");
    await friend.locator("#chatOpen").click();
    await button(friend, "静音").click();
    await expect(button(page, "发送")).toBeDisabled();
    await expect(page.locator(".cc-people")).toContainText("暂时无法私聊");
    await page.locator(".cc-channels button").first().click();
    await expect(input).toHaveValue("");
    await expect(page.locator(".cc-log")).not.toContainText("私聊草稿");
    await button(friend, "恢复聊天").click();
    await page.locator(".cc-channels button").last().click();
    await expect(input).toHaveValue("私聊草稿");
    expect(b.received.filter((m) => m.type === "chat" && m.direct)).toEqual([]);
    expect([...a.errors, ...b.errors]).toEqual([]);
  } finally {
    await friend.close();
  }
});

test("a small phone keeps driving and flight controls free, manual replies are private and hiding stops alerts", async ({
  page,
  browser,
  baseURL,
}, info) => {
  test.setTimeout(65000);
  const phone = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
  });
  const a = history(page),
    b = history(phone);
  const input = page.getByLabel("聊天内容");
  const post = async (text: string) => {
    await input.fill(text);
    await button(page, "发送").click();
    await expect(phone.locator("#chatFeed")).toContainText(text);
  };
  try {
    await start(page);
    await start(phone);
    await phone.locator("#enter").tap();
    await expect(phone.locator("#world")).toHaveAttribute("data-travel", "car");
    await page.locator(".friend-tag").click();
    await expect(page.locator(".cc-people")).toContainText("仅私聊");
    await post("兜个风吧");
    await chatClearsControls(phone);
    await phone.screenshot({ path: info.outputPath("drive.png") });
    await phone.locator("#chatFeed").getByText("回复", { exact: true }).tap();
    await expect(phone.locator(".cc-people")).toContainText("仅私聊");
    await phone.getByLabel("聊天内容").fill("稍等，我在开车");
    await button(phone, "发送").tap();
    await expect(page.locator(".cc-log")).toContainText("稍等，我在开车");
    await button(phone, "关闭聊天").tap();
    await expect(phone.locator("#world")).toHaveAttribute("data-travel", "car");
    await phone.locator("#enter").tap();
    await phone.locator("#flight").tap();
    await expect(phone.locator("#flight")).toContainText("降落");
    await phone.setViewportSize({ width: 568, height: 320 });
    await post("沿钟楼往海边飞");
    await phone.screenshot({ path: info.outputPath("flight-compact.png") });
    await chatClearsControls(phone);
    await expect(phone.locator("#chatOpen b")).toHaveText("1");
    await phone.locator("#onlineOpen").tap();
    await button(phone, "隐藏").first().tap();
    await close(phone);
    await expect(phone.locator("#chatOpen b")).toBeHidden();
    await expect(phone.locator("#chatFeed section")).toHaveCount(0);
    await expect(page.locator(".cc-people")).toContainText("暂时无法私聊");
    expect([...a.errors, ...b.errors]).toEqual([]);
  } finally {
    await phone.close();
  }
});

test("chat fits between the tab strip and keyboard after phone rotation and keeps its draft", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(60000);
  const page = await browser.newPage({
    baseURL,
    isMobile: true,
    hasTouch: true,
    viewport: { width: 402, height: 874 },
  });
  try {
    await start(page);
    await page.locator("#chatOpen").tap();
    const input = page.getByLabel("聊天内容");
    await input.fill("换成横屏，继续输入");
    await page.setViewportSize({ width: 874, height: 402 });
    for (const height of [96, 48, 23, 14, 180, 402]) {
      const covered = await page.evaluate((height) => {
        const top = height === 402 ? 0 : 110;
        const view = window.visualViewport!;
        Object.defineProperties(view, {
          height: { configurable: true, value: height },
          offsetTop: { configurable: true, value: top },
        });
        view.dispatchEvent(new Event("resize"));
        const controls =
          height < 36
            ? ["input", ".cc-keyhint"]
            : ["input", ".cc-send", height < 150 ? ".cc-fold" : ".cc-close"];
        return controls.filter((selector) => {
          const node = document.querySelector("#campusChat " + selector)!;
          const box = node.getBoundingClientRect();
          return (
            box.top < top ||
            box.bottom > top + height ||
            box.width <= 0 ||
            !node.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          );
        });
      }, height);
      expect(covered, "visible height " + height).toEqual([]);
      await expect(input).toHaveValue("换成横屏，继续输入");
    }
    await button(page, "关闭聊天").tap();
    await expect(page.locator("#campusChat")).toBeHidden();
  } finally {
    await page.close();
  }
});
